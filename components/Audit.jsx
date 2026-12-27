'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { PageHead, Card, Modal } from '@pillar/core/ui';
import { F, api } from '@pillar/core/fmt';
import { RULE_LABEL } from './Overview';
import { useDateFormat } from '@pillar/core/date-format';

/** @typedef {import('@/lib/types').AuditRow} AuditRow */
/**
 * @param {{ model: import('@/lib/types').Model, first: { rows: AuditRow[], total: number } }} props
 */
export default function Audit({ model, first }) {
  const df = useDateFormat();
  const router = useRouter();
  const [data, setData] = useState(first);
  const [f, setF] = useState({ decision: '', principal: '', resource: '', q: '' });
  const [page, setPage] = useState(0);
  const [chain, setChain] = useState(/** @type {import('@/lib/types').ChainCheck | null} */ (null));
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  // The entry open in the detail dialog.
  const [row, setRow] = useState(/** @type {AuditRow | null} */ (null));
  const [clear, setClear] = useState(false);
  async function load(nf = f, p = 0) {
    setErr('');
    try {
      const qs = new URLSearchParams({
        ...Object.fromEntries(Object.entries(nf).filter(([, v]) => v)),
        limit: '50',
        offset: String(p * 50),
      });
      setData(await api('/api/audit?' + qs));
      setPage(p);
    } catch (e) {
      setErr(/** @type {Error} */ (e).message);
    }
  }
  /** @param {keyof typeof f} k @param {string} v */
  const setFilter = (k, v) => {
    const nf = { ...f, [k]: v };
    setF(nf);
    load(nf);
  };
  async function verify() {
    setBusy('verify');
    try {
      setChain(await api('/api/audit/verify'));
    } catch (e) {
      setErr(/** @type {Error} */ (e).message);
    } finally {
      setBusy('');
    }
  }
  /** @param {number} n how many requests to simulate */
  async function sim(n) {
    setBusy('sim');
    setMsg('');
    try {
      const r = await api('/api/simulate', { body: { count: n } });
      setMsg(`${r.added} requests sent: ${r.allowed} allowed, ${r.added - r.allowed} denied.`);
      setChain(null);
      await load(f);
      router.refresh();
    } catch (e) {
      setErr(/** @type {Error} */ (e).message);
    } finally {
      setBusy('');
    }
  }
  async function tamper() {
    setBusy('tamper');
    try {
      const r = await api('/api/audit/tamper', { body: {} });
      setMsg(
        `Entry #${r.edited_seq} was quietly changed from deny to allow. Now verify the chain.`,
      );
      setChain(null);
      await load(f, page);
    } catch (e) {
      setErr(/** @type {Error} */ (e).message);
    } finally {
      setBusy('');
    }
  }
  async function doClear() {
    try {
      await api('/api/audit/clear', { body: {} });
      setClear(false);
      setChain(null);
      setMsg('Log cleared. New entries start a fresh chain.');
      await load(f);
      router.refresh();
    } catch (e) {
      setErr(/** @type {Error} */ (e).message);
    }
  }
  const pages = Math.ceil(data.total / 50);
  return (
    <>
      <PageHead
        title="Audit log"
        sub="Each entry stores the hash of the one before it, so any edit or deletion shows up when you verify."
      >
        <a className="btn ghost" href="/api/audit/export">
          Download CSV
        </a>
        <button className="btn ghost" onClick={verify} disabled={!!busy}>
          {busy === 'verify' ? 'Checking…' : 'Verify chain'}
        </button>
        <button className="btn" onClick={() => sim(50)} disabled={!!busy}>
          {busy === 'sim' ? 'Sending…' : 'Simulate 50 requests'}
        </button>
      </PageHead>
      {chain && (
        <div className={'callout ' + (chain.ok ? 'ok' : 'bad')} style={{ marginBottom: 12 }}>
          {chain.ok ? (
            <>
              Chain intact: all {F.n(chain.checked)} entries check out. Latest hash{' '}
              <code>{chain.head?.slice(0, 16)}…</code>
            </>
          ) : (
            <>
              <b>Chain broken at entry #{chain.broken_at}.</b> {chain.problem}
            </>
          )}
        </div>
      )}
      {msg && (
        <div className="callout" style={{ marginBottom: 12 }}>
          {msg}
        </div>
      )}
      {err && (
        <div className="err" style={{ marginBottom: 12 }}>
          {err}
        </div>
      )}
      <Card>
        <div className="grid g4 filters">
          <select value={f.decision} onChange={(e) => setFilter('decision', e.target.value)}>
            <option value="">All decisions</option>
            <option value="allow">Allowed</option>
            <option value="deny">Denied</option>
          </select>
          <select value={f.principal} onChange={(e) => setFilter('principal', e.target.value)}>
            <option value="">Everyone</option>
            {model.principals.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <select value={f.resource} onChange={(e) => setFilter('resource', e.target.value)}>
            <option value="">All resources</option>
            {model.resources.map((r) => (
              <option key={r.id} value={r.slug}>
                {r.name}
              </option>
            ))}
          </select>
          <input
            placeholder="Search path, name or reason"
            value={f.q}
            onChange={(e) => setF({ ...f, q: e.target.value })}
            onKeyDown={(e) => e.key === 'Enter' && load(f)}
          />
        </div>
        <div className="tbl-wrap">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Time</th>
                <th>Who</th>
                <th>Request</th>
                <th>Decision</th>
                <th>Reason</th>
                <th>Source</th>
                <th>Hash</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((r) => (
                <tr key={r.id} onClick={() => setRow(r)} className="clickable">
                  <td className="note">{r.seq}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>{F.dt(r.ts, df)}</td>
                  <td>{r.principal_name}</td>
                  <td className="mono">
                    {r.method} {r.path}
                  </td>
                  <td>
                    <span className={'tag ' + (r.decision === 'allow' ? 'ok' : 'bad')}>
                      {r.decision}
                    </span>
                  </td>
                  <td className="note">{r.reason}</td>
                  <td className="note">{r.source}</td>
                  <td className="mono note">{r.hash.slice(0, 10)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="row" style={{ marginTop: 10 }}>
          <span className="note">{F.n(data.total)} entries</span>
          <span className="sp" />
          <button className="btn sm ghost" disabled={page === 0} onClick={() => load(f, page - 1)}>
            Newer
          </button>
          <span className="note">
            Page {page + 1} of {Math.max(1, pages)}
          </span>
          <button
            className="btn sm ghost"
            disabled={page + 1 >= pages}
            onClick={() => load(f, page + 1)}
          >
            Older
          </button>
        </div>
      </Card>
      <Card
        title="Sandbox tools"
        style={{ marginTop: 16 }}
        sub="For practice only. A real audit log must never be editable or clearable."
      >
        <div className="btns">
          <button className="btn ghost" onClick={() => sim(200)} disabled={!!busy}>
            Simulate 200 requests
          </button>
          <button className="btn ghost" onClick={tamper} disabled={!!busy}>
            Tamper test: edit one entry
          </button>
          <button className="btn ghost" onClick={() => setClear(true)}>
            Clear the log
          </button>
        </div>
      </Card>
      <Modal open={!!row} onClose={() => setRow(null)} title={row ? `Entry #${row.seq}` : ''} wide>
        {row && (
          <div className="stack">
            <div className="grid g2">
              <div>
                <b>{row.principal_name}</b>
                <div className="mono">
                  {row.method} {row.path}
                </div>
                <div className="note">
                  {F.dt(row.ts, df)} · via {row.source}
                </div>
              </div>
              <div>
                <span className={'tag ' + (row.decision === 'allow' ? 'ok' : 'bad')}>
                  {row.decision}
                </span>{' '}
                {row.reason}
                <div className="note">Rule: {RULE_LABEL[row.rule] || row.rule}</div>
              </div>
            </div>
            <div className="note">
              Context: MFA {row.context.mfa ? 'yes' : 'no'} · network {row.context.network} · hour{' '}
              {row.context.hour}
              {row.context.amount != null ? ` · amount ${F.n(row.context.amount)}` : ''}
            </div>
            <div className="mono small">
              previous {row.prev_hash}
              <br />
              this {row.hash}
            </div>
          </div>
        )}
      </Modal>
      <Modal open={clear} onClose={() => setClear(false)} title="Clear the whole log?">
        <p>This deletes every entry and starts a new chain. It can't be undone.</p>
        <div className="row">
          <span className="sp" />
          <button className="btn ghost" onClick={() => setClear(false)}>
            Cancel
          </button>
          <button className="btn danger" onClick={doClear}>
            Clear log
          </button>
        </div>
      </Modal>
    </>
  );
}
