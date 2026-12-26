import { handler } from '@pillar/core/route';
import { db } from '@/lib/db';
export const dynamic = 'force-dynamic';
// Start a fresh chain. In a real system this would never be allowed.
export const POST = handler(db, async ({ user }) => {
  await db.q('DELETE FROM rbac_audit WHERE user_id = $1', [user.id]);
  return { ok: true };
});
