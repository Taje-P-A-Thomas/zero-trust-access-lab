import { fail } from '@pillar/core/route';
import { NETWORKS } from './policy.js';
// Build the context for one request from user input; hour defaults to now in Jamaica.
/**
 * @param {Record<string, unknown>} [c]
 * @returns {import('./types.js').Ctx}
 */
export function ctxFrom(c = {}) {
  const hour =
    c.hour === undefined || c.hour === '' || c.hour === null
      ? new Date(Date.now() - 5 * 3600e3).getUTCHours()
      : Math.round(Number(c.hour));
  if (!(hour >= 0 && hour <= 23)) throw fail(400, 'Hour must be 0 to 23.');
  /** @type {import('./types.js').Ctx} */
  const ctx = {
    mfa: c.mfa === true || c.mfa === 'true' || c.mfa === '1',
    network: NETWORKS.includes(/** @type {import('./types.js').Network} */ (c.network))
      ? /** @type {import('./types.js').Network} */ (c.network)
      : 'office',
    hour,
  };
  if (c.amount !== undefined && c.amount !== '' && c.amount !== null) {
    const a = Number(c.amount);
    if (!(a >= 0)) throw fail(400, 'Amount must be a number.');
    ctx.amount = a;
  }
  return ctx;
}
/** @type {Record<string, string>} */
const VERB = {
  read: 'GET',
  export: 'GET',
  create: 'POST',
  approve: 'POST',
  update: 'PATCH',
  delete: 'DELETE',
};
/** @param {string} res the resource's slug @param {string} action */
export const pathFor = (res, action) =>
  `/api/v1/${res}${['update', 'delete'].includes(action) ? '/1042' : ''}${action === 'approve' ? '/1042/approve' : action === 'export' ? '/export' : ''}`;
/** @param {string} a */
export const verbFor = (a) => VERB[a];
