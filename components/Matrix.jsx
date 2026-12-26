'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { PageHead, Card, Modal, Empty } from '@pillar/core/ui';
import { api } from '@pillar/core/fmt';
import { ACTIONS, LEVELS, NETWORKS, effectiveRoles } from '@/lib/policy';

const AB = { read: 'R', create: 'C', update: 'U', delete: 'D', approve: 'A', export: 'E' };
const condText = (c = {}) =>
  [
    c.require_mfa && 'MFA',
    c.networks && c.networks.join('/'),
    c.hours && `${c.hours[0]}–${c.hours[1]}h`,
    c.max_amount != null && `≤ ${Number(c.max_amount).toLocaleString('en-US')}`,
  ]
    .filter(Boolean)
    .join(', ');
export default function Matrix({ model }) {
  const router = useRouter();
  const [roles, setRoles] = useState(model.roles);
  const [resources, setResources] = useState(model.resources);
  const [grants, setGrants] = useState(model.grants);
  const [cell, setCell] = useState(null);
  const [er, setEr] = useState(null);
  const [eres, setEres] = useState(null);
  const [err, setErr] = useState('');
  const g = (role, res, a) =>
    grants.find((x) => x.role_id === role && x.resource_id === res && x.action === a);
  const inherited = (role, res, a) => {
    const chain = effectiveRoles([role], roles).slice(1);
    for (const r of chain) {
      const x = g(r.id, res, a);
      if (x) return { ...x, from: r.name };
    }
    return null;
  };
  async function setGrant(role, res, a, effect, conditions) {
    setErr('');
    try {
      const r = await api('/api/grants', {
        method: 'PUT',
        body: { role_id: role, resource_id: res, action: a, effect, conditions },
      });
      setGrants((xs) => [
        ...xs.filter((x) => !(x.role_id === role && x.resource_id === res && x.action === a)),
        ...(r.grant ? [r.grant] : []),
      ]);
      router.refresh();
    } catch (e) {
      setErr(e.message);
    }
  }
  async function saveRole(e) {
    e.preventDefault();
    setErr('');
    try {
      const r = er.id
        ? await api(`/api/roles/${er.id}`, { method: 'PATCH', body: er })
        : await api('/api/roles', { body: er });
      setRoles((xs) =>
        [...xs.filter((x) => x.id !== r.role.id), r.role].sort((a, b) => a.id - b.id),
      );
      setEr(null);
      router.refresh();
    } catch (e) {
      setErr(e.message);
    }
  }
  async function delRole() {
    try {
      await api(`/api/roles/${er.id}`, { method: 'DELETE', body: {} });
      setRoles((xs) =>
        xs
          .filter((x) => x.id !== er.id)
          .map((x) => (x.parent_id === er.id ? { ...x, parent_id: null } : x)),
      );
      setGrants((xs) => xs.filter((x) => x.role_id !== er.id));
      setEr(null);
      router.refresh();
    } catch (e) {
      setErr(e.message);
    }
  }
  async function saveRes(e) {
    e.preventDefault();
    setErr('');
    try {
      const r = eres.id
        ? await api(`/api/resources/${eres.id}`, { method: 'PATCH', body: eres })
        : await api('/api/resources', { body: eres });
      setResources((xs) =>
        [...xs.filter((x) => x.id !== r.resource.id), r.resource].sort(
          (a, b) => a.position - b.position,
        ),
      );
      setEres(null);
      router.refresh();
    } catch (e) {
      setErr(e.message);
    }
  }
  async function delRes() {
    try {
      await api(`/api/resources/${eres.id}`, { method: 'DELETE', body: {} });
      setResources((xs) => xs.filter((x) => x.id !== eres.id));
      setGrants((xs) => xs.filter((x) => x.resource_id !== eres.id));
      setEres(null);
      router.refresh();
    } catch (e) {
      setErr(e.message);
    }
  }
  const role = cell && roles.find((r) => r.id === cell.role);
  const res = cell && resources.find((r) => r.id === cell.res);
  return (
    <>
      <PageHead
        title="Access matrix"
        sub="Roles down the side, resources across the top. Each cell shows which actions a role may take. Faded letters come from a parent role."
      >
        <button
          className="btn ghost"
          onClick={() => {
            setErr('');
            setEres({ name: '', slug: '', level: 'medium' });
          }}
        >
          Add resource
        </button>
        <button
          className="btn"
          onClick={() => {
            setErr('');
            setEr({ name: '', description: '', color: '#7c3aed', parent_id: null });
          }}
        >
          Add role
        </button>
      </PageHead>
      {err && !cell && !er && !eres && (
        <div className="err" style={{ marginBottom: 12 }}>
          {err}
        </div>
      )}
      <Card>
        {roles.length && resources.length ? (
          <div className="tbl-wrap">
            <table className="matrix">
              <thead>
                <tr>
                  <th>Role</th>
                  {resources.map((r) => (
                    <th key={r.id}>
                      <button
                        className="linkish"
                        onClick={() => {
                          setErr('');
                          setEres({ ...r });
                        }}
                      >
                        {r.name}
                      </button>
                      <div>
                        <span className={'lvl ' + r.level}>{r.level}</span> <code>{r.slug}</code>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {roles.map((ro) => (
                  <tr key={ro.id}>
                    <th>
                      <button
                        className="linkish"
                        onClick={() => {
                          setErr('');
                          setEr({ ...ro });
                        }}
                      >
                        <i className="dot" style={{ background: ro.color }} />
                        {ro.name}
                      </button>
                      {ro.parent_id && (
                        <div className="note">
                          inherits {roles.find((x) => x.id === ro.parent_id)?.name}
                        </div>
                      )}
                    </th>
                    {resources.map((rs) => (
                      <td key={rs.id}>
                        <button
                          className="cell"
                          onClick={() => {
                            setErr('');
                            setCell({ role: ro.id, res: rs.id });
                          }}
                          aria-label={`${ro.name} on ${rs.name}: ${
                            ACTIONS.map((a) => {
                              const x = g(ro.id, rs.id, a) || inherited(ro.id, rs.id, a);
                              return x ? `${a} ${x.effect}` : null;
                            })
                              .filter(Boolean)
                              .join(', ') || 'nothing granted'
                          }. Edit`}
                        >
                          {ACTIONS.map((a) => {
                            const own = g(ro.id, rs.id, a);
                            const inh = !own && inherited(ro.id, rs.id, a);
                            const x = own || inh;
                            return (
                              <span
                                key={a}
                                title={
                                  x
                                    ? `${a}: ${x.effect}${inh ? ` (from ${inh.from})` : ''}${condText(x.conditions) ? ` · ${condText(x.conditions)}` : ''}`
                                    : `${a}: not granted`
                                }
                                className={
                                  'ab ' +
                                  (x ? x.effect : 'none') +
                                  (inh ? ' inh' : '') +
                                  (x && condText(x.conditions) ? ' cond' : '')
                                }
                              >
                                {AB[a]}
                              </span>
                            );
                          })}
                        </button>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title="Add roles and resources to build the matrix" />
        )}
        <div className="legend" style={{ marginTop: 10 }}>
          <span>
            <i style={{ background: '#7c3aed' }} />
            Allowed
          </span>
          <span>
            <i style={{ background: '#dc2626' }} />
            Denied
          </span>
          <span>
            <i style={{ background: '#c4b5fd' }} />
            From a parent role
          </span>
          <span>Underlined: has conditions</span>
          <span>R read · C create · U update · D delete · A approve · E export</span>
        </div>
      </Card>
      <Modal
        open={!!cell}
        onClose={() => setCell(null)}
        title={role && res ? `${role.name} on ${res.name}` : ''}
        wide
      >
        {cell && role && res && (
          <div className="stack">
            {res.level === 'critical' && (
              <div className="callout">
                This resource is critical, so every action also needs multi-factor sign-in.
              </div>
            )}
            {ACTIONS.map((a) => (
              <ActionRow
                key={a}
                a={a}
                grant={g(role.id, res.id, a)}
                inh={inherited(role.id, res.id, a)}
                onSave={(eff, cond) => setGrant(role.id, res.id, a, eff, cond)}
              />
            ))}
            {err && <div className="err">{err}</div>}
          </div>
        )}
      </Modal>
      <Modal open={!!er} onClose={() => setEr(null)} title={er?.id ? 'Edit role' : 'Add role'}>
        {er && (
          <form className="stack" onSubmit={saveRole}>
            <label className="f">Name</label>
            <input
              value={er.name}
              maxLength={60}
              onChange={(e) => setEr({ ...er, name: e.target.value })}
              required
              autoFocus
            />
            <label className="f">What it's for</label>
            <input
              value={er.description}
              maxLength={200}
              onChange={(e) => setEr({ ...er, description: e.target.value })}
            />
            <label className="f">Inherits from</label>
            <select
              value={er.parent_id ?? ''}
              onChange={(e) => setEr({ ...er, parent_id: e.target.value ? +e.target.value : null })}
            >
              <option value="">Nothing</option>
              {roles
                .filter((r) => r.id !== er.id)
                .map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
            </select>
            <label className="f">Colour</label>
            <input
              type="color"
              value={er.color}
              onChange={(e) => setEr({ ...er, color: e.target.value })}
              style={{ width: 60, padding: 2 }}
            />
            {err && <div className="err">{err}</div>}
            <div className="row">
              {er.id && (
                <button type="button" className="btn ghost" onClick={delRole}>
                  Delete role
                </button>
              )}
              <span className="sp" />
              <button className="btn">Save</button>
            </div>
          </form>
        )}
      </Modal>
      <Modal
        open={!!eres}
        onClose={() => setEres(null)}
        title={eres?.id ? 'Edit resource' : 'Add resource'}
      >
        {eres && (
          <form className="stack" onSubmit={saveRes}>
            <label className="f">Name</label>
            <input
              value={eres.name}
              maxLength={60}
              onChange={(e) => setEres({ ...eres, name: e.target.value })}
              required
              autoFocus
            />
            <label className="f">API name</label>
            <input
              value={eres.slug}
              maxLength={40}
              placeholder="e.g. invoices"
              onChange={(e) => setEres({ ...eres, slug: e.target.value })}
            />
            <label className="f">Sensitivity</label>
            <select
              value={eres.level}
              onChange={(e) => setEres({ ...eres, level: e.target.value })}
            >
              {LEVELS.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
            {err && <div className="err">{err}</div>}
            <div className="row">
              {eres.id && (
                <button type="button" className="btn ghost" onClick={delRes}>
                  Delete resource
                </button>
              )}
              <span className="sp" />
              <button className="btn">Save</button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}
function ActionRow({ a, grant, inh, onSave }) {
  const [eff, setEff] = useState(grant?.effect || '');
  const [c, setC] = useState(grant?.conditions || {});
  const dirty =
    (grant?.effect || '') !== eff ||
    JSON.stringify(grant?.conditions || {}) !== JSON.stringify(eff === 'allow' ? c : {});
  const tog = (n) => {
    const s = new Set(c.networks || NETWORKS);
    s.has(n) ? s.delete(n) : s.add(n);
    const arr = NETWORKS.filter((x) => s.has(x));
    setC({ ...c, networks: arr.length === NETWORKS.length ? undefined : arr });
  };
  return (
    <div className="arow">
      <div className="row">
        <b style={{ width: 70, textTransform: 'capitalize' }}>{a}</b>
        <select value={eff} onChange={(e) => setEff(e.target.value)} style={{ width: 'auto' }}>
          <option value="">Not set{inh ? ` (inherits ${inh.effect} from ${inh.from})` : ''}</option>
          <option value="allow">Allow</option>
          <option value="deny">Deny</option>
        </select>
        <span className="sp" />
        <button
          className="btn sm"
          disabled={!dirty}
          onClick={() => onSave(eff || null, eff === 'allow' ? c : {})}
        >
          {dirty ? 'Save' : 'Saved'}
        </button>
      </div>
      {eff === 'allow' && (
        <div className="conds">
          <label>
            <input
              type="checkbox"
              checked={!!c.require_mfa}
              onChange={(e) => setC({ ...c, require_mfa: e.target.checked || undefined })}
            />{' '}
            Needs MFA
          </label>
          <span>
            Networks:{' '}
            {NETWORKS.map((n) => (
              <label key={n}>
                <input
                  type="checkbox"
                  checked={!c.networks || c.networks.includes(n)}
                  onChange={() => tog(n)}
                />{' '}
                {n}
              </label>
            ))}
          </span>
          <label>
            <input
              type="checkbox"
              checked={!!c.hours}
              onChange={(e) => setC({ ...c, hours: e.target.checked ? [8, 18] : undefined })}
            />{' '}
            Hours
          </label>
          {c.hours && (
            <span>
              <input
                type="number"
                min="0"
                max="23"
                value={c.hours[0]}
                onChange={(e) => setC({ ...c, hours: [+e.target.value, c.hours[1]] })}
              />{' '}
              to{' '}
              <input
                type="number"
                min="1"
                max="24"
                value={c.hours[1]}
                onChange={(e) => setC({ ...c, hours: [c.hours[0], +e.target.value] })}
              />
            </span>
          )}
          <label>
            Max amount{' '}
            <input
              type="number"
              min="0"
              step="1000"
              value={c.max_amount ?? ''}
              placeholder="none"
              onChange={(e) =>
                setC({ ...c, max_amount: e.target.value === '' ? undefined : +e.target.value })
              }
            />
          </label>
        </div>
      )}
    </div>
  );
}
