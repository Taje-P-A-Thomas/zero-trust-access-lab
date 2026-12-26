import { str, fail } from '@pillar/core/route';
export async function principalFields(db, uid, b) {
  const name = str(b.name, 80);
  if (!name) throw fail(400, 'Give them a name.');
  const ids = (await db.q('SELECT id FROM rbac_roles WHERE user_id = $1', [uid])).map((r) => r.id);
  const role_ids = [
    ...new Set(
      (Array.isArray(b.role_ids) ? b.role_ids : []).map(Number).filter((x) => ids.includes(x)),
    ),
  ];
  return {
    name,
    kind: b.kind === 'service' ? 'service' : 'human',
    team: str(b.team, 60),
    mfa: !!b.mfa,
    active: b.active !== false,
    role_ids,
  };
}
