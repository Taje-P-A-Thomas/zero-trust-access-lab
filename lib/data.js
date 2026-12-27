import { db, plain } from './db.js';
import { hashOf, GENESIS } from './chain.js';
const COLS =
  'id, seq, ts, principal_id, principal_name, method, path, resource, action, decision, reason, rule, context, source, prev_hash, hash';
/**
 * One page of the audit trail, newest first, with filters from the query string.
 * @param {number} uid
 * @param {Partial<Record<'decision' | 'principal' | 'resource' | 'rule' | 'q' | 'limit' | 'offset', string | number | null>>} [f]
 * @returns {Promise<{ rows: import('./types.js').AuditRow[], total: number }>}
 */
export async function queryAudit(uid, f = {}) {
  const w = ['user_id = $1'];
  /** @type {unknown[]} */
  const a = [uid];
  /** @param {string} sql @param {unknown} v */
  const add = (sql, v) => {
    a.push(v);
    w.push(sql.replace('?', '$' + a.length));
  };
  if (f.decision === 'allow' || f.decision === 'deny') add('decision = ?', f.decision);
  if (f.principal) add('principal_id = ?', Number(f.principal));
  if (f.resource) add('resource = ?', String(f.resource));
  if (f.rule) add('rule = ?', String(f.rule));
  if (f.q) {
    a.push(`%${String(f.q).slice(0, 60)}%`);
    const n = '$' + a.length;
    w.push(`(path ILIKE ${n} OR principal_name ILIKE ${n} OR reason ILIKE ${n})`);
  }
  const limit = Math.min(500, Math.max(1, Number(f.limit) || 100)),
    offset = Math.max(0, Number(f.offset) || 0);
  const [rows, total] = await Promise.all([
    db.q(
      `SELECT ${COLS} FROM rbac_audit WHERE ${w.join(' AND ')} ORDER BY seq DESC LIMIT ${limit} OFFSET ${offset}`,
      a,
    ),
    db.one(`SELECT count(*)::int AS n FROM rbac_audit WHERE ${w.join(' AND ')}`, a),
  ]);
  return plain({ rows, total: total.n });
}
// Walk the whole chain in order and recompute every hash.
/** @param {number} uid @returns {Promise<import('./types.js').ChainCheck>} */
export async function verifyChain(uid) {
  const rows = await db.q(`SELECT ${COLS} FROM rbac_audit WHERE user_id = $1 ORDER BY seq`, [uid]);
  let prev = GENESIS;
  for (const r of rows) {
    if (r.prev_hash !== prev)
      return {
        ok: false,
        checked: rows.length,
        broken_at: r.seq,
        problem: `Entry ${r.seq} does not point to the entry before it (an entry was removed or reordered).`,
      };
    if (hashOf(r) !== r.hash)
      return {
        ok: false,
        checked: rows.length,
        broken_at: r.seq,
        problem: `Entry ${r.seq} was changed after it was written; its contents no longer match its hash.`,
      };
    prev = r.hash;
  }
  return { ok: true, checked: rows.length, head: prev };
}
/**
 * @typedef {{ byHour: { h: string, allow: number, deny: number }[], reasons: { rule: string, n: number }[],
 *   totals: { n: number, deny: number, day: number }, top: { principal_name: string, n: number }[] }} AuditStats
 */
/** @param {number} uid @returns {Promise<AuditStats>} */
export async function stats(uid) {
  const [byHour, reasons, totals, top] = await Promise.all([
    db.q(
      `SELECT to_char(date_trunc('hour', ts AT TIME ZONE 'America/Jamaica'), 'YYYY-MM-DD"T"HH24') AS h,
        count(*) FILTER (WHERE decision='allow')::int AS allow, count(*) FILTER (WHERE decision='deny')::int AS deny
      FROM rbac_audit WHERE user_id = $1 AND ts > now() - interval '72 hours' GROUP BY 1 ORDER BY 1`,
      [uid],
    ),
    db.q(
      `SELECT rule, count(*)::int AS n FROM rbac_audit WHERE user_id = $1 AND decision = 'deny' GROUP BY rule ORDER BY n DESC`,
      [uid],
    ),
    db.one(
      `SELECT count(*)::int AS n, count(*) FILTER (WHERE decision='deny')::int AS deny, count(*) FILTER (WHERE ts > now() - interval '24 hours')::int AS day FROM rbac_audit WHERE user_id = $1`,
      [uid],
    ),
    db.q(
      `SELECT principal_name, count(*)::int AS n FROM rbac_audit WHERE user_id = $1 AND decision = 'deny' GROUP BY principal_name ORDER BY n DESC LIMIT 6`,
      [uid],
    ),
  ]);
  return { byHour, reasons, totals, top };
}
