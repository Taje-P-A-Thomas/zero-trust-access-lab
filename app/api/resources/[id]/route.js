import { handler, str, int, fail } from '@pillar/core/route';
import { db } from '@/lib/db';
import { level, slug } from '@/lib/validate';
export const dynamic = 'force-dynamic';
export const PATCH = handler(db, async ({ user, params, body }) => {
  const name = str(body.name, 60);
  const s = slug(body.slug || body.name);
  if (!name || !s) throw fail(400, 'Give the resource a name.');
  try {
    const r = await db.one(
      'UPDATE rbac_resources SET name=$1, slug=$2, level=$3 WHERE id=$4 AND user_id=$5 RETURNING *',
      [name, s, level(body.level), int(params.id), user.id],
    );
    if (!r) throw fail(404, 'Resource not found.');
    return { resource: r };
  } catch (e) {
    if (/** @type {Error & { code?: string }} */ (e).code === '23505')
      throw fail(409, 'A resource with that API name already exists.');
    throw e;
  }
});
export const DELETE = handler(db, async ({ user, params }) => {
  const r = await db.q('DELETE FROM rbac_resources WHERE id = $1 AND user_id = $2 RETURNING id', [
    int(params.id),
    user.id,
  ]);
  if (!r.length) throw fail(404, 'Resource not found.');
  return { ok: true };
});
