import { requireUser } from '@pillar/core/auth';
import { db, getModel } from '@/lib/db';
import { queryAudit } from '@/lib/data';
import Audit from '@/components/Audit';
export const dynamic = 'force-dynamic';
export default async function Page() {
  const user = await requireUser(db);
  const [model, first] = await Promise.all([getModel(user.id), queryAudit(user.id, { limit: 50 })]);
  return <Audit model={model} first={first} />;
}
