import { requireUser } from '@pillar/core/auth';
import { db, getModel, plain } from '@/lib/db';
import { stats, verifyChain, queryAudit } from '@/lib/data';
import Overview from '@/components/Overview';
export const dynamic = 'force-dynamic';
export default async function Page() {
  const user = await requireUser(db);
  const [model, s, chain, recent] = await Promise.all([
    getModel(user.id),
    stats(user.id),
    verifyChain(user.id),
    queryAudit(user.id, { decision: 'deny', limit: 8 }),
  ]);
  return <Overview model={model} stats={plain(s)} chain={chain} recent={recent.rows} />;
}
