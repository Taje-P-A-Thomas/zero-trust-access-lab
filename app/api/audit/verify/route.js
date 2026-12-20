import { handler } from '@pillar/core/route';
import { db } from '@/lib/db';
import { verifyChain } from '@/lib/data';
export const dynamic = 'force-dynamic';
export const GET = handler(db, async ({ user }) => verifyChain(user.id));
