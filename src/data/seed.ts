import { QUESTIONS, scoreAnswer } from '../data/questions';
import { buildTemplates } from '../data/content';
import { buildCompetencies, PEOPLE, PRODUCTS, ROLES } from '../data/framework';
import type {
  ActivityTemplate,
  AppState,
  Assessment,
  Employee,
  EmployeeCompetency,
  EvidenceType,
  LearningPlan,
  Phase,
  PlanActivity,
} from '../models/types';
import { emptyEvidence, DEFAULT_WEIGHTS } from '../services/scoring';
import { generatePlan, stampPace, type Pace } from '../services/planning';
import { DEMO_TODAY, addDays, uid } from '../utils/format';

const BASELINE: Record<string, number> = {
  routing: 52,
  architecture: 68,
  policy: 72,
  traffic: 61,
  troubleshooting: 55,
  configuration: 63,
  explanation: 74,
  engagement: 70,
  execution: 66,
  documentation: 60,
  escalation: 64,
  customer: 73,
  time: 58,
  dashboards: 50,
  tracking: 62,
  reporting: 54,
  'cloud-architecture': 60,
  posture: 57,
  identity: 63,
};

type Profile = {
  id: string;
  name: string;
  code: string;
  email: string;
  day: number;
  roleId: string;
  productId: string;
  managerId: string;
  buddyId: string;
  phase: Phase;
  pace: Pace | 'none';
  planStatus: LearningPlan['status'] | 'none';
  experienceLevel: string;
  specialization: string;
  previousExperience: string;
  checkIn: Employee['checkInFrequency'];
  completedOn?: string;
  joining?: string;
  self?: Record<string, number>;
};

const PROFILES: Profile[] = [
  { id: 'emp-maya', name: 'Maya Chen', code: 'EMP-2401', email: 'maya.chen@example.com', day: 44, roleId: 'role-sc', productId: 'prod-pa', managerId: 'person-meera', buddyId: 'person-samir', phase: 'active', pace: 'complete', planStatus: 'approved', experienceLevel: 'Experienced hire', specialization: 'Secure access', previousExperience: 'Five years in network consulting. New to this product.', checkIn: 'weekly' },
  { id: 'emp-samira', name: 'Samira Diaz', code: 'EMP-2408', email: 'samira.diaz@example.com', day: 36, roleId: 'role-sc', productId: 'prod-pa', managerId: 'person-meera', buddyId: 'person-lena', phase: 'active', pace: 'complete', planStatus: 'approved', experienceLevel: 'Experienced hire', specialization: 'Customer workshops', previousExperience: 'Delivered connectivity workshops. Product configuration is new.', checkIn: 'weekly' },
  { id: 'emp-noah', name: 'Noah Grant', code: 'EMP-2414', email: 'noah.grant@example.com', day: 40, roleId: 'role-ssc', productId: 'prod-pa', managerId: 'person-daniel', buddyId: 'person-lena', phase: 'active', pace: 'complete', planStatus: 'approved', experienceLevel: 'Senior hire', specialization: 'Troubleshooting', previousExperience: 'Strong architecture background, uneven incident practice.', checkIn: 'biweekly' },
  { id: 'emp-priya', name: 'Priya Nair', code: 'EMP-2420', email: 'priya.nair@example.com', day: 22, roleId: 'role-sc', productId: 'prod-pa', managerId: 'person-meera', buddyId: 'person-samir', phase: 'active', pace: 'on_track', planStatus: 'approved', experienceLevel: 'Mid-level hire', specialization: 'Branch connectivity', previousExperience: 'Knows core networking. Has not designed this service before.', checkIn: 'weekly' },
  { id: 'emp-jordan', name: 'Jordan Hale', code: 'EMP-2426', email: 'jordan.hale@example.com', day: 31, roleId: 'role-sc', productId: 'prod-pa', managerId: 'person-meera', buddyId: 'person-samir', phase: 'active', pace: 'behind', planStatus: 'approved', experienceLevel: 'New graduate', specialization: 'General networking', previousExperience: 'Classroom networking only.', checkIn: 'weekly', self: { routing: 70 } },
  { id: 'emp-leo', name: 'Leo Park', code: 'EMP-2433', email: 'leo.park@example.com', day: 4, roleId: 'role-sc', productId: 'prod-pa', managerId: 'person-meera', buddyId: 'person-lena', phase: 'plan_pending', pace: 'fresh', planStatus: 'pending_approval', experienceLevel: 'Career switch', specialization: 'Security policy', previousExperience: 'Policy background, limited routing practice.', checkIn: 'weekly', self: { routing: 82, troubleshooting: 76 } },
  { id: 'emp-riley', name: 'Riley Brooks', code: 'EMP-2440', email: 'riley.brooks@example.com', day: 2, roleId: 'role-sc', productId: 'prod-pa', managerId: 'person-daniel', buddyId: 'person-samir', phase: 'baseline_pending', pace: 'none', planStatus: 'none', experienceLevel: 'New hire', specialization: 'Not yet declared', previousExperience: 'Joined this week. Baseline not started.', checkIn: 'weekly' },
  { id: 'emp-avery', name: 'Avery Quinn', code: 'EMP-2302', email: 'avery.quinn@example.com', day: 41, roleId: 'role-sc', productId: 'prod-pa', managerId: 'person-meera', buddyId: 'person-lena', phase: 'closed', pace: 'complete', planStatus: 'approved', experienceLevel: 'Experienced hire', specialization: 'Prisma Access', previousExperience: 'Completed the sample programme.', checkIn: 'biweekly', joining: '2026-09-01', completedOn: '2026-10-12' },
];

