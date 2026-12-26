import { handler, str, int, fail } from '@pillar/core/route';
import { db } from '@/lib/db';
import { color } from '@/lib/validate';
export const dynamic = 'force-dynamic';
export const POST = handler(db, async ({ user, body }) => {
  const name = str(body.name, 60);
  if (!name) throw fail(400, 'Give the role a name.');
  const parent = body.parent_id ? int(body.parent_id) : null;
  if (
    parent &&
    !(await db.one('SELECT 1 FROM rbac_roles WHERE id = $1 AND user_id = $2', [parent, user.id]))
  )
    throw fail(400, 'Parent role not found.');
  const role = await db.one(
    'INSERT INTO rbac_roles (user_id, name, description, color, parent_id) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (user_id, name) DO NOTHING RETURNING *',
    [user.id, name, str(body.description, 200), color(body.color), parent],
  );
  if (!role) throw fail(409, 'A role with that name already exists.');
  return { role };
});
