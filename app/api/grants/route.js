import { handler, int, fail } from '@pillar/core/route';
import { db } from '@/lib/db';
import { conditions, action } from '@/lib/validate';
export const dynamic = 'force-dynamic';
// Set one matrix cell. effect: 'allow' | 'deny' | null (clear).
export const PUT = handler(db, async ({ user, body }) => {
  const role = int(body.role_id),
    res = int(body.resource_id),
    a = action(body.action);
  const ok = await db.one(
    'SELECT (SELECT 1 FROM rbac_roles WHERE id = $1 AND user_id = $3) AS r, (SELECT 1 FROM rbac_resources WHERE id = $2 AND user_id = $3) AS s',
    [role, res, user.id],
  );
  if (!ok.r || !ok.s) throw fail(404, 'Role or resource not found.');
  if (!body.effect) {
    await db.q('DELETE FROM rbac_grants WHERE role_id = $1 AND resource_id = $2 AND action = $3', [
      role,
      res,
      a,
    ]);
    return { grant: null };
  }
  if (!['allow', 'deny'].includes(body.effect)) throw fail(400, 'Effect must be allow or deny.');
  const grant = await db.one(
    `INSERT INTO rbac_grants (user_id, role_id, resource_id, action, effect, conditions) VALUES ($1,$2,$3,$4,$5,$6)
    ON CONFLICT (role_id, resource_id, action) DO UPDATE SET effect = EXCLUDED.effect, conditions = EXCLUDED.conditions RETURNING *`,
    [user.id, role, res, a, body.effect, body.effect === 'deny' ? {} : conditions(body.conditions)],
  );
  return { grant };
});
