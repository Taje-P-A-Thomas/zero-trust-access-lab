import { str, num, fail } from '@pillar/core/route';
import { ACTIONS, LEVELS, NETWORKS } from './policy.js';
export function conditions(c = {}) {
  const out = {};
  if (c.require_mfa) out.require_mfa = true;
  if (Array.isArray(c.networks)) {
    const n = c.networks.filter((x) => NETWORKS.includes(x));
    if (n.length && n.length < NETWORKS.length) out.networks = [...new Set(n)];
  }
  if (Array.isArray(c.hours) && c.hours.length === 2) {
    const [a, b] = c.hours.map((h) => Math.round(num(h, -1)));
    if (a >= 0 && a <= 23 && b >= 0 && b <= 24 && a !== b) out.hours = [a, b];
  }
  if (c.max_amount !== undefined && c.max_amount !== null && c.max_amount !== '') {
    const m = num(c.max_amount, -1);
    if (m >= 0) out.max_amount = m;
  }
  return out;
}
export const level = (v) => (LEVELS.includes(v) ? v : 'medium');
export const action = (v) => {
  if (!ACTIONS.includes(v)) throw fail(400, 'Unknown action.');
  return v;
};
export const slug = (v) =>
  str(v, 40)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
export const color = (v) => (/^#[0-9a-f]{6}$/i.test(String(v)) ? v : '#7c3aed');
