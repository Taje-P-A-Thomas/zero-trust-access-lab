import { createDb } from '@pillar/core/db';
import { OWNED } from './owned.js';
import { rng } from '@pillar/core/fmt';
import { decide } from './policy.js';
import { hashOf, GENESIS } from './chain.js';
import { makeRequest } from './traffic.js';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS rbac_roles (id SERIAL PRIMARY KEY, user_id INT NOT NULL REFERENCES rbac_users(id) ON DELETE CASCADE,
  name TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', color TEXT NOT NULL DEFAULT '#7c3aed', parent_id INT REFERENCES rbac_roles(id) ON DELETE SET NULL, UNIQUE (user_id, name));
CREATE TABLE IF NOT EXISTS rbac_resources (id SERIAL PRIMARY KEY, user_id INT NOT NULL REFERENCES rbac_users(id) ON DELETE CASCADE,
  name TEXT NOT NULL, slug TEXT NOT NULL, level TEXT NOT NULL DEFAULT 'medium' CHECK (level IN ('low','medium','high','critical')), position INT NOT NULL DEFAULT 0, UNIQUE (user_id, slug));
CREATE TABLE IF NOT EXISTS rbac_grants (id SERIAL PRIMARY KEY, user_id INT NOT NULL REFERENCES rbac_users(id) ON DELETE CASCADE,
  role_id INT NOT NULL REFERENCES rbac_roles(id) ON DELETE CASCADE, resource_id INT NOT NULL REFERENCES rbac_resources(id) ON DELETE CASCADE,
  action TEXT NOT NULL, effect TEXT NOT NULL CHECK (effect IN ('allow','deny')), conditions JSONB NOT NULL DEFAULT '{}', UNIQUE (role_id, resource_id, action));
CREATE TABLE IF NOT EXISTS rbac_principals (id SERIAL PRIMARY KEY, user_id INT NOT NULL REFERENCES rbac_users(id) ON DELETE CASCADE,
  name TEXT NOT NULL, kind TEXT NOT NULL DEFAULT 'human' CHECK (kind IN ('human','service')), team TEXT NOT NULL DEFAULT '', mfa BOOLEAN NOT NULL DEFAULT TRUE, active BOOLEAN NOT NULL DEFAULT TRUE,
  role_ids JSONB NOT NULL DEFAULT '[]', created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS rbac_audit (id BIGSERIAL PRIMARY KEY, user_id INT NOT NULL REFERENCES rbac_users(id) ON DELETE CASCADE, seq INT NOT NULL,
  ts TIMESTAMPTZ NOT NULL, principal_id INT, principal_name TEXT NOT NULL, method TEXT NOT NULL, path TEXT NOT NULL, resource TEXT NOT NULL, action TEXT NOT NULL,
  decision TEXT NOT NULL, reason TEXT NOT NULL, rule TEXT NOT NULL, context JSONB NOT NULL, source TEXT NOT NULL DEFAULT 'api', prev_hash TEXT NOT NULL, hash TEXT NOT NULL, UNIQUE (user_id, seq));
CREATE INDEX IF NOT EXISTS rbac_audit_user_ts ON rbac_audit (user_id, ts DESC);
`;

/**
 * @param {{ query: (text: string, params: unknown[]) => Promise<{ rows: import('pg').QueryResultRow[] }> }} c
 *   a database client, or anything that runs a query the same way
 * @param {number} uid
 * @returns {Promise<import('./types.js').Model>}
 */
export async function loadModel(c, uid) {
  // One query at a time: c is often a single pooled client inside a transaction, and a pg
  // client must not be handed a second query while the first is still running.
  const roles = await c.query('SELECT * FROM rbac_roles WHERE user_id = $1 ORDER BY id', [uid]);
  const resources = await c.query(
    'SELECT * FROM rbac_resources WHERE user_id = $1 ORDER BY position, id',
    [uid],
  );
  const grants = await c.query('SELECT * FROM rbac_grants WHERE user_id = $1', [uid]);
  const principals = await c.query(
    'SELECT * FROM rbac_principals WHERE user_id = $1 ORDER BY name',
    [uid],
  );
  return /** @type {import('./types.js').Model} */ ({
    roles: roles.rows,
    resources: resources.rows,
    grants: grants.rows,
    principals: principals.rows,
  });
}
// Append decisions to the user's hash chain. Runs inside a transaction holding a per-user lock so links never fork.
/**
 * @param {import('@pillar/core/db').PgClient} c
 * @param {number} uid
 * @param {import('./types.js').AuditEntry[]} entries
 * @returns {Promise<import('./types.js').ChainedEntry[]>}
 */
export async function appendAudit(c, uid, entries) {
  await c.query("SELECT pg_advisory_xact_lock(hashtext('rbac_audit_' || $1::text))", [uid]);
  const last = (
    await c.query('SELECT seq, hash FROM rbac_audit WHERE user_id = $1 ORDER BY seq DESC LIMIT 1', [
      uid,
    ])
  ).rows[0];
  let seq = last ? last.seq : 0,
    prev = last ? last.hash : GENESIS;
  /** @type {import('./types.js').ChainedEntry[]} */
  const out = [];
  for (const e of entries) {
    const row = /** @type {import('./types.js').ChainedEntry} */ ({
      ...e,
      seq: ++seq,
      prev_hash: prev,
    });
    row.hash = hashOf(row);
    prev = row.hash;
    await c.query(
      `INSERT INTO rbac_audit (user_id, seq, ts, principal_id, principal_name, method, path, resource, action, decision, reason, rule, context, source, prev_hash, hash)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
      [
        uid,
        row.seq,
        row.ts,
        row.principal_id,
        row.principal_name,
        row.method,
        row.path,
        row.resource,
        row.action,
        row.decision,
        row.reason,
        row.rule,
        row.context,
        row.source,
        row.prev_hash,
        row.hash,
      ],
    );
    out.push(row);
  }
  return out;
}
/**
 * Decides one request and builds its audit entry.
 * @param {Pick<import('./types.js').Model, 'roles' | 'grants'>} model
 * @param {import('./types.js').AccessRequest} req
 * @param {string} ts
 * @param {string} source
 * @returns {{ entry: import('./types.js').AuditEntry, decision: import('./types.js').Decision }}
 */
