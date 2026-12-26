import { handler, str, fail } from '@pillar/core/route';
import { db } from '@/lib/db';
import { level, slug } from '@/lib/validate';
export const dynamic = 'force-dynamic';
export const POST = handler(db, async ({ user, body }) => {
  const name = str(body.name, 60);
  const s = slug(body.slug || body.name);
  if (!name || !s) throw fail(400, 'Give the resource a name.');
  const n = await db.one(
    'SELECT count(*)::int AS n, coalesce(max(position),-1)+1 AS pos FROM rbac_resources WHERE user_id = $1',
    [user.id],
  );
  if (n.n >= 20) throw fail(400, 'You can have up to 20 resources.');
  const resource = await db.one(
    'INSERT INTO rbac_resources (user_id, name, slug, level, position) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (user_id, slug) DO NOTHING RETURNING *',
    [user.id, name, s, level(body.level), n.pos],
  );
  if (!resource) throw fail(409, 'A resource with that API name already exists.');
  return { resource };
});