function cell(score: number | null, source?: string) {
  return score == null ? { score: null } : { score, assessedAt: '2026-12-01', source };
}

function channels(scores: Partial<Record<EvidenceType, number | null>>, source: string) {
  const evidence = emptyEvidence();
  (Object.keys(evidence) as EvidenceType[]).forEach((type) => {
    const score = scores[type];
    if (score != null) evidence[type] = cell(score, source);
  });
  return evidence;
}

function evidenceFor(profile: Profile, key: string) {
  const baseline = BASELINE[key] ?? 60;
  if (profile.id === 'emp-riley') return { baseline: null, evidence: emptyEvidence() };
  if (profile.id === 'emp-leo') return { baseline, evidence: channels({ knowledge: baseline }, 'Baseline assessment') };
  if (profile.id === 'emp-avery') return { baseline, evidence: channels({ knowledge: 90, practical: 88, scenario: 86, oral: 87, manager: 90 }, 'Final evidence pack') };
  if (profile.id === 'emp-maya') {
    if (key === 'policy') return { baseline, evidence: channels({ knowledge: 78, practical: 80, scenario: 76, oral: 74 }, 'Latest evidence') };
    return { baseline, evidence: channels({ knowledge: 88, practical: 90, scenario: 86, oral: 84 }, 'Latest evidence') };
  }
  if (profile.id === 'emp-samira') {
    const practical = key === 'routing' || key === 'troubleshooting' ? 88 : null;
    return { baseline, evidence: channels({ knowledge: 86, practical }, 'Knowledge plus selected labs') };
  }
  if (profile.id === 'emp-noah') {
    if (key === 'troubleshooting') return { baseline, evidence: channels({ knowledge: 58, practical: 55 }, 'Modules completed; assessment still short') };
    return { baseline, evidence: channels({ knowledge: 92, practical: 90, scenario: 88, oral: 86 }, 'Latest evidence') };
  }
  if (profile.id === 'emp-jordan') {
    if (key === 'routing') return { baseline, evidence: channels({ knowledge: 48, practical: 42 }, 'Repeated low attempts') };
    if (key === 'troubleshooting') return { baseline, evidence: channels({ knowledge: 44 }, 'Knowledge check') };
    return { baseline, evidence: channels({ knowledge: Math.min(70, baseline + 4) }, 'Baseline plus one check') };
  }
  const knowledge = Math.min(84, baseline + 14);
  const practical = key === 'routing' ? 72 : null;
  return { baseline, evidence: channels({ knowledge, practical }, 'In-progress evidence') };
}