export function toEntry(model, req, ts, source) {
  const d = decide({
    principal: req.principal,
    roles: model.roles,
    grants: model.grants,
    resource: req.resource,
    action: req.action,
    ctx: req.ctx,
  });
  return {
    entry: {
      ts,
      principal_id: req.principal?.id ?? null,
      principal_name: req.principal?.name ?? 'unknown',
      method: req.method,
      path: req.path,
      resource: req.resource?.slug ?? 'unknown',
      action: req.action,
      decision: /** @type {'allow' | 'deny'} */ (d.allow ? 'allow' : 'deny'),
      reason: d.reason,
      rule: d.rule,
      context: req.ctx,
      source,
    },
    decision: d,
  };
}
/**
 * Adds `n` simulated access requests to the audit trail.
 * @param {import('@pillar/core/db').PgClient} c database client
 * @param {number} uid
 * @param {number} n
 * @param {{ spreadHours?: number, seed?: number }} [opts]
 */
export async function simulate(c, uid, n, { spreadHours = 0, seed } = {}) {
  const model = await loadModel(c, uid);
  if (!model.principals.length || !model.resources.length) return [];
  const R = rng(seed ?? Math.floor(Math.random() * 1e9));
  const now = Date.now();
  const times = Array.from(
    { length: n },
    () => now - (spreadHours ? R() * spreadHours * 3600e3 : R() * 60e3),
  ).sort((a, b) => a - b);
  const entries = times.map((t) => {
    const req = makeRequest(R, model.principals, model.resources, model);
    req.ctx.hour = spreadHours ? new Date(t - 5 * 3600e3).getUTCHours() : req.ctx.hour;
    return toEntry(model, req, new Date(t).toISOString(), 'simulator').entry;
  });
  return appendAudit(c, uid, entries);
}

