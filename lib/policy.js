// Zero-trust policy engine. Pure: the same code explains decisions in the browser and makes them on the server.
export const ACTIONS = ['read', 'create', 'update', 'delete', 'approve', 'export'];
export const WRITE = new Set(['create', 'update', 'delete', 'approve']);
export const LEVELS = ['low', 'medium', 'high', 'critical'];
export const NETWORKS = ['office', 'vpn', 'public'];
export const BASELINE = [
  ['identity', 'Unknown or disabled identities are always denied.'],
  ['mfa-critical', 'Anything on a critical resource needs multi-factor sign-in.'],
  ['public-write', 'No changes to high or critical resources from a public network.'],
  ['explicit-deny', 'An explicit deny beats any allow.'],
  ['default-deny', 'With no matching allow, the answer is no.'],
];
// Every role a principal holds, including the roles those inherit from.
export function effectiveRoles(roleIds, roles) {
  const byId = new Map(roles.map((r) => [r.id, r]));
  const out = [];
  const seen = new Set();
  const walk = (id, via) => {
    if (seen.has(id) || !byId.has(id)) return;
    seen.add(id);
    const r = byId.get(id);
    out.push({ ...r, via });
    if (r.parent_id) walk(r.parent_id, via || r.name);
  };
  roleIds.forEach((id) => walk(id, null));
  return out;
}
function checkConditions(c = {}, ctx) {
  const fails = [];
  if (c.require_mfa && !ctx.mfa) fails.push('needs multi-factor sign-in');
  if (Array.isArray(c.networks) && c.networks.length && !c.networks.includes(ctx.network))
    fails.push(`only from ${c.networks.join(' or ')}`);
  if (Array.isArray(c.hours) && c.hours.length === 2) {
    const [a, b] = c.hours;
    const h = ctx.hour;
    const ok = a <= b ? h >= a && h < b : h >= a || h < b;
    if (!ok)
      fails.push(
        `only between ${String(a).padStart(2, '0')}:00 and ${String(b).padStart(2, '0')}:00`,
      );
  }
  if (c.max_amount != null && ctx.amount != null && Number(ctx.amount) > Number(c.max_amount))
    fails.push(`amount over the ${Number(c.max_amount).toLocaleString('en-US')} limit`);
  return fails;
}
// principal: {active, kind, role_ids}; request: {resource (row), action}; ctx: {mfa, network, hour, amount}
export function decide({ principal, roles, grants, resource, action, ctx }) {
  const trace = [];
  const T = (rule, text, result) => trace.push({ rule, text, result });
  const out = (allow, rule, reason) => ({ allow, rule, reason, trace });
  if (!principal) {
    T('identity', 'Identity not recognised', 'deny');
    return out(false, 'identity', 'Unknown identity');
  }
  if (!principal.active) {
    T('identity', `${principal.name} is disabled`, 'deny');
    return out(false, 'identity', 'Identity is disabled');
  }
  T('identity', `${principal.name} is active`, 'pass');
  if (!resource) {
    T('default-deny', 'Resource not recognised', 'deny');
    return out(false, 'default-deny', 'Unknown resource');
  }
  if (!ACTIONS.includes(action)) {
    T('default-deny', `Unknown action "${action}"`, 'deny');
    return out(false, 'default-deny', 'Unknown action');
  }
  if (resource.level === 'critical' && !ctx.mfa) {
    T('mfa-critical', `${resource.name} is critical and this session has no MFA`, 'deny');
    return out(false, 'mfa-critical', 'Critical resource needs MFA');
  }
  if (resource.level === 'critical')
    T('mfa-critical', 'MFA present for a critical resource', 'pass');
  if (
    ctx.network === 'public' &&
    WRITE.has(action) &&
    (resource.level === 'high' || resource.level === 'critical')
  ) {
    T('public-write', `${action} on a ${resource.level} resource from a public network`, 'deny');
    return out(false, 'public-write', 'No changes from a public network');
  }
  const eff = effectiveRoles(principal.role_ids || [], roles);
  if (!eff.length) {
    T('default-deny', 'Holds no roles', 'deny');
    return out(false, 'default-deny', 'No roles assigned');
  }
  T(
    'roles',
    `Roles: ${eff.map((r) => (r.via ? `${r.name} (through ${r.via})` : r.name)).join(', ')}`,
    'info',
  );
  const rel = grants.filter(
    (g) =>
      g.resource_id === resource.id && g.action === action && eff.some((r) => r.id === g.role_id),
  );
  const denies = rel.filter((g) => g.effect === 'deny');
  if (denies.length) {
    const r = eff.find((x) => x.id === denies[0].role_id);
    T('explicit-deny', `${r.name} explicitly denies ${action} on ${resource.name}`, 'deny');
    return out(false, 'explicit-deny', `Denied by ${r.name}`);
  }
  const allows = rel.filter((g) => g.effect === 'allow');
  if (!allows.length) {
    T('default-deny', `No role allows ${action} on ${resource.name}`, 'deny');
    return out(false, 'default-deny', 'No matching permission');
  }
  const failed = [];
  for (const g of allows) {
    const r = eff.find((x) => x.id === g.role_id);
    const f = checkConditions(g.conditions, ctx);
    if (!f.length) {
      T(
        'allow',
        `${r.name} allows ${action} on ${resource.name}${Object.keys(g.conditions || {}).length ? ' and its conditions are met' : ''}`,
        'allow',
      );
      return out(true, 'allow', `Allowed by ${r.name}`);
    }
    failed.push(`${r.name}: ${f.join(', ')}`);
    T('conditions', `${r.name} allows it, but ${f.join(', ')}`, 'fail');
  }
  return out(false, 'conditions', `Conditions not met (${failed[0]})`);
}
