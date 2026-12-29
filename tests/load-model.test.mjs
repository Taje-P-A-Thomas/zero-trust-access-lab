import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

register('./helpers/next-resolve.mjs', import.meta.url);
const { loadModel } = await import('../lib/db.js');

/**
 * A stand-in for one pg client: it refuses a second query while one is still running, the
 * way the next pg driver will, and answers each table with one row.
 */
function singleClient() {
  let busy = false;
  /** @type {{ text: string, params: unknown[] }[]} */
  const seen = [];
  return {
    seen,
    /** @param {string} text @param {unknown[]} params */
    async query(text, params) {
      if (busy) throw new Error('client is already running a query');
      busy = true;
      seen.push({ text, params });
      await new Promise((resolve) => setTimeout(resolve, 5));
      busy = false;
      const table = /FROM (\w+)/.exec(text)?.[1];
      return { rows: [{ table }] };
    },
  };
}

test('loadModel runs its queries one at a time on a single client', async () => {
  const c = singleClient();
  const model = await loadModel(c, 7);
  assert.equal(c.seen.length, 4);
  assert.deepEqual(
    c.seen.map((q) => q.params),
    [[7], [7], [7], [7]],
  );
  assert.deepEqual(model.roles, [{ table: 'rbac_roles' }]);
  assert.deepEqual(model.resources, [{ table: 'rbac_resources' }]);
  assert.deepEqual(model.grants, [{ table: 'rbac_grants' }]);
  assert.deepEqual(model.principals, [{ table: 'rbac_principals' }]);
});
