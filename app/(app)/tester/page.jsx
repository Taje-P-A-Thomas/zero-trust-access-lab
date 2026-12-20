import { requireUser } from '@pillar/core/auth';
import { db, getModel } from '@/lib/db';
import Tester from '@/components/Tester';
export const dynamic = 'force-dynamic';
export default async function Page({ searchParams }) {
  const user = await requireUser(db);
  const sp = await searchParams;
  return <Tester model={await getModel(user.id)} initialPrincipal={Number(sp?.p) || null} />;
}