/** @type {[string, string, string, string | null][]} name, description, colour, inherits from */
const ROLES = [
  ['Viewer', 'Read-only access to everyday data', '#64748b', null],
  ['Analyst', 'Reports and exports on top of Viewer', '#2563eb', 'Viewer'],
  ['Teller', 'Handles customer accounts and small payments', '#0891b2', 'Viewer'],
  ['Finance Manager', 'Approves payments; inherits Analyst', '#d97706', 'Analyst'],
  ['Security Admin', 'Manages access, never moves money', '#7c3aed', null],
  ['Auditor', 'Reads everything, changes nothing', '#16a34a', null],
  ['Payments Service', 'Machine identity for the payments API', '#db2777', null],
];
/** @type {[string, string, import('./types.js').Level][]} name, slug, level */
const RES = [
  ['Customer accounts', 'accounts', 'high'],
  ['Payments', 'payments', 'critical'],
  ['Reports', 'reports', 'medium'],
  ['Product catalogue', 'catalog', 'low'],
  ['User administration', 'users', 'critical'],
  ['Audit log', 'audit', 'high'],
];
/** @type {[string, string, string, ('allow' | 'deny')?, import('./types.js').Conditions?][]} */
const G = [
  // role, resource, action, effect, conditions
  ['Viewer', 'catalog', 'read'],
  ['Viewer', 'reports', 'read'],
  ['Viewer', 'accounts', 'read', 'allow', { networks: ['office', 'vpn'] }],
  ['Analyst', 'reports', 'create'],
  ['Analyst', 'reports', 'export', 'allow', { require_mfa: true }],
  ['Analyst', 'accounts', 'export', 'allow', { require_mfa: true, networks: ['office'] }],
  ['Teller', 'accounts', 'update', 'allow', { hours: [8, 18] }],
  ['Teller', 'payments', 'read'],
  ['Teller', 'payments', 'create', 'allow', { max_amount: 250000, hours: [8, 18] }],
  ['Teller', 'accounts', 'delete', 'deny'],
  ['Finance Manager', 'payments', 'read'],
  [
    'Finance Manager',
    'payments',
    'approve',
    'allow',
    { max_amount: 2000000, networks: ['office', 'vpn'] },
  ],
  ['Finance Manager', 'payments', 'create', 'allow', { max_amount: 1000000 }],
  ['Security Admin', 'users', 'read'],
  ['Security Admin', 'users', 'create'],
  ['Security Admin', 'users', 'update'],
  ['Security Admin', 'users', 'delete', 'allow', { networks: ['office'] }],
  ['Security Admin', 'audit', 'read'],
  ['Security Admin', 'payments', 'approve', 'deny'],
  ['Security Admin', 'payments', 'create', 'deny'],
  ['Auditor', 'accounts', 'read'],
  ['Auditor', 'payments', 'read'],
  ['Auditor', 'reports', 'read'],
  ['Auditor', 'audit', 'read'],
  ['Auditor', 'audit', 'export', 'allow', { require_mfa: true }],
  ['Auditor', 'users', 'read'],
  ['Payments Service', 'payments', 'create', 'allow', { max_amount: 5000000 }],
  ['Payments Service', 'payments', 'read'],
  ['Payments Service', 'accounts', 'read'],
];
/** @type {Array<[string, string, string, boolean, string[]]>} name, kind, team, MFA, roles */
const PEOPLE = [
  ['Nadia Clarke', 'human', 'Operations', true, ['Teller']],
  ['Marcus Reid', 'human', 'Finance', true, ['Finance Manager']],
  ['Shanice Grant', 'human', 'Data', true, ['Analyst']],
  ['Devon Hall', 'human', 'IT Security', true, ['Security Admin']],
  ['Kerry-Ann Lewis', 'human', 'Internal Audit', true, ['Auditor']],
  ['Omar Bennett', 'human', 'Operations', false, ['Teller']],
  ['Tanya Morgan', 'human', 'Marketing', false, ['Viewer']],
  ['payments-api', 'service', 'Platform', true, ['Payments Service']],
  ['Leon Wright (left company)', 'human', 'Finance', true, ['Analyst']],
];

/** @type {import('@pillar/core/db').SeedUser} */
export async function seedUser(c, uid) {
  /** @type {Record<string, number>} */
  const rid = {};
  for (const [n, d, col] of ROLES)
    rid[n] = (
      await c.query(
        'INSERT INTO rbac_roles (user_id, name, description, color) VALUES ($1,$2,$3,$4) RETURNING id',
        [uid, n, d, col],
      )
    ).rows[0].id;
  for (const [n, , , parent] of ROLES)
    if (parent)
      await c.query('UPDATE rbac_roles SET parent_id = $1 WHERE id = $2', [rid[parent], rid[n]]);
  /** @type {Record<string, number>} */
  const res = {};
  for (const [i, [n, s, l]] of RES.entries())
    res[s] = (
      await c.query(
        'INSERT INTO rbac_resources (user_id, name, slug, level, position) VALUES ($1,$2,$3,$4,$5) RETURNING id',
        [uid, n, s, l, i],
      )
    ).rows[0].id;
  for (const [r, s, a, eff = 'allow', cond = {}] of G)
    await c.query(
      'INSERT INTO rbac_grants (user_id, role_id, resource_id, action, effect, conditions) VALUES ($1,$2,$3,$4,$5,$6)',
      [uid, rid[r], res[s], a, eff, cond],
    );
  for (const [n, k, t, mfa, rs] of PEOPLE)
    await c.query(
      'INSERT INTO rbac_principals (user_id, name, kind, team, mfa, active, role_ids) VALUES ($1,$2,$3,$4,$5,$6,$7)',
      [uid, n, k, t, mfa, !n.includes('left'), JSON.stringify(rs.map((x) => rid[x]))],
    );
  await simulate(c, uid, 420, { spreadHours: 72, seed: 11 });
}
export const db = createDb({
  app: 'rbac-security-matrix',
  prefix: 'rbac_',
  schema: SCHEMA,
  seedUser,
  owned: OWNED,
});
/** @template T @param {T} x @returns {T} */
export const plain = (x) => JSON.parse(JSON.stringify(x));
/** @param {number} uid @returns {Promise<import('./types.js').Model>} */
export const getModel = async (uid) =>
  plain(await loadModel({ query: (s, p) => db.q(s, p).then((rows) => ({ rows })) }, uid));
