import { handler, fail } from '@pillar/core/route';
import { db } from '@/lib/db';
import { principalFields } from '@/lib/principal';
export const dynamic = 'force-dynamic';
export const POST = handler(db, async ({ user, body }) => {
  const n = await db.one('SELECT count(*)::int AS n FROM rbac_principals WHERE user_id = $1', [
    user.id,
  ]);
  if (n.n >= 100) throw fail(400, 'You can have up to 100 people and services.');
  const p = await principalFields(db, user.id, body);
  return {
    principal: await db.one(
      'INSERT INTO rbac_principals (user_id, name, kind, team, mfa, active, role_ids) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *',
      [user.id, p.name, p.kind, p.team, p.mfa, p.active, JSON.stringify(p.role_ids)],
    ),
  };
});
