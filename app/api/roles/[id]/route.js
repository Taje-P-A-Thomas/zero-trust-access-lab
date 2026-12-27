import { handler, str, int, fail } from '@pillar/core/route';
import { db } from '@/lib/db';
import { color } from '@/lib/validate';
export const dynamic = 'force-dynamic';
export const PATCH = handler(db, async ({ user, params, body }) => {
  const id = int(params.id);
  const roles = await db.q('SELECT id, parent_id FROM rbac_roles WHERE user_id = $1', [user.id]);
  const cur = roles.find((r) => r.id === id);
  if (!cur) throw fail(404, 'Role not found.');
  const parent = body.parent_id ? int(body.parent_id) : null;
  if (parent) {
    // inheritance must not loop back to this role
    const by = new Map(roles.map((r) => [r.id, r.parent_id]));
    if (!by.has(parent)) throw fail(400, 'Parent role not found.');
    for (let p = parent, i = 0; p && i < 50; p = by.get(p), i++)
      if (p === id) throw fail(400, 'That would make the role inherit from itself.');
  }
  const name = str(body.name, 60);
  if (!name) throw fail(400, 'Give the role a name.');
  try {
    return {
      role: await db.one(
        'UPDATE rbac_roles SET name=$1, description=$2, color=$3, parent_id=$4 WHERE id=$5 RETURNING *',
        [name, str(body.description, 200), color(body.color), parent, id],
      ),
    };
  } catch (e) {
    if (/** @type {Error & { code?: string }} */ (e).code === '23505')
      throw fail(409, 'A role with that name already exists.');
    throw e;
  }
});
export const DELETE = handler(db, async ({ user, params }) => {
  const id = int(params.id);
  return await db.tx(async (c) => {
    const r = (
      await c.query('DELETE FROM rbac_roles WHERE id = $1 AND user_id = $2 RETURNING id', [
        id,
        user.id,
      ])
    ).rows;
    if (!r.length) throw fail(404, 'Role not found.');
    // Take the role off everyone who held it.
    await c.query(
      `UPDATE rbac_principals SET role_ids = coalesce((SELECT jsonb_agg(x) FROM jsonb_array_elements(role_ids) x WHERE x::int <> $1), '[]') WHERE user_id = $2`,
      [id, user.id],
    );
    return { ok: true };
  });
});
