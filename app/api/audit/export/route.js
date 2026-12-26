import { handler } from '@pillar/core/route';
import { toCSV } from '@pillar/core/fmt';
import { db } from '@/lib/db';
export const dynamic = 'force-dynamic';
export const GET = handler(db, async ({ user }) => {
  const rows = await db.q(
    'SELECT seq, ts, principal_name, method, path, resource, action, decision, rule, reason, context, source, prev_hash, hash FROM rbac_audit WHERE user_id = $1 ORDER BY seq',
    [user.id],
  );
  const csv = toCSV([
    [
      'seq',
      'time_utc',
      'principal',
      'method',
      'path',
      'resource',
      'action',
      'decision',
      'rule',
      'reason',
      'mfa',
      'network',
      'hour',
      'amount',
      'source',
      'prev_hash',
      'hash',
    ],
    ...rows.map((r) => [
      r.seq,
      new Date(r.ts).toISOString(),
      r.principal_name,
      r.method,
      r.path,
      r.resource,
      r.action,
      r.decision,
      r.rule,
      r.reason,
      r.context.mfa ? 'yes' : 'no',
      r.context.network,
      r.context.hour,
      r.context.amount ?? '',
      r.source,
      r.prev_hash,
      r.hash,
    ]),
  ]);
  return new Response(csv, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': 'attachment; filename="audit-log.csv"',
    },
  });
});
