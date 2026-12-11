export type Persona = 'manager' | 'employee';
export type Track = 'technical' | 'process' | 'tools';
export type EvidenceType = 'knowledge' | 'practical' | 'scenario' | 'oral' | 'manager';
export type PlanStatus = 'pending_approval' | 'approved' | 'returned';
export type ActivityStatus = 'ready' | 'in_progress' | 'completed';
export type Priority = 'high' | 'medium' | 'low';
export type Phase = 'baseline_pending' | 'plan_pending' | 'active' | 'closed';
export type ContentType = 'video' | 'article' | 'pdf' | 'lesson' | 'knowledge_check' | 'lab' | 'scenario';
export type Difficulty = 'foundation' | 'intermediate' | 'advanced';
export type ActivityPhase = 'foundation' | 'guided' | 'practical' | 'validation';
export type AgentType =
  | 'virtual-learning-manager'
  | 'technical-tutor'
  | 'simulated-customer'
  | 'oral-examiner'
  | 'learning-mentor';
export type ReadinessOutcome = 'ready' | 'ready_with_conditions' | 'further_development' | 'not_yet_ready';
export type InterventionStatus = 'open' | 'accepted' | 'modified' | 'dismissed';
export type CheckIn = 'weekly' | 'biweekly';

export interface Person {
  id: string;
  name: string;
  title: string;
  kind: 'manager' | 'buddy';
}

export interface Role {
  id: string;
  name: string;
  description: string;
}

export interface Product {
  id: string;
  name: string;
  description: string;
}

export interface Competency {
  id: string;
  key: string;
  name: string;
  description: string;
  roleId: string;
  productId: string;
  track: Track;
  targetScore: number;
  mandatory: boolean;
  assessmentMethods: EvidenceType[];
}

export interface EvidenceCell {
  score: number | null;
  assessedAt?: string;
  source?: string;
}

export interface EmployeeCompetency {
  employeeId: string;
  competencyId: string;
  targetScore: number;
  mandatory: boolean;
  baselineScore: number | null;
  evidence: Record<EvidenceType, EvidenceCell>;
  lastAssessedAt?: string;
}

export interface CheckQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface Checkpoint {
  prompt: string;
  options: string[];
  correctIndex: number;
  why: string;
}

export interface ActivityTemplate {
  id: string;
  title: string;
  description: string;
  track: Track;
  keys: string[];
  contentType: ContentType;
  difficulty: Difficulty;
  estimatedMinutes: number;
  completionCriteria: string;
  agent: AgentType | 'none';
  phase: ActivityPhase;
  sample: boolean;
  productIds: string[] | null;
  objectives: string[];
  body: string[];
  takeaways: string[];
  check?: CheckQuestion;
  checkpoints?: Checkpoint[];
  launch: 'content' | 'session';
  scenarioId?: string;
}

export interface Employee {
  id: string;
  name: string;
  email: string;
  employeeCode: string;
  roleId: string;
  productId: string;
  department: string;
  designation: string;
  managerId: string;
  buddyId: string;
  joiningDate: string;
  targetDurationDays: number;
  experienceLevel: string;
  specialization: string;
  previousExperience: string;
  learningPreferences: string;
  phase: Phase;
  tracks: Record<Track, boolean>;
  selfReport: Record<string, number>;
  confidence: Record<string, number>;
  checkInFrequency: CheckIn;
  customExpectations: string[];
  reassessmentOpen: boolean;
  completedOn?: string;
}

export interface PlanActivity {
  id: string;
  templateId: string;
  employeeId: string;
  priority: Priority;
  status: ActivityStatus;
  dueDay: number;
  startedAt?: string;
  completedAt?: string;
  checkScore?: number;
}

export interface LearningPlan {
  id: string;
  employeeId: string;
  status: PlanStatus;
  createdAt: string;
  approvedBy?: string;
  approvedAt?: string;
  returnNote?: string;
  supportNote?: string;
  activityIds: string[];
}

export interface Assessment {
  id: string;
  employeeId: string;
  competencyId: string;
  assessmentType: EvidenceType | 'baseline' | 'knowledge_check';
  title: string;
  score: number;
  feedback: string;
  detail?: string;
  attemptNumber: number;
  completedAt: string;
  passed: boolean;
}

export interface ChatMessage {
  role: 'agent' | 'employee';
  text: string;
  at: string;
}

