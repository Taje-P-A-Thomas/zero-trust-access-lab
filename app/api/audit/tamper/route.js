import { handler, fail } from '@pillar/core/route';
import { db } from '@/lib/db';
export const dynamic = 'force-dynamic';
// Sandbox demo: quietly flip one old denial to "allow" without rehashing, so verification can catch it.
export const POST = handler(db, async ({ user }) => {
  const r = await db.one(
    `UPDATE rbac_audit SET decision = 'allow', reason = 'Allowed (edited)' WHERE id = (SELECT id FROM rbac_audit WHERE user_id = $1 AND decision = 'deny' ORDER BY random() LIMIT 1) RETURNING seq`,
    [user.id],
  );
  if (!r) throw fail(400, 'There are no denials to edit.');
  return { edited_seq: r.seq };
});
