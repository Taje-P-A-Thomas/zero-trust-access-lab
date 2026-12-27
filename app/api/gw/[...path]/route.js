import { handler, int, fail } from '@pillar/core/route';
import { db, loadModel, appendAudit, toEntry } from '@/lib/db';
import { ctxFrom } from '@/lib/request';
export const dynamic = 'force-dynamic';
// A mock API behind the policy engine. Say who is calling with headers:
//   x-act-as: principal id, x-mfa: true|false, x-network: office|vpn|public, x-hour: 0-23, x-amount: number
// GET /api/gw/payments → read, POST → create, PATCH /payments/7 → update, DELETE → delete,
// POST /payments/7/approve → approve, GET /payments/export → export.
/** @param {string} method @param {string[]} parts @returns {string | undefined} */
function actionOf(method, parts) {
  if (method === 'GET') return parts.at(-1) === 'export' ? 'export' : 'read';
  if (method === 'POST') return parts.at(-1) === 'approve' ? 'approve' : 'create';
  return /** @type {Record<string, string>} */ ({
    PATCH: 'update',
    PUT: 'update',
    DELETE: 'delete',
  })[method];
}
const gw = (/** @type {string} */ method) =>
  handler(db, async ({ user, req, params, body }) => {
    const parts = /** @type {string[]} */ (params.path || []).map(String).slice(0, 4);
    const action = actionOf(method, parts);
    if (!action || !parts[0]) throw fail(400, 'Unsupported request.');
    const h = (/** @type {string} */ k) => req.headers.get(k);
    const ctx = ctxFrom({
      mfa: h('x-mfa'),
      network: h('x-network') || undefined,
      hour: h('x-hour') ?? undefined,
      amount: h('x-amount') ?? body?.amount,
    });
    return await db.tx(async (c) => {
      const model = await loadModel(c, user.id);
      const principal = h('x-act-as')
        ? model.principals.find((p) => p.id === int(h('x-act-as')))
        : null;
      const resource = model.resources.find((r) => r.slug === parts[0]);
      const path = '/api/v1/' + parts.join('/');
      const { entry, decision } = toEntry(
        model,
        { principal, resource, action, ctx, method, path },
        new Date().toISOString(),
        'gateway',
      );
      const [row] = await appendAudit(c, user.id, [entry]);
      if (!decision.allow)
        return Response.json(
          { error: 'forbidden', reason: decision.reason, audit_seq: row.seq },
          { status: 403 },
        );
      return Response.json({
        ok: true,
        // Allowed, so the resource exists.
        resource: /** @type {import('@/lib/types').Resource} */ (resource).slug,
        action,
        audit_seq: row.seq,
        data: action === 'read' ? [{ id: 1042, note: 'Sample record (fictional)' }] : { id: 1042 },
      });
    });
  });
export const GET = gw('GET');
export const POST = gw('POST');
export const PATCH = gw('PATCH');
export const DELETE = gw('DELETE');
