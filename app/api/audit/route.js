import { handler } from '@pillar/core/route';
import { db } from '@/lib/db';
import { queryAudit } from '@/lib/data';
export const dynamic = 'force-dynamic';
export const GET = handler(db, async ({ user, url }) =>
  queryAudit(user.id, Object.fromEntries(url.searchParams)),
);
