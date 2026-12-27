export const APP = {
  id: 'rbac-security-matrix',
  name: 'Zero-Trust Access Lab',
  icon: '🛡️',
  tagline: 'RBAC policy engine with a tamper-evident audit log',
  headline: 'Design who can do what, then watch every request get checked.',
  lede:
    'Build a role-based access matrix with conditions like MFA, network and amount limits. ' +
    'A live policy engine decides each API request with default-deny rules, and every ' +
    'decision goes into a hash-chained audit log you can verify.',
  features: [
    'Roles with inheritance and a resource × action matrix',
    'Conditions: MFA, network, working hours, amount limits',
    'Policy engine with explainable decisions',
    'Traffic simulator for realistic API activity',
    'Hash-chained audit log with one-click verification',
  ],
  brand: '#7c3aed',
  brand2: '#6d28d9',
  soft: '#f3edff',
  disclaimer:
    'Concept app. People, roles and systems are fictional; this is a teaching sandbox, not a security product.',
  nav: [
    { href: '/', label: 'Overview' },
    { href: '/matrix', label: 'Access matrix' },
    { href: '/principals', label: 'People & services' },
    { href: '/tester', label: 'Policy tester' },
    { href: '/audit', label: 'Audit log' },
  ],
};
