import { str, num, fail } from '@pillar/core/route';
import { ACTIONS, LEVELS, NETWORKS } from './policy.js';
/**
 * Conditions from a request body, keeping only valid ones.
 * @param {Record<string, unknown>} [c]
 * @returns {import('./types.js').Conditions}
 */
export function conditions(c = {}) {
  /** @type {import('./types.js').Conditions} */
  const out = {};
  if (c.require_mfa) out.require_mfa = true;
  if (Array.isArray(c.networks)) {
    const n = /** @type {import('./types.js').Network[]} */ (
      c.networks.filter((x) => NETWORKS.includes(x))
    );
    if (n.length && n.length < NETWORKS.length) out.networks = [...new Set(n)];
  }
  if (Array.isArray(c.hours) && c.hours.length === 2) {
    const [a, b] = c.hours.map((/** @type {unknown} */ h) => Math.round(num(h, -1)));
    if (a >= 0 && a <= 23 && b >= 0 && b <= 24 && a !== b) out.hours = [a, b];
  }
  if (c.max_amount !== undefined && c.max_amount !== null && c.max_amount !== '') {
    const m = num(c.max_amount, -1);
    if (m >= 0) out.max_amount = m;
  }
  return out;
}
/** @param {unknown} v @returns {import('./types.js').Level} */
export const level = (v) =>
  LEVELS.includes(/** @type {import('./types.js').Level} */ (v))
    ? /** @type {import('./types.js').Level} */ (v)
    : 'medium';
/** @param {unknown} v @returns {import('./types.js').Action} */
export const action = (v) => {
  const a = /** @type {import('./types.js').Action} */ (v);
  if (!ACTIONS.includes(a)) throw fail(400, 'Unknown action.');
  return a;
};
/** @param {unknown} v */
export const slug = (v) =>
  str(v, 40)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
/** @param {unknown} v @returns {string} */
export const color = (v) =>
  /^#[0-9a-f]{6}$/i.test(String(v)) ? /** @type {string} */ (v) : '#7c3aed';
