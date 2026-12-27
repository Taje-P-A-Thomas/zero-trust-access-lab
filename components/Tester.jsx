'use client';
import { useMemo, useState } from 'react';
import { PageHead, Card, Seg } from '@pillar/core/ui';
import { api } from '@pillar/core/fmt';
import { ACTIONS, NETWORKS, decide } from '@/lib/policy';

/**
 * @param {{ model: import('@/lib/types').Model, initialPrincipal: number | null }} props
 */
export default function Tester({ model, initialPrincipal }) {
  const first = model.principals.find((p) => p.id === initialPrincipal) || model.principals[0];
  const [f, setF] = useState(
    /** @type {{ principal_id: number | undefined, resource: string | undefined, action: string, mfa: boolean,
     *   network: import('@/lib/types').Network, hour: number | string, amount: number | string }} */ ({
      principal_id: first?.id,
      resource: model.resources[0]?.slug,
      action: 'read',
      mfa: first?.mfa ?? true,
      network: 'office',
      hour: 10,
      amount: '',
    }),
  );
  // The last request sent and what came back.
  const [res, setRes] = useState(
    /** @type {{ allow: boolean, reason: string, seq: number, status: number, body?: object, req?: string } | null} */ (
      null
    ),
  );
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState('engine');
  /** @template {keyof typeof f} K @param {K} k @param {(typeof f)[K]} v */
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const principal = model.principals.find((p) => p.id === f.principal_id);
  const resource = model.resources.find((r) => r.slug === f.resource);
  /** @type {import('@/lib/types').Ctx} */
  const ctx = {
    mfa: f.mfa,
    network: f.network,
    hour: Number(f.hour),
    ...(f.amount !== '' ? { amount: Number(f.amount) } : {}),
  };
  // Live preview with the same engine the server uses; nothing is logged until you send.
  const live = useMemo(
    () =>
      decide({
        principal,
        roles: model.roles,
        grants: model.grants,
        resource,
        action: f.action,
        ctx,
      }),
    [JSON.stringify(f)],
  ); // eslint-disable-line
  async function send() {
    setBusy(true);
    setErr('');
    try {
      if (mode === 'engine') {
        const r = await api('/api/decide', {
          body: {
            principal_id: f.principal_id,
            resource: f.resource,
            action: f.action,
            context: ctx,
          },
        });
        setRes({
          allow: r.decision.allow,
          reason: r.decision.reason,
          seq: r.entry.seq,
          status: r.decision.allow ? 200 : 403,
        });
      } else {
        const VERB = /** @type {Record<string, string>} */ ({
          read: 'GET',
          export: 'GET',
          create: 'POST',
          approve: 'POST',
          update: 'PATCH',
          delete: 'DELETE',
        })[f.action];
        const path = `/api/gw/${f.resource}${['update', 'delete', 'approve'].includes(f.action) ? '/1042' : ''}${f.action === 'approve' ? '/approve' : f.action === 'export' ? '/export' : ''}`;
        const r = await fetch(path, {
          method: VERB,
          headers: {
            'x-act-as': String(f.principal_id),
            'x-mfa': String(f.mfa),
            'x-network': f.network,
            'x-hour': String(f.hour),
            ...(f.amount !== '' ? { 'x-amount': String(f.amount) } : {}),
            ...(VERB !== 'GET' ? { 'content-type': 'application/json' } : {}),
          },
          body: VERB !== 'GET' ? '{}' : undefined,
        });
        const j = await r.json();
        setRes({
          allow: r.ok,
          reason: j.reason || 'Allowed',
          seq: j.audit_seq,
          status: r.status,
          body: j,
          req: `${VERB} ${path}`,
        });
      }
    } catch (e) {
      setErr(/** @type {Error} */ (e).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <PageHead
        title="Policy tester"
        sub="Build a request and see exactly why it would be allowed or denied."
      />
      <div className="grid g2">
        <Card title="Request">
          <label className="f">Who</label>
          <select
            value={f.principal_id}
            onChange={(e) => {
              const p = model.principals.find((x) => x.id === +e.target.value);
              setF((x) => ({ ...x, principal_id: +e.target.value, mfa: p?.mfa ?? x.mfa }));
            }}
          >
            {model.principals.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
                {p.active ? '' : ' (disabled)'}
              </option>
            ))}
          </select>
          <label className="f">Resource</label>
          <select value={f.resource} onChange={(e) => set('resource', e.target.value)}>
            {model.resources.map((r) => (
              <option key={r.id} value={r.slug}>
                {r.name} ({r.level})
              </option>
            ))}
          </select>
          <label className="f">Action</label>
          <Seg
            options={ACTIONS.map((a) => [a, a])}
            value={f.action}
            onChange={(v) => set('action', v)}
          />
          <div className="grid g3" style={{ marginTop: 6 }}>
            <div className="stack">
              <label className="f">MFA in this session</label>
              <Seg
                options={[
                  [true, 'Yes'],
                  [false, 'No'],
                ]}
                value={f.mfa}
                onChange={(v) => set('mfa', v)}
              />
            </div>
            <div className="stack">
              <label className="f">Network</label>
              <select
                value={f.network}
                onChange={(e) =>
                  set('network', /** @type {import('@/lib/types').Network} */ (e.target.value))
                }
              >
                {NETWORKS.map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </div>
            <div className="stack">
              <label className="f">Hour (0–23)</label>
              <input
                type="number"
                min="0"
                max="23"
                value={f.hour}
                onChange={(e) => set('hour', Math.min(23, Math.max(0, +e.target.value)))}
              />
            </div>
          </div>
          <label className="f">Amount (for payments)</label>
          <input
            type="number"
            min="0"
            step="1000"
            value={f.amount}
            placeholder="optional"
            onChange={(e) => set('amount', e.target.value)}
          />
          <label className="f">Send through</label>
          <Seg
            options={[
              ['engine', 'Policy engine'],
              ['gateway', 'Mock API gateway'],
            ]}
            value={mode}
            onChange={setMode}
          />
          <div className="row" style={{ marginTop: 12 }}>
            <span className="sp" />
            <button className="btn" onClick={send} disabled={busy || !principal}>
              {busy ? 'Sending…' : 'Send and log it'}
            </button>
          </div>
          {err && <div className="err">{err}</div>}
        </Card>
        <div className="stack">
          <Card
            title="Live preview"
            right={
              <span className={'tag ' + (live.allow ? 'ok' : 'bad')}>
                {live.allow ? 'Would be allowed' : 'Would be denied'}
              </span>
            }
          >
            <ol className="trace">
              {live.trace.map((t, i) => (
                <li key={i} className={t.result}>
                  <span className="r">{t.result}</span>
                  {t.text}
                </li>
              ))}
            </ol>
          </Card>
          {res && (
            <Card
              title="Server response"
              right={
                <span className={'tag ' + (res.allow ? 'ok' : 'bad')}>
                  {res.status} {res.allow ? 'Allowed' : 'Forbidden'}
                </span>
              }
            >
              {res.req && <div className="mono note">{res.req}</div>}
              <p>
                {res.reason}. Written to the audit log as entry <b>#{res.seq}</b>.
              </p>
              {res.body && <pre className="code">{JSON.stringify(res.body, null, 2)}</pre>}
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
