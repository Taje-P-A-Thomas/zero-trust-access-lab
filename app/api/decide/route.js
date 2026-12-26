import { handler, int, str, fail } from '@pillar/core/route';
import { db, loadModel, appendAudit, toEntry } from '@/lib/db';
import { action as act } from '@/lib/validate';
import { ctxFrom, pathFor, verbFor } from '@/lib/request';
export const dynamic = 'force-dynamic';
// Ask the policy engine. Body: { principal_id, resource (API name), action, context: {mfa, network, hour, amount}, log }
export const POST = handler(db, async ({ user, body }) => {
  const a = act(body.action);
  const ctx = ctxFrom(body.context);
  return await db.tx(async (c) => {
    const model = await loadModel(c, user.id);
    const principal = model.principals.find((p) => p.id === int(body.principal_id));
    if (!principal) throw fail(404, 'Person or service not found.');
    const resource = model.resources.find((r) => r.slug === str(body.resource, 40));
    const req = {
      principal,
      resource,
      action: a,
      ctx,
      method: verbFor(a),
      path: pathFor(resource?.slug ?? str(body.resource, 40), a),
    };
    const { entry, decision } = toEntry(model, req, new Date().toISOString(), 'tester');
    const logged = body.log === false ? null : (await appendAudit(c, user.id, [entry]))[0];
    return { decision, entry: logged };
  });
});
