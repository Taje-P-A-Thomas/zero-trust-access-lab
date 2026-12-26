import { createHash } from 'node:crypto';
// Canonical form of one audit entry; any change to a field changes its hash and breaks the chain after it.
export const canon = (e) =>
  JSON.stringify([
    new Date(e.ts).toISOString(),
    e.principal_name,
    e.method,
    e.path,
    e.resource,
    e.action,
    e.decision,
    e.reason,
    e.rule,
    [
      e.context?.mfa ? 1 : 0,
      e.context?.network ?? '',
      e.context?.hour ?? '',
      e.context?.amount ?? '',
    ],
    e.prev_hash,
  ]);
export const hashOf = (e) => createHash('sha256').update(canon(e)).digest('hex');
export const GENESIS = '0'.repeat(64);
