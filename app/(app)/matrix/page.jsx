import { requireUser } from '@pillar/core/auth';
import { db, getModel } from '@/lib/db';
import Matrix from '@/components/Matrix';
export const dynamic = 'force-dynamic';
export default async function Page() {
  const user = await requireUser(db);
  return <Matrix model={await getModel(user.id)} />;
}
