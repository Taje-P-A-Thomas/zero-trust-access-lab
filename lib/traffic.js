// Realistic fictional API traffic: mostly normal work, with some risky or mistaken requests mixed in.
/** @type {Record<import('./types.js').Action, string>} */
const PATHS = {
  read: 'GET',
  create: 'POST',
  update: 'PATCH',
  delete: 'DELETE',
  approve: 'POST',
  export: 'GET',
};
import { effectiveRoles } from './policy.js';
// Most traffic is people doing their own job (something a role grants); about 1 in 6 is a mistake or a probe.
/**
 * @param {() => number} R random numbers from 0 to 1
 * @param {import('./types.js').Principal[]} principals
 * @param {import('./types.js').Resource[]} resources
 * @param {Pick<import('./types.js').Model, 'roles' | 'grants'>} [model]
 * @returns {import('./types.js').AccessRequest & { principal: import('./types.js').Principal,
 *   resource: import('./types.js').Resource }}
 */
export function makeRequest(R, principals, resources, model) {
  const live = principals.filter((x) => x.active);
  const p =
    !live.length || R() < 0.03
      ? principals[Math.floor(R() * principals.length)]
      : live[Math.floor(R() * live.length)];
  /** @type {import('./types.js').Resource} */
  let res;
  /** @type {import('./types.js').Action} */
  let action;
  const ids = new Set(effectiveRoles(p.role_ids || [], model?.roles || []).map((r) => r.id));
  const mine = (model?.grants || []).filter((g) => ids.has(g.role_id) && g.effect === 'allow');
  if (mine.length && R() < 0.84) {
    const reads = mine.filter((g) => g.action === 'read');
    const g =
      reads.length && R() < 0.6
        ? reads[Math.floor(R() * reads.length)]
        : mine[Math.floor(R() * mine.length)];
    res = resources.find((r) => r.id === g.resource_id) || resources[0];
    action = g.action;
  } else {
    res = resources[Math.floor(R() * resources.length)];
    const roll = R();
    action =
      roll < 0.45
        ? 'read'
        : roll < 0.65
          ? 'update'
          : roll < 0.78
            ? 'create'
            : roll < 0.88
              ? 'export'
              : roll < 0.95
                ? 'approve'
                : 'delete';
  }
  const service = p.kind === 'service';
  const network = service ? 'office' : R() < 0.7 ? 'office' : R() < 0.6 ? 'vpn' : 'public';
  /** @type {import('./types.js').Ctx} */
  const ctx = {
    mfa: service ? true : R() < (p.mfa ? 0.92 : 0.15),
    network,
    hour: service
      ? Math.floor(R() * 24)
      : Math.min(23, Math.max(0, Math.round(8 + R() * 10 + (R() < 0.08 ? 6 : 0)))),
  };
  if (res.slug === 'payments' && (action === 'create' || action === 'approve'))
    ctx.amount =
      Math.round((R() < 0.85 ? 5000 + R() * 400000 : 600000 + R() * 4000000) / 100) * 100;
  const idPart =
    action === 'read' || action === 'create' || action === 'export'
      ? ''
      : '/' + (1000 + Math.floor(R() * 9000));
  const suffix = action === 'approve' ? '/approve' : action === 'export' ? '/export' : '';
  const path = `/api/v1/${res.slug}${idPart}${suffix}`;
  return { principal: p, resource: res, action, ctx, method: PATHS[action], path };
}
