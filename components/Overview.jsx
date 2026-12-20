'use client';
import Link from 'next/link';
import { PageHead, Card, Kpi, Chart, Empty } from '@pillar/core/ui';
import { F } from '@pillar/core/fmt';
import { BASELINE } from '@/lib/policy';
export const RULE_LABEL = { identity: 'Unknown or disabled identity', 'mfa-critical': 'Critical resource without MFA', 'public-write': 'Change from a public network', 'explicit-deny': 'Explicit deny', 'default-deny': 'No matching permission', conditions: 'Conditions not met', allow: 'Allowed' };
export default function Overview({ model, stats, chain, recent }) {
  const t = stats.totals; const hours = stats.byHour;
  return (<>
    <PageHead title="Access overview" sub="Every request is checked against your matrix and the zero-trust rules, then written to a hash-chained log.">
      <Link className="btn ghost" href="/tester">Test a request</Link><Link className="btn" href="/audit">Open audit log</Link>
    </PageHead>
    <div className="grid g4">
      <Kpi label="Requests, last 24 hours" value={F.n(t.day)} note={`${F.n(t.n)} in the log`} />
      <Kpi label="Denied" value={F.p(t.n ? t.deny / t.n : 0, 1)} note={`${F.n(t.deny)} requests`} tone="warn" />
      <Kpi label="Roles and people" value={`${model.roles.length} · ${model.principals.length}`} note={`${model.principals.filter((p) => !p.active).length} disabled, ${model.principals.filter((p) => p.kind === 'human' && !p.mfa).length} without MFA`} />
      <Kpi label="Audit chain" value={chain.ok ? 'Intact' : 'Broken'} note={chain.ok ? `${F.n(chain.checked)} entries verified` : `at entry ${chain.broken_at}`} tone={chain.ok ? 'ok' : 'bad'} />
    </div>
    {!chain.ok && <div className="callout bad" style={{ marginTop: 16 }}><b>The audit log fails verification.</b> {chain.problem} <Link href="/audit">See the log</Link></div>}
    <div className="grid g2" style={{ marginTop: 16 }}>
      <Card title="Decisions per hour, last 72 hours">
        {hours.length ? <Chart kind="bar" labels={hours.map((h) => h.h.slice(11) === '00' ? h.h.slice(5, 10) : '')} stacks={[{ name: 'Allowed', color: '#a78bfa', data: hours.map((h) => h.allow) }, { name: 'Denied', color: '#dc2626', data: hours.map((h) => h.deny) }]} yFmt={(v) => F.n(v)} />
          : <Empty title="No traffic yet">Run the simulator on the audit log page.</Empty>}
      </Card>
      <Card title="Why requests were denied">
        {stats.reasons.length ? <Chart kind="hbar" labels={stats.reasons.map((r) => RULE_LABEL[r.rule] || r.rule)} values={stats.reasons.map((r) => r.n)} color="#dc2626" pl={210} xFmt={(v) => F.n(v)} /> : <Empty title="No denials yet" />}
      </Card>
      <Card title="Most denied identities" sub="A disabled account still trying, or someone missing MFA, shows up here first.">
        {stats.top.length ? <Chart kind="hbar" labels={stats.top.map((r) => r.principal_name)} values={stats.top.map((r) => r.n)} color="#f59e0b" pl={190} xFmt={(v) => F.n(v)} /> : <Empty title="No denials yet" />}
      </Card>
      <Card title="Zero-trust rules" sub="Always on, before your matrix is checked.">
        <ol className="rules">{BASELINE.map(([k, t]) => <li key={k}>{t}</li>)}</ol>
      </Card>
    </div>
    <Card title="Latest denials" style={{ marginTop: 16 }}>
      {recent.length ? <div className="tbl-wrap"><table><thead><tr><th>When</th><th>Who</th><th>Request</th><th>Reason</th></tr></thead>
        <tbody>{recent.map((r) => <tr key={r.id}><td>{F.dt(r.ts)}</td><td>{r.principal_name}</td><td className="mono">{r.method} {r.path}</td><td className="note">{r.reason}</td></tr>)}</tbody></table></div> : <Empty title="No denials" />}
    </Card>
  </>);
}
