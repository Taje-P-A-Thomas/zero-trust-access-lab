// The tables that hold each account's own records: used for "Download my data" and the
// owner view's record counts (see @pillar/core/account and @pillar/core/admin).
/** @type {import('@pillar/core/db').OwnedTable[]} */
export const OWNED = [
  { key: 'roles', label: 'Roles', table: 'rbac_roles' },
  { key: 'resources', label: 'Resources', table: 'rbac_resources' },
  { key: 'grants', label: 'Grants', table: 'rbac_grants' },
  { key: 'principals', label: 'People and services', table: 'rbac_principals' },
  { key: 'audit', label: 'Audit log', table: 'rbac_audit' },
];
