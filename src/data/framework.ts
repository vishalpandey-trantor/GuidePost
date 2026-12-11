import type { Competency, EvidenceType, Person, Product, Role, Track } from '../models/types';

const METHODS: EvidenceType[] = ['knowledge', 'practical', 'scenario', 'oral', 'manager'];

interface SeedComp {
  key: string;
  name: string;
  description: string;
  track: Track;
  target: number;
  mandatory: boolean;
}

const PRISMA_ACCESS: SeedComp[] = [
  { key: 'routing', name: 'Routing & Networking', description: 'Reason about how sites and users connect, including remote networks and return paths.', track: 'technical', target: 80, mandatory: true },
  { key: 'architecture', name: 'Prisma Access Architecture', description: 'Explain the service structure a customer needs: users, sites and connections to applications.', track: 'technical', target: 85, mandatory: true },
  { key: 'policy', name: 'Security Policies', description: 'Describe how access policy should follow least privilege and how to test it.', track: 'technical', target: 85, mandatory: true },
  { key: 'traffic', name: 'Traffic Flow & Routing', description: 'Trace the path traffic takes to an application and back.', track: 'technical', target: 80, mandatory: true },
  { key: 'troubleshooting', name: 'Troubleshooting', description: 'Isolate whether a failure is connectivity, routing, policy or the application.', track: 'technical', target: 80, mandatory: true },
  { key: 'configuration', name: 'Product Configuration', description: 'Prepare a safe configuration approach and say what must be validated before cut-over.', track: 'technical', target: 80, mandatory: true },
  { key: 'explanation', name: 'Customer-facing Explanations', description: 'Explain a technical choice in language a customer can use to make a decision.', track: 'technical', target: 85, mandatory: true },
  { key: 'engagement', name: 'Engagement Process', description: 'Sample: how a services engagement is framed, staffed and kicked off.', track: 'process', target: 75, mandatory: true },
  { key: 'execution', name: 'Project Execution', description: 'Sample: delivery rhythm, owners and how status is kept honest.', track: 'process', target: 75, mandatory: true },
  { key: 'documentation', name: 'Documentation Standards', description: 'Sample: what a useful delivery note contains, and what it must not invent.', track: 'process', target: 70, mandatory: true },
  { key: 'escalation', name: 'Escalation', description: 'Sample: when to escalate, who owns the next step, and what context to include.', track: 'process', target: 70, mandatory: false },
  { key: 'customer', name: 'Customer Engagement', description: 'Sample: expectations for discovery, follow-through and plain-language updates.', track: 'process', target: 80, mandatory: true },
  { key: 'time', name: 'Time Reporting', description: 'Sample: how billable and non-billable time is categorised.', track: 'tools', target: 75, mandatory: true },
  { key: 'dashboards', name: 'Dashboards', description: 'Sample: how to read a delivery dashboard without treating it as a performance verdict.', track: 'tools', target: 70, mandatory: false },
  { key: 'tracking', name: 'Project Tracking', description: 'Sample: keeping tasks, owners and dates current in the project tracker.', track: 'tools', target: 75, mandatory: true },
  { key: 'reporting', name: 'Reporting Tools', description: 'Sample: writing a short status that separates facts, risks and asks.', track: 'tools', target: 70, mandatory: false },
];

const PRISMA_CLOUD: SeedComp[] = [
  { key: 'cloud-architecture', name: 'Cloud Service Architecture', description: 'Sample placeholder so the framework can change with the product. Not a cloud curriculum.', track: 'technical', target: 80, mandatory: true },
  { key: 'posture', name: 'Cloud Posture Basics', description: 'Sample: explain what a posture finding means and what evidence would close it.', track: 'technical', target: 80, mandatory: true },
  { key: 'identity', name: 'Identity and Access', description: 'Sample: describe how identity feeds access decisions.', track: 'technical', target: 80, mandatory: true },
  { key: 'policy', name: 'Security Policies', description: 'Describe least-privilege access and how a change should be tested.', track: 'technical', target: 85, mandatory: true },
  { key: 'troubleshooting', name: 'Troubleshooting', description: 'Isolate whether a failure is configuration, identity or policy.', track: 'technical', target: 80, mandatory: true },
  { key: 'explanation', name: 'Customer-facing Explanations', description: 'Explain a finding and a next step in customer language.', track: 'technical', target: 85, mandatory: true },
  { key: 'documentation', name: 'Documentation Standards', description: 'Sample: what a useful delivery note contains.', track: 'process', target: 70, mandatory: true },
  { key: 'customer', name: 'Customer Engagement', description: 'Sample: expectations for discovery and follow-through.', track: 'process', target: 80, mandatory: true },
  { key: 'time', name: 'Time Reporting', description: 'Sample: billable and non-billable categories.', track: 'tools', target: 75, mandatory: true },
  { key: 'tracking', name: 'Project Tracking', description: 'Sample: keeping the project tracker current.', track: 'tools', target: 75, mandatory: true },
];

export const ROLES: Role[] = [
  { id: 'role-sc', name: 'Solutions Consultant', description: 'Guides customers through discovery, design explanation and practical validation.' },
  { id: 'role-ssc', name: 'Senior Solutions Consultant', description: 'Same journey shape, with higher proficiency targets.' },
];

export const PRODUCTS: Product[] = [
  { id: 'prod-pa', name: 'Prisma Access', description: 'Pilot product used for the sample technical track.' },
  { id: 'prod-pc', name: 'Prisma Cloud', description: 'Alternate sample product so the framework is not hard-wired to one catalogue.' },
];

export const PEOPLE: Person[] = [
  { id: 'person-meera', name: 'Meera Kapoor', title: 'L&D Manager', kind: 'manager' },
  { id: 'person-daniel', name: 'Daniel Cho', title: 'Delivery Manager', kind: 'manager' },
  { id: 'person-samir', name: 'Samir Joshi', title: 'Onboarding buddy', kind: 'buddy' },
  { id: 'person-lena', name: 'Lena Ortiz', title: 'Onboarding buddy', kind: 'buddy' },
];

export function buildCompetencies(): Competency[] {
  const specs = [
    { roleId: 'role-sc', productId: 'prod-pa', prefix: 'sc-pa', items: PRISMA_ACCESS, delta: 0 },
    { roleId: 'role-ssc', productId: 'prod-pa', prefix: 'ssc-pa', items: PRISMA_ACCESS, delta: 5 },
    { roleId: 'role-sc', productId: 'prod-pc', prefix: 'sc-pc', items: PRISMA_CLOUD, delta: 0 },
    { roleId: 'role-ssc', productId: 'prod-pc', prefix: 'ssc-pc', items: PRISMA_CLOUD, delta: 5 },
  ];
  const out: Competency[] = [];
  for (const spec of specs) {
    for (const item of spec.items) {
      out.push({
        id: `${spec.prefix}-${item.key}`,
        key: item.key,
        name: item.name,
        description: item.description,
        roleId: spec.roleId,
        productId: spec.productId,
        track: item.track,
        targetScore: Math.min(95, item.target + spec.delta),
        mandatory: item.mandatory,
        assessmentMethods: METHODS,
      });
    }
  }
  return out;
}