export interface AgentSession {
  id: string;
  employeeId: string;
  agentType: AgentType;
  scenarioId?: string;
  objective: string;
  messages: ChatMessage[];
  status: 'active' | 'completed';
  outcome?: string;
  score?: number;
  competencyKeys: string[];
  createdAt: string;
  completedAt?: string;
}

export interface InterventionDecision {
  key: string;
  employeeId: string;
  status: InterventionStatus;
  modifiedText?: string;
  resolutionNote?: string;
  updatedAt: string;
}

export interface ReadinessRecord {
  employeeId: string;
  recommendation: ReadinessOutcome;
  reasons: string[];
  managerDecision?: ReadinessOutcome;
  conditions?: string;
  approvedBy?: string;
  approvedAt?: string;
  note?: string;
}

export interface AuditEntry {
  id: string;
  actor: string;
  action: string;
  entityType: string;
  entityId: string;
  employeeId?: string;
  timestamp: string;
  details: string;
}

export interface Notification {
  id: string;
  persona: Persona | 'both';
  employeeId?: string;
  title: string;
  body: string;
  at: string;
  read: boolean;
  href: string;
}

export interface FeedbackNote {
  id: string;
  employeeId: string;
  author: string;
  role: 'manager' | 'buddy';
  text: string;
  at: string;
}

export interface SupportRequest {
  id: string;
  employeeId: string;
  message: string;
  at: string;
  status: 'open' | 'scheduled';
}

export interface AssignedTask {
  id: string;
  employeeId: string;
  title: string;
  due: string;
  status: 'open' | 'done';
  source: string;
}

export interface ScoringWeights {
  knowledge: number;
  practical: number;
  scenario: number;
  oral: number;
  manager: number;
}

export interface Toast {
  id: string;
  text: string;
}

export interface AppState {
  version: 1;
  demoToday: string;
  activeEmployeeId: string;
  defaultDuration: number;
  managerActor: string;
  people: Person[];
  roles: Role[];
  products: Product[];
  competencies: Competency[];
  employees: Employee[];
  employeeCompetencies: EmployeeCompetency[];
  templates: ActivityTemplate[];
  activities: PlanActivity[];
  plans: LearningPlan[];
  assessments: Assessment[];
  sessions: AgentSession[];
  interventionDecisions: InterventionDecision[];
  readiness: ReadinessRecord[];
  audit: AuditEntry[];
  notifications: Notification[];
  feedback: FeedbackNote[];
  supportRequests: SupportRequest[];
  tasks: AssignedTask[];
  weights: ScoringWeights;
  toasts: Toast[];
}

export interface CreateEmployeeInput {
  name: string;
  email: string;
  employeeCode: string;
  joiningDate: string;
  department: string;
  designation: string;
  managerId: string;
  buddyId: string;
  roleId: string;
  productId: string;
  experienceLevel: string;
  specialization: string;
  previousExperience: string;
  learningPreferences: string;
  targetDurationDays: number;
  tracks: Record<Track, boolean>;
  checkInFrequency: CheckIn;
  customExpectations: string[];
  competencyOverrides: { competencyId: string; targetScore: number; mandatory: boolean }[];
}

export interface AgentContext {
  employeeName: string;
  buddyName: string;
  managerName: string;
  roleName: string;
  productName: string;
  day: number;
  duration: number;
  focusKey: string;
  focusName: string;
  focusCurrent: number | null;
  focusTarget: number;
  nextTitle: string | null;
  nextReason: string | null;
  readinessLabel: string;
  readinessReasons: string[];
  planStatus: string;
  phase: Phase;
  scenarioId?: string;
  topics: { name: string; current: number | null; target: number; gap: number | null }[];
}

export const EVIDENCE_TYPES: EvidenceType[] = ['knowledge', 'practical', 'scenario', 'oral', 'manager'];

export const TRACK_META: { id: Track; name: string; blurb: string }[] = [
  {
    id: 'technical',
    name: 'Technical',
    blurb: 'Role-specific product knowledge and the practical work a new hire must be able to explain and do.',
  },
  {
    id: 'process',
    name: 'Process',
    blurb: 'Sample internal ways of working. These are illustrative, not official company procedures.',
  },
  {
    id: 'tools',
    name: 'Tools',
    blurb: 'Sample coverage of the systems used to record time, track work and report status.',
  },
];
