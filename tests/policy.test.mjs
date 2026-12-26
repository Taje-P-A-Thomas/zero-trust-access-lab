import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { decide, effectiveRoles } from '../lib/policy.js';
import { canon, hashOf, GENESIS } from '../lib/chain.js';

register('./helpers/next-resolve.mjs', import.meta.url);
const { ctxFrom, pathFor, verbFor } = await import('../lib/request.js');
const { conditions, slug } = await import('../lib/validate.js');

const roles = [
  { id: 1, name: 'Staff', parent_id: null },
  { id: 2, name: 'Finance', parent_id: 1 },
  { id: 3, name: 'Contractor', parent_id: null },
];
const payments = { id: 10, name: 'Payments', level: 'critical' };
const wiki = { id: 11, name: 'Wiki', level: 'low' };
const grants = [
  { role_id: 1, resource_id: 11, action: 'read', effect: 'allow', conditions: {} },
  {
    role_id: 2,
    resource_id: 10,
    action: 'approve',
    effect: 'allow',
    conditions: { max_amount: 500000, hours: [8, 18] },
  },
  { role_id: 3, resource_id: 11, action: 'read', effect: 'deny', conditions: {} },
];
const alice = { name: 'Alice', active: true, role_ids: [2] };
const office = { mfa: true, network: 'office', hour: 10 };
const ask = (over) =>
  decide({
    principal: alice,
    roles,
    grants,
    resource: payments,
    action: 'approve',
    ctx: office,
    ...over,
  });

test('roles inherit from their parents', () => {
  const eff = effectiveRoles([2], roles);
  assert.deepEqual(
    eff.map((r) => [r.name, r.via]),
    [
      ['Finance', null],
      ['Staff', 'Finance'],
    ],
  );
});

test('an allow with its conditions met is granted', () => {
  const d = ask({ ctx: { ...office, amount: 250000 } });
  assert.equal(d.allow, true);
  assert.equal(d.reason, 'Allowed by Finance');
  assert.equal(
    decide({ principal: alice, roles, grants, resource: wiki, action: 'read', ctx: office }).allow,
    true,
  ); // inherited from Staff
});

test('the baseline rules deny before any grant is looked at', () => {
  assert.equal(ask({ principal: null }).rule, 'identity');
  assert.equal(ask({ principal: { ...alice, active: false } }).rule, 'identity');
  assert.equal(ask({ ctx: { ...office, mfa: false } }).rule, 'mfa-critical');
  assert.equal(ask({ ctx: { ...office, network: 'public' } }).rule, 'public-write');
  assert.equal(ask({ action: 'teleport' }).rule, 'default-deny');
});

test('conditions on a grant are enforced and explained', () => {
  const late = ask({ ctx: { ...office, hour: 20 } });
  assert.equal(late.allow, false);
  assert.equal(late.rule, 'conditions');
  assert.match(late.reason, /only between 08:00 and 18:00/);
  const big = ask({ ctx: { ...office, amount: 900000 } });
  assert.match(big.reason, /amount over the 500,000 limit/);
});

test('an explicit deny beats an inherited allow, and no grant means no', () => {
  const both = { ...alice, role_ids: [1, 3] };
  const d = decide({ principal: both, roles, grants, resource: wiki, action: 'read', ctx: office });
  assert.equal(d.rule, 'explicit-deny');
  assert.equal(ask({ action: 'delete' }).rule, 'default-deny');
  assert.ok(d.trace.length >= 3);
});

test('audit entries hash into a tamper-evident chain', () => {
  const e = {
    ts: '2026-12-01T10:00:00Z',
    principal_name: 'Alice',
    method: 'POST',
    path: '/api/v1/payments/1042/approve',
    resource: 'payments',
    action: 'approve',
    decision: 'allow',
    reason: 'Allowed by Finance',
    rule: 'allow',
    context: { mfa: true, network: 'office', hour: 10 },
    prev_hash: GENESIS,
  };
  assert.match(hashOf(e), /^[0-9a-f]{64}$/);
  assert.equal(hashOf(e), hashOf({ ...e }));
  assert.notEqual(hashOf(e), hashOf({ ...e, decision: 'deny' }));
  assert.ok(canon(e).includes('"2026-12-01T10:00:00.000Z"'));
});

test('request context, paths and grant conditions are cleaned', () => {
  assert.deepEqual(ctxFrom({ mfa: 'true', network: 'moon', hour: '7', amount: '50' }), {
    mfa: true,
    network: 'office',
    hour: 7,
    amount: 50,
  });
  assert.throws(() => ctxFrom({ hour: 30 }), /Hour must be 0 to 23/);
  assert.equal(pathFor('payments', 'approve'), '/api/v1/payments/1042/approve');
  assert.equal(verbFor('update'), 'PATCH');
  assert.deepEqual(
    conditions({ require_mfa: 1, networks: ['office', 'mars'], hours: [9, 9], max_amount: '' }),
    {
      require_mfa: true,
      networks: ['office'],
    },
  );
  assert.equal(slug('  Customer Records! '), 'customer-records');
});
