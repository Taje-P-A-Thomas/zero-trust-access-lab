'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PageHead, Card, Modal, Empty } from '@pillar/core/ui';
import { api } from '@pillar/core/fmt';
import { effectiveRoles } from '@/lib/policy';

/** @typedef {import('@/lib/types').Principal} Principal */
/** A person or service being added (no id yet) or edited. */
/** @typedef {Omit<Principal, 'id'> & { id?: number }} PrincipalDraft */
/** @type {PrincipalDraft} */
const blank = { name: '', kind: 'human', team: '', mfa: true, active: true, role_ids: [] };
/** @param {{ model: import('@/lib/types').Model }} props */
export default function Principals({ model }) {
  const router = useRouter();
  const [list, setList] = useState(model.principals);
  const [ed, setEd] = useState(/** @type {PrincipalDraft | null} */ (null));
  const [err, setErr] = useState('');
  const roleBy = Object.fromEntries(model.roles.map((r) => [r.id, r]));
  /** @param {import('react').FormEvent} e */
  async function save(e) {
    // The form is only on screen while someone is being edited.
    const draft = /** @type {PrincipalDraft} */ (ed);
    e.preventDefault();
    setErr('');
    try {
      const r = draft.id
        ? await api(`/api/principals/${draft.id}`, { method: 'PATCH', body: draft })
        : await api('/api/principals', { body: draft });
      setList((xs) =>
        [...xs.filter((x) => x.id !== r.principal.id), r.principal].sort((a, b) =>
          a.name.localeCompare(b.name),
        ),
      );
      setEd(null);
      router.refresh();
    } catch (e) {
      setErr(/** @type {Error} */ (e).message);
    }
  }
  async function del() {
    // Delete is a button in the edit dialog.
    const gone = /** @type {PrincipalDraft} */ (ed);
    try {
      await api(`/api/principals/${gone.id}`, { method: 'DELETE', body: {} });
      setList((xs) => xs.filter((x) => x.id !== gone.id));
      setEd(null);
      router.refresh();
    } catch (e) {
      setErr(/** @type {Error} */ (e).message);
    }
  }
  /** Warnings to show next to someone: [tone, text]. */
  const flags = (/** @type {Principal} */ p) =>
    /** @type {[string, string][]} */ (
      [
        !p.active && ['bad', 'Disabled'],
        p.kind === 'human' && !p.mfa && ['warn', 'No MFA'],
        !p.role_ids.length && ['warn', 'No roles'],
        p.role_ids.length > 2 && ['warn', 'Many roles'],
      ].filter(Boolean)
    );
  return (
    <>
      <PageHead
        title="People and services"
        sub="Identities that call your systems. Zero trust means each one gets only the roles it needs."
      >
        <button
          className="btn"
          onClick={() => {
            setErr('');
            setEd({ ...blank });
          }}
        >
          Add
        </button>
      </PageHead>
      <Card>
        {list.length ? (
          <div className="tbl-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Type</th>
                  <th>Team</th>
                  <th>Roles</th>
                  <th>Effective roles</th>
                  <th>Checks</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {list.map((p) => (
                  <tr key={p.id} style={{ opacity: p.active ? 1 : 0.6 }}>
                    <td>
                      <b>{p.name}</b>
                    </td>
                    <td>{p.kind === 'service' ? 'Service' : 'Person'}</td>
                    <td>{p.team}</td>
                    <td>
                      {p.role_ids.map(
                        (id) =>
                          roleBy[id] && (
                            <span
                              key={id}
                              className="chip"
                              style={{ borderColor: roleBy[id].color, color: roleBy[id].color }}
                            >
                              {roleBy[id].name}
                            </span>
                          ),
                      )}
                    </td>
                    <td className="note">
                      {effectiveRoles(p.role_ids, model.roles)
                        .map((r) => r.name)
                        .join(', ')}
                    </td>
                    <td>
                      {flags(p).map(([t, l]) => (
                        <span key={l} className={'tag ' + t}>
                          {l}
                        </span>
                      ))}
                      {!flags(p).length && <span className="tag ok">OK</span>}
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <Link className="btn sm ghost" href={`/tester?p=${p.id}`}>
                        Test
                      </Link>{' '}
                      <button
                        className="btn sm ghost"
                        onClick={() => {
                          setErr('');
                          setEd({ ...p });
                        }}
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title="Nobody yet" />
        )}
        <p className="note">Names are fictional examples.</p>
      </Card>
      <Modal
        open={!!ed}
        onClose={() => setEd(null)}
        title={ed?.id ? `Edit ${ed.name}` : 'Add a person or service'}
      >
        {ed && (
          <form className="stack" onSubmit={save}>
            <label className="f">Name</label>
            <input
              value={ed.name}
              maxLength={80}
              onChange={(e) => setEd({ ...ed, name: e.target.value })}
              required
              autoFocus
            />
            <label className="f">Type</label>
            <select
              value={ed.kind}
              onChange={(e) =>
                setEd({ ...ed, kind: /** @type {'human' | 'service'} */ (e.target.value) })
              }
            >
              <option value="human">Person</option>
              <option value="service">Service (machine identity)</option>
            </select>
            <label className="f">Team</label>
            <input
              value={ed.team}
              maxLength={60}
              onChange={(e) => setEd({ ...ed, team: e.target.value })}
            />
            <label className="f">Roles</label>
            <div className="checks">
              {model.roles.map((r) => (
                <label key={r.id}>
                  <input
                    type="checkbox"
                    checked={ed.role_ids.includes(r.id)}
                    onChange={(e) =>
                      setEd({
                        ...ed,
                        role_ids: e.target.checked
                          ? [...ed.role_ids, r.id]
                          : ed.role_ids.filter((x) => x !== r.id),
                      })
                    }
                  />{' '}
                  {r.name}
                </label>
              ))}
            </div>
            <label className="row" style={{ gap: 8 }}>
              <input
                type="checkbox"
                style={{ width: 'auto' }}
                checked={ed.mfa}
                onChange={(e) => setEd({ ...ed, mfa: e.target.checked })}
              />{' '}
              Has multi-factor sign-in set up
            </label>
            <label className="row" style={{ gap: 8 }}>
              <input
                type="checkbox"
                style={{ width: 'auto' }}
                checked={ed.active}
                onChange={(e) => setEd({ ...ed, active: e.target.checked })}
              />{' '}
              Active (untick to disable access)
            </label>
            {err && <div className="err">{err}</div>}
            <div className="row">
              {ed.id && (
                <button type="button" className="btn ghost" onClick={del}>
                  Delete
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
