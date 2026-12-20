import { handler } from '@pillar/core/route';
import { db, getModel } from '@/lib/db';
export const dynamic = 'force-dynamic';
export const GET = handler(db, async ({ user }) => getModel(user.id));