function employeeFrom(profile: Profile): Employee {
  const joiningDate = profile.joining ?? addDays(DEMO_TODAY, -(profile.day - 1));
  return {
    id: profile.id,
    name: profile.name,
    email: profile.email,
    employeeCode: profile.code,
    roleId: profile.roleId,
    productId: profile.productId,
    department: 'Professional Services',
    designation: profile.roleId === 'role-ssc' ? 'Senior Solutions Consultant' : 'Solutions Consultant',
    managerId: profile.managerId,
    buddyId: profile.buddyId,
    joiningDate,
    targetDurationDays: 45,
    experienceLevel: profile.experienceLevel,
    specialization: profile.specialization,
    previousExperience: profile.previousExperience,
    learningPreferences: 'Short lessons, then a practical check.',
    phase: profile.phase,
    tracks: { technical: true, process: true, tools: true },
    selfReport: {},
    confidence: {},
    checkInFrequency: profile.checkIn,
    customExpectations: ['Can explain a branch flow without reading a script.'],
    reassessmentOpen: false,
    completedOn: profile.completedOn,
  };
}

export function buildSeed(): AppState {
  const competencies = buildCompetencies();
  const templates: ActivityTemplate[] = buildTemplates();
  const employees = PROFILES.map(employeeFrom);
  const employeeCompetencies: EmployeeCompetency[] = [];
  const activities: PlanActivity[] = [];
  const plans: LearningPlan[] = [];
  const assessments: Assessment[] = [];

  for (const profile of PROFILES) {
    const employee = employees.find((item) => item.id === profile.id)!;
    const framework = competencies.filter((item) => item.roleId === employee.roleId && item.productId === employee.productId);
    const mine: EmployeeCompetency[] = framework.map((comp) => {
      const scored = evidenceFor(profile, comp.key);
      const self = profile.self?.[comp.key];
      if (self != null) employee.selfReport[comp.id] = self;
      if (profile.id === 'emp-leo') employee.confidence[comp.id] = comp.key === 'routing' ? 4 : 3;
      return {
        employeeId: employee.id,
        competencyId: comp.id,
        targetScore: comp.targetScore,
        mandatory: comp.mandatory,
        baselineScore: scored.baseline,
        evidence: scored.evidence,
        lastAssessedAt: scored.baseline == null ? undefined : '2026-12-02',
      };
    });
    employeeCompetencies.push(...mine);

    if (profile.planStatus === 'none' || profile.pace === 'none') continue;
    const generated = generatePlan(employee, mine, competencies, templates, DEFAULT_WEIGHTS, 'baseline', `${employee.joiningDate}T09:00:00.000Z`);
    templates.push(...generated.extras.filter((extra) => !templates.some((item) => item.id === extra.id)));
    const stamped = stampPace(generated.activities, profile.pace, profile.day, DEMO_TODAY, employee.joiningDate);
    activities.push(...stamped);
    plans.push({
      ...generated.plan,
      status: profile.planStatus,
      activityIds: stamped.map((item) => item.id),
      approvedBy: profile.planStatus === 'approved' ? 'Meera Kapoor' : undefined,
      approvedAt: profile.planStatus === 'approved' ? `${employee.joiningDate}T10:00:00.000Z` : undefined,
    });

    if (profile.id !== 'emp-riley' && profile.phase !== 'baseline_pending') {
      for (const comp of mine.filter((item) => item.baselineScore != null).slice(0, 6)) {
        const def = competencies.find((item) => item.id === comp.competencyId)!;
        assessments.push({
          id: uid('asm'),
          employeeId: employee.id,
          competencyId: comp.competencyId,
          assessmentType: 'baseline',
          title: `Baseline · ${def.name}`,
          score: comp.baselineScore!,
          feedback: 'Illustrative baseline stored with the sample cohort.',
          attemptNumber: 1,
          completedAt: `${employee.joiningDate}T11:00:00.000Z`,
          passed: comp.baselineScore! >= 70,
        });
      }
    }
  }

  const jordanRouting = employeeCompetencies.find((item) => item.employeeId === 'emp-jordan' && competencies.find((comp) => comp.id === item.competencyId)?.key === 'routing');
  if (jordanRouting) {
    assessments.push(
      { id: 'asm-j1', employeeId: 'emp-jordan', competencyId: jordanRouting.competencyId, assessmentType: 'knowledge_check', title: 'Routing check · attempt 1', score: 44, feedback: 'Missed the return path.', attemptNumber: 1, completedAt: '2026-11-28T09:00:00.000Z', passed: false },
      { id: 'asm-j2', employeeId: 'emp-jordan', competencyId: jordanRouting.competencyId, assessmentType: 'knowledge_check', title: 'Routing check · attempt 2', score: 48, feedback: 'Still no validation step.', attemptNumber: 2, completedAt: '2026-12-02T09:00:00.000Z', passed: false },
    );
  }

  return {
    version: 1,
    demoToday: DEMO_TODAY,
    activeEmployeeId: 'emp-priya',
    defaultDuration: 45,
    managerActor: 'Meera Kapoor',
    people: PEOPLE,
    roles: ROLES,
    products: PRODUCTS,
    competencies,
    employees,
    employeeCompetencies,
    templates,
    activities,
    plans,
    assessments,
    sessions: [],
    interventionDecisions: [],
    readiness: [
      {
        employeeId: 'emp-avery',
        recommendation: 'ready',
        reasons: ['Mandatory competencies were at target with more than one kind of evidence.'],
        managerDecision: 'ready',
        approvedBy: 'Meera Kapoor',
        approvedAt: '2026-10-12T15:00:00.000Z',
        note: 'Approved for supervised customer work. Sample decision only.',
      },
    ],
    audit: [
      { id: 'aud-seed', actor: 'Meera Kapoor', action: 'Loaded sample cohort', entityType: 'demo', entityId: 'seed', timestamp: '2026-12-11T08:00:00.000Z', details: 'Illustrative employees. Not real staff.' },
    ],
    notifications: [
      { id: 'ntf-leo', persona: 'manager', employeeId: 'emp-leo', title: 'Learning plan waiting', body: 'Leo Park’s baseline is in. The draft plan needs your approval.', at: '2026-12-10T09:00:00.000Z', read: false, href: '/manager/plans/emp-leo' },
      { id: 'ntf-voice', persona: 'employee', employeeId: 'emp-priya', title: 'Voice practice is available', body: 'Try a mock voice session with the technical tutor. No microphone is required.', at: '2026-12-11T08:30:00.000Z', read: false, href: '/employee/voice/technical-tutor' },
    ],
    feedback: [
      { id: 'fb-maya', employeeId: 'emp-maya', author: 'Samir Joshi', role: 'buddy', text: 'Maya can explain the branch path. Policy examples are still a little generic.', at: '2026-12-09T10:00:00.000Z' },
      { id: 'fb-jordan', employeeId: 'emp-jordan', author: 'Meera Kapoor', role: 'manager', text: 'Please restart routing with the tutor before another lab attempt.', at: '2026-12-03T10:00:00.000Z' },
    ],
    supportRequests: [
      { id: 'sup-jordan', employeeId: 'emp-jordan', message: 'I keep missing the return-path question and I have not studied since last week.', at: '2026-12-04T12:00:00.000Z', status: 'open' },
    ],
    tasks: [],
    weights: DEFAULT_WEIGHTS,
    toasts: [],
  };
}

export const BASELINE_QUESTIONS = QUESTIONS;
export { scoreAnswer };
