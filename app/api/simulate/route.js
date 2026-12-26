import { handler, num, fail } from '@pillar/core/route';
import { db, simulate } from '@/lib/db';
export const dynamic = 'force-dynamic';
// Fire a burst of fictional API traffic through the policy engine.
export const POST = handler(db, async ({ user, body }) => {
  const n = Math.round(Math.min(200, Math.max(1, num(body.count, 25))));
  const have = await db.one('SELECT count(*)::int AS n FROM rbac_audit WHERE user_id = $1', [
    user.id,
  ]);
  if (have.n + n > 20000)
    throw fail(400, 'The sandbox log holds up to 20,000 entries. Clear it to start a new chain.');
  const rows = await db.tx((c) => simulate(c, user.id, n));
  return { added: rows.length, allowed: rows.filter((r) => r.decision === 'allow').length };
});
