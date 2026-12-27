// Shapes of the records this app reads and sends (type checking only; nothing here runs).

/** @typedef {'read' | 'create' | 'update' | 'delete' | 'approve' | 'export'} Action */
/** @typedef {'low' | 'medium' | 'high' | 'critical'} Level */
/** @typedef {'office' | 'vpn' | 'public'} Network */

/** @typedef {{ id: number, name: string, description: string, color: string, parent_id: number | null }} Role */
/** @typedef {{ id: number, name: string, slug: string, level: Level, position: number }} Resource */
/**
 * Extra conditions on an allow: MFA, networks, hours (from, to) and a top amount.
 * @typedef {{ require_mfa?: boolean, networks?: Network[], hours?: number[], max_amount?: number }} Conditions
 */
/**
 * What a role may (or may not) do on a resource.
 * @typedef {{ id: number, role_id: number, resource_id: number, action: Action, effect: 'allow' | 'deny',
 *   conditions: Conditions }} Grant
 */
/**
 * A person or service identity.
 * @typedef {{ id: number, name: string, kind: 'human' | 'service', team: string, mfa: boolean,
 *   active: boolean, role_ids: number[], created_at?: string }} Principal
 */
/** The parts of each record the policy engine reads. */
/** @typedef {Pick<Principal, 'name' | 'active' | 'role_ids'>} PolicyPrincipal */
/** @typedef {Pick<Role, 'id' | 'name' | 'parent_id'>} PolicyRole */
/** @typedef {Pick<Grant, 'role_id' | 'resource_id' | 'action' | 'effect' | 'conditions'>} PolicyGrant */
/** @typedef {Pick<Resource, 'id' | 'name' | 'level'>} PolicyResource */
/** The access model a decision reads. */
/** @typedef {{ roles: Role[], resources: Resource[], grants: Grant[], principals: Principal[] }} Model */

/** Facts about the request: multi-factor sign-in, network, hour (0 to 23) and an amount. */
/** @typedef {{ mfa: boolean, network: Network, hour: number, amount?: number }} Ctx */

/** @typedef {{ rule: string, text: string, result: 'pass' | 'deny' | 'info' | 'allow' | 'fail' }} TraceLine */
/** @typedef {{ allow: boolean, rule: string, reason: string, trace: TraceLine[] }} Decision */

/**
 * A request to check: who, on what, how, and from where.
 * @typedef {{ principal: Principal | null | undefined, resource: Resource | null | undefined, action: string,
 *   ctx: Ctx, method: string, path: string }} AccessRequest
 */

/**
 * One decision as written to the audit trail.
 * @typedef {object} AuditEntry
 * @property {string} ts
 * @property {number | null} principal_id
 * @property {string} principal_name
 * @property {string} method
 * @property {string} path
 * @property {string} resource the resource's slug
 * @property {string} action
 * @property {'allow' | 'deny'} decision
 * @property {string} reason
 * @property {string} rule
 * @property {Partial<Ctx>} context
 * @property {string} source where it came from: api, tester or simulator
 */
/** An audit entry with its place in the hash chain. */
/** @typedef {AuditEntry & { seq: number, prev_hash: string, hash: string }} ChainedEntry */
/** @typedef {ChainedEntry & { id: number }} AuditRow */

/** @typedef {{ ok: boolean, checked: number, broken_at?: number, problem?: string, head?: string }} ChainCheck */

export {};
