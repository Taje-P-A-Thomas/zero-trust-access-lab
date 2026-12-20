import { requireUser } from '@pillar/core/auth';
import { db, getModel } from '@/lib/db';
import Principals from '@/components/Principals';
export const dynamic = 'force-dynamic';
export default async function Page() {
  const user = await requireUser(db);
  return <Principals model={await getModel(user.id)} />;
}
