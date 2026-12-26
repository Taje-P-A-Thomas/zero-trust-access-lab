import { handler, int, fail } from '@pillar/core/route';
import { db } from '@/lib/db';
import { principalFields } from '@/lib/principal';
export const dynamic = 'force-dynamic';
export const PATCH = handler(db, async ({ user, params, body }) => {
  const p = await principalFields(db, user.id, body);
  const r = await db.one(
    'UPDATE rbac_principals SET name=$1, kind=$2, team=$3, mfa=$4, active=$5, role_ids=$6 WHERE id=$7 AND user_id=$8 RETURNING *',
    [p.name, p.kind, p.team, p.mfa, p.active, JSON.stringify(p.role_ids), int(params.id), user.id],
  );
  if (!r) throw fail(404, 'Not found.');
  return { principal: r };
});
export const DELETE = handler(db, async ({ user, params }) => {
  const r = await db.q('DELETE FROM rbac_principals WHERE id = $1 AND user_id = $2 RETURNING id', [
    int(params.id),
    user.id,
  ]);
  if (!r.length) throw fail(404, 'Not found.');
  return { ok: true };
});
