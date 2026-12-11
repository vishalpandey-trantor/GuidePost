import { syntheticTemplate } from '../data/content';
import { QUESTIONS, scoreAnswer } from '../data/questions';
import { buildSeed } from '../data/seed';
import type {
  AgentType,
  AppState,
  CreateEmployeeInput,
  EvidenceType,
  Priority,
  ReadinessOutcome,
  ScoringWeights,
} from '../models/types';
import { nowIso, uid } from '../utils/format';
import { generatePlan, mergeActivities } from './planning';
import { blendKnowledge, emptyEvidence } from './scoring';

export interface VoiceResult {
  employeeId: string;
  agentType: Exclude<AgentType, 'virtual-learning-manager'>;
  scenarioId?: string;
  objective: string;
  messages: { role: 'agent' | 'employee'; text: string; at: string }[];
  score: number;
  passed: boolean;
  summary: string;
  competencyKeys: string[];
  channel: EvidenceType | null;
}

export type Action =
  | { type: 'reset' }
  | { type: 'dismiss-toast'; id: string }
  | { type: 'read-notifications'; persona: 'manager' | 'employee'; employeeId?: string }
  | { type: 'set-active'; id: string }
  | { type: 'create-employee'; input: CreateEmployeeInput }
  | { type: 'submit-baseline'; employeeId: string; answers: Record<string, { choice?: number; text?: string }>; selfReport: Record<string, number>; confidence: Record<string, number> }
  | { type: 'approve-plan'; employeeId: string }
  | { type: 'return-plan'; employeeId: string; note: string }
  | { type: 'set-priority'; activityId: string; priority: Priority }
  | { type: 'regenerate'; employeeId: string }
  | { type: 'start-activity'; activityId: string }
  | { type: 'submit-check'; activityId: string; score: number; detail: string }
  | { type: 'acknowledge'; activityId: string }
  | { type: 'record-voice'; result: VoiceResult }
  | { type: 'assistant-send'; employeeId: string; text: string; reply: string; requestSupport: boolean }
  | { type: 'intervention'; key: string; employeeId: string; status: 'accepted' | 'modified' | 'dismissed'; note?: string; recommendation?: string; templateId?: string }
  | { type: 'feedback'; employeeId: string; text: string }
  | { type: 'decision'; employeeId: string; decision: ReadinessOutcome; recommendation: ReadinessOutcome; note: string; reasons: string[] }
  | { type: 'weights'; weights: ScoringWeights }
  | { type: 'support'; employeeId: string; message: string }
  | { type: 'validate'; employeeId: string; competencyId: string; score: number };

function toast(state: AppState, text: string): AppState {
  return { ...state, toasts: [...state.toasts, { id: uid('tst'), text }].slice(-4) };
}

function audit(state: AppState, action: string, entityType: string, entityId: string, details: string, employeeId?: string, actor?: string): AppState['audit'] {
  return [{ id: uid('aud'), actor: actor ?? state.managerActor, action, entityType, entityId, employeeId, timestamp: nowIso(), details }, ...state.audit].slice(0, 200);
}

function notify(state: AppState, item: Omit<AppState['notifications'][number], 'id' | 'at' | 'read'>): AppState['notifications'] {
  return [{ id: uid('ntf'), at: nowIso(), read: false, ...item }, ...state.notifications].slice(0, 40);
}

export function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'reset':
      return buildSeed();
    case 'dismiss-toast':
      return { ...state, toasts: state.toasts.filter((item) => item.id !== action.id) };
    case 'read-notifications':
      return {
        ...state,
        notifications: state.notifications.map((item) => {
          const visible = item.persona === 'both' || item.persona === action.persona;
          const mine = action.persona === 'manager' || !item.employeeId || item.employeeId === action.employeeId;
          return visible && mine ? { ...item, read: true } : item;
        }),
      };
    case 'set-active':
      return state.employees.some((employee) => employee.id === action.id) ? { ...state, activeEmployeeId: action.id } : state;
    case 'create-employee':
      return createEmployee(state, action.input);
    case 'submit-baseline':
      return submitBaseline(state, action);
    case 'approve-plan':
      return approvePlan(state, action.employeeId);
    case 'return-plan':
      return returnPlan(state, action.employeeId, action.note);
    case 'set-priority':
      return { ...state, activities: state.activities.map((item) => item.id === action.activityId ? { ...item, priority: action.priority } : item) };
    case 'regenerate':
      return regenerate(state, action.employeeId);
    case 'start-activity':
      return startActivity(state, action.activityId);
    case 'submit-check':
      return submitCheck(state, action.activityId, action.score, action.detail);
    case 'acknowledge':
      return acknowledge(state, action.activityId);
    case 'record-voice':
      return recordVoice(state, action.result);
    case 'assistant-send':
      return assistantSend(state, action);
    case 'intervention':
      return intervention(state, action);
    case 'feedback':
      return feedback(state, action.employeeId, action.text);
    case 'decision':
      return decision(state, action);
    case 'weights': {
      const sum = Object.values(action.weights).reduce((total, value) => total + value, 0);
      if (sum !== 100) return toast(state, 'Scoring weights must add up to 100.');
      return toast({ ...state, weights: action.weights, audit: audit(state, 'Updated scoring weights', 'configuration', 'weights', `Weights now total ${sum}.`) }, 'Scoring weights saved. Dashboards use them immediately.');
    }
    case 'support':
      return toast({
        ...state,
        supportRequests: [{ id: uid('sup'), employeeId: action.employeeId, message: action.message, at: nowIso(), status: 'open' }, ...state.supportRequests],
        notifications: notify(state, { persona: 'manager', employeeId: action.employeeId, title: 'Support requested', body: action.message, href: `/manager/learners/${action.employeeId}` }),
        audit: audit(state, 'Support requested', 'support', action.employeeId, action.message, action.employeeId, nameOf(state, action.employeeId)),
      }, 'Support request sent to the manager and buddy.');
    case 'validate':
      return validate(state, action.employeeId, action.competencyId, action.score);
    default:
      return state;
  }
}

function nameOf(state: AppState, employeeId: string) {
  return state.employees.find((employee) => employee.id === employeeId)?.name ?? 'Employee';
}

function planApproved(state: AppState, employeeId: string) {
  return state.plans.find((plan) => plan.employeeId === employeeId)?.status === 'approved';
}

function createEmployee(state: AppState, input: CreateEmployeeInput): AppState {
  if (state.employees.some((employee) => employee.employeeCode.toLowerCase() === input.employeeCode.toLowerCase())) {
    return toast(state, 'That employee ID is already in the sample cohort.');
  }
  const id = uid('emp');
  const framework = state.competencies.filter((item) => item.roleId === input.roleId && item.productId === input.productId);
  if (!framework.length) return toast(state, 'No competency framework exists for that role and product.');
  const employee = {
    id,
    name: input.name.trim(),
    email: input.email.trim(),
    employeeCode: input.employeeCode.trim(),
    roleId: input.roleId,
    productId: input.productId,
    department: input.department.trim(),
    designation: input.designation.trim(),
    managerId: input.managerId,
    buddyId: input.buddyId,
    joiningDate: input.joiningDate,
    targetDurationDays: input.targetDurationDays,
    experienceLevel: input.experienceLevel,
    specialization: input.specialization,
    previousExperience: input.previousExperience,
    learningPreferences: input.learningPreferences,
    phase: 'baseline_pending' as const,
    tracks: input.tracks,
    selfReport: {},
    confidence: {},
    checkInFrequency: input.checkInFrequency,
    customExpectations: input.customExpectations.filter(Boolean),
    reassessmentOpen: false,
  };
  const employeeCompetencies = framework.map((comp) => {
    const override = input.competencyOverrides.find((item) => item.competencyId === comp.id);
    return {
      employeeId: id,
      competencyId: comp.id,
      targetScore: override?.targetScore ?? comp.targetScore,
      mandatory: override?.mandatory ?? comp.mandatory,
      baselineScore: null,
      evidence: emptyEvidence(),
    };
  });
  return toast({
    ...state,
    activeEmployeeId: id,
    employees: [employee, ...state.employees],
    employeeCompetencies: [...employeeCompetencies, ...state.employeeCompetencies],
    notifications: notify(state, { persona: 'both', employeeId: id, title: `${employee.name} joined`, body: 'Baseline assessment is ready in the employee experience.', href: '/employee/profile' }),
    audit: audit(state, 'Started onboarding', 'employee', id, `${employee.name} · ${employee.employeeCode}`, id),
  }, `${employee.name} is on the cohort and can open the employee experience.`);
}

function submitBaseline(state: AppState, action: Extract<Action, { type: 'submit-baseline' }>): AppState {
  const employee = state.employees.find((item) => item.id === action.employeeId);
  if (!employee) return state;
  if (employee.phase !== 'baseline_pending' && !employee.reassessmentOpen) return toast(state, 'The baseline is already on record.');
  const missing = QUESTIONS.some((question) => {
    const answer = action.answers[question.id];
    if (!answer) return true;
    if (question.kind === 'written') return (answer.text || '').trim().length < 20;
    return answer.choice == null;
  });
  if (missing) return toast(state, 'Answer every question before submitting. Written answers need at least a short paragraph.');

  const assessments = [...state.assessments];
  const totals = new Map<string, number[]>();
  for (const question of QUESTIONS) {
    const result = scoreAnswer(question, action.answers[question.id] || {});
    const comp = state.competencies.find((item) => item.roleId === employee.roleId && item.productId === employee.productId && item.key === question.key);
    if (!comp) continue;
    totals.set(comp.id, [...(totals.get(comp.id) ?? []), result.score]);
    const attempt = state.assessments.filter((item) => item.employeeId === employee.id && item.competencyId === comp.id).length + 1;
    assessments.push({
      id: uid('asm'),
      employeeId: employee.id,
      competencyId: comp.id,
      assessmentType: 'baseline',
      title: `Baseline · ${comp.name}`,
      score: result.score,
      feedback: result.feedback,
      detail: question.kind === 'written' ? action.answers[question.id]?.text : question.options?.[action.answers[question.id]?.choice ?? 0],
      attemptNumber: attempt,
      completedAt: nowIso(),
      passed: result.score >= 70,
    });
  }

  const employeeCompetencies = state.employeeCompetencies.map((item) => {
    if (item.employeeId !== employee.id || !totals.has(item.competencyId)) return item;
    const scores = totals.get(item.competencyId)!;
    const score = Math.round(scores.reduce((sum, value) => sum + value, 0) / scores.length);
    return {
      ...item,
      baselineScore: item.baselineScore ?? score,
      lastAssessedAt: nowIso(),
      evidence: { ...item.evidence, knowledge: { score, assessedAt: nowIso(), source: 'Guidepost baseline assessment' } },
    };
  });
  const nextEmployee = { ...employee, selfReport: action.selfReport, confidence: action.confidence, reassessmentOpen: false, phase: employee.phase === 'baseline_pending' ? 'plan_pending' as const : employee.phase };
  let next: AppState = {
    ...state,
    employees: state.employees.map((item) => item.id === employee.id ? nextEmployee : item),
    employeeCompetencies,
    assessments,
  };
  if (!state.plans.some((plan) => plan.employeeId === employee.id)) {
    const mine = employeeCompetencies.filter((item) => item.employeeId === employee.id);
    const generated = generatePlan(nextEmployee, mine, state.competencies, state.templates, state.weights, 'current', nowIso());
    next = {
      ...next,
      templates: mergeTemplates(state.templates, generated.extras),
      activities: [...state.activities, ...generated.activities],
      plans: [...state.plans, generated.plan],
    };
  }
  return toast({
    ...next,
    notifications: notify(next, { persona: 'manager', employeeId: employee.id, title: 'Baseline submitted', body: `${employee.name} finished the baseline. The learning plan is a draft.`, href: `/manager/plans/${employee.id}` }),
    audit: audit(next, 'Submitted baseline', 'assessment', employee.id, 'Knowledge scores recorded. Self-report stored separately.', employee.id, employee.name),
  }, 'Baseline saved. A draft learning plan is waiting for the manager.');
}

function approvePlan(state: AppState, employeeId: string): AppState {
  const plan = state.plans.find((item) => item.employeeId === employeeId);
  if (!plan) return toast(state, 'There is no plan to approve yet.');
  return toast({
    ...state,
    plans: state.plans.map((item) => item.employeeId === employeeId ? { ...item, status: 'approved', approvedBy: state.managerActor, approvedAt: nowIso(), returnNote: undefined } : item),
    employees: state.employees.map((item) => item.id === employeeId && item.phase === 'plan_pending' ? { ...item, phase: 'active' } : item),
    notifications: notify(state, { persona: 'employee', employeeId, title: 'Learning plan approved', body: 'You can start the assigned activities, including mock voice practice.', href: '/employee/plan' }),
    audit: audit(state, 'Approved learning plan', 'plan', plan.id, 'The plan is no longer a draft.', employeeId),
  }, 'Learning plan approved.');
}

function returnPlan(state: AppState, employeeId: string, note: string): AppState {
  if (!note.trim()) return toast(state, 'Add a note before returning the plan.');
  return toast({
    ...state,
    plans: state.plans.map((item) => item.employeeId === employeeId ? { ...item, status: 'returned', returnNote: note.trim() } : item),
    audit: audit(state, 'Returned learning plan', 'plan', employeeId, note.trim(), employeeId),
  }, 'Plan returned for revision.');
}

function regenerate(state: AppState, employeeId: string): AppState {
  const employee = state.employees.find((item) => item.id === employeeId);
  if (!employee) return state;
  const mine = state.employeeCompetencies.filter((item) => item.employeeId === employeeId);
  const generated = generatePlan(employee, mine, state.competencies, state.templates, state.weights, 'current', nowIso());
  const existing = state.activities.filter((item) => item.employeeId === employeeId);
  const merged = mergeActivities(existing, generated.activities);
  const others = state.activities.filter((item) => item.employeeId !== employeeId);
  return toast({
    ...state,
    templates: mergeTemplates(state.templates, generated.extras),
    activities: [...others, ...merged],
    plans: state.plans.some((plan) => plan.employeeId === employeeId)
      ? state.plans.map((plan) => plan.employeeId === employeeId ? { ...plan, status: plan.status === 'approved' ? 'approved' : 'pending_approval', activityIds: merged.map((item) => item.id), createdAt: nowIso() } : plan)
      : [...state.plans, { ...generated.plan, activityIds: merged.map((item) => item.id) }],
    audit: audit(state, 'Regenerated learning plan', 'plan', employeeId, 'Draft activities were rebuilt from current evidence. Completed work was kept.', employeeId),
  }, 'Plan regenerated from the latest evidence.');
}

function startActivity(state: AppState, activityId: string): AppState {
  const activity = state.activities.find((item) => item.id === activityId);
  if (!activity) return state;
  if (!planApproved(state, activity.employeeId)) return toast(state, 'The manager still needs to approve this learning plan.');
  return {
    ...state,
    activities: state.activities.map((item) => item.id === activityId && item.status === 'ready' ? { ...item, status: 'in_progress', startedAt: state.demoToday } : item),
  };
}

function submitCheck(state: AppState, activityId: string, score: number, detail: string): AppState {
  const activity = state.activities.find((item) => item.id === activityId);
  const template = activity && state.templates.find((item) => item.id === activity.templateId);
  if (!activity || !template) return state;
  if (!planApproved(state, activity.employeeId)) return toast(state, 'The manager still needs to approve this learning plan.');
  const passed = score >= 70;
  const at = nowIso();
  const isLab = template.contentType === 'lab';
  const employeeCompetencies = state.employeeCompetencies.map((item) => {
    if (item.employeeId !== activity.employeeId) return item;
    const comp = state.competencies.find((entry) => entry.id === item.competencyId);
    if (!comp || !template.keys.includes(comp.key)) return item;
    if (isLab) {
      return { ...item, lastAssessedAt: at, evidence: { ...item.evidence, practical: { score, assessedAt: at, source: template.title } } };
    }
    const next = blendKnowledge(item.evidence.knowledge.score, score, 12);
    return { ...item, lastAssessedAt: at, evidence: { ...item.evidence, knowledge: { score: next, assessedAt: at, source: template.title } } };
  });
  const compId = employeeCompetencies.find((item) => item.employeeId === activity.employeeId && template.keys.includes(state.competencies.find((comp) => comp.id === item.competencyId)?.key ?? ''))?.competencyId;
  const assessments = compId ? [{
    id: uid('asm'),
    employeeId: activity.employeeId,
    competencyId: compId,
    assessmentType: isLab ? 'practical' as const : 'knowledge_check' as const,
    title: template.title,
    score,
    feedback: detail,
    attemptNumber: state.assessments.filter((item) => item.employeeId === activity.employeeId && item.title === template.title).length + 1,
    completedAt: at,
    passed,
  }, ...state.assessments] : state.assessments;
  return toast({
    ...state,
    employeeCompetencies,
    assessments,
    activities: state.activities.map((item) => item.id === activityId ? { ...item, status: passed || isLab ? 'completed' : 'in_progress', checkScore: score, completedAt: passed || isLab ? state.demoToday : item.completedAt, startedAt: item.startedAt ?? state.demoToday } : item),
    audit: audit(state, isLab ? 'Recorded practical lab' : 'Recorded knowledge check', 'activity', activityId, `${template.title}: ${score}%. ${passed ? 'Passed.' : 'Below 70%.'} ${isLab ? 'Practical evidence replaced with this attempt.' : 'Knowledge evidence moved by at most 12 points.'}`, activity.employeeId, nameOf(state, activity.employeeId)),
  }, passed || isLab ? `${template.title} recorded at ${score}%.` : `Score ${score}% is below 70%. The activity stays open and the attempt is on record.`);
}

function acknowledge(state: AppState, activityId: string): AppState {
  const activity = state.activities.find((item) => item.id === activityId);
  if (!activity) return state;
  if (!planApproved(state, activity.employeeId)) return toast(state, 'The manager still needs to approve this learning plan.');
  return toast({
    ...state,
    activities: state.activities.map((item) => item.id === activityId ? { ...item, status: 'completed', completedAt: state.demoToday, startedAt: item.startedAt ?? state.demoToday } : item),
    audit: audit(state, 'Recorded participation', 'activity', activityId, 'The module was acknowledged. Competency scores were not changed.', activity.employeeId, nameOf(state, activity.employeeId)),
  }, 'Participation recorded. The competency score is unchanged.');
}

function recordVoice(state: AppState, result: VoiceResult): AppState {
  const at = nowIso();
  const session = {
    id: uid('ses'),
    employeeId: result.employeeId,
    agentType: result.agentType,
    scenarioId: result.scenarioId,
    objective: result.objective,
    messages: result.messages,
    status: 'completed' as const,
    outcome: result.summary,
    score: result.score,
    competencyKeys: result.competencyKeys,
    createdAt: result.messages[0]?.at ?? at,
    completedAt: at,
  };
  let employeeCompetencies = state.employeeCompetencies;
  if (result.channel) {
    employeeCompetencies = state.employeeCompetencies.map((item) => {
      if (item.employeeId !== result.employeeId) return item;
      const comp = state.competencies.find((entry) => entry.id === item.competencyId);
      if (!comp || !result.competencyKeys.includes(comp.key)) return item;
      const score = result.channel === 'knowledge' ? blendKnowledge(item.evidence.knowledge.score, result.score, 8) : result.score;
      return {
        ...item,
        lastAssessedAt: at,
        evidence: { ...item.evidence, [result.channel!]: { score, assessedAt: at, source: `Mock voice · ${result.agentType}` } },
      };
    });
  }
  const compId = employeeCompetencies.find((item) => item.employeeId === result.employeeId && result.competencyKeys.includes(state.competencies.find((comp) => comp.id === item.competencyId)?.key ?? ''))?.competencyId;
  const assessments = result.channel && compId ? [{
    id: uid('asm'),
    employeeId: result.employeeId,
    competencyId: compId,
    assessmentType: result.channel,
    title: `Mock voice · ${result.agentType}`,
    score: result.score,
    feedback: result.summary,
    attemptNumber: state.assessments.filter((item) => item.employeeId === result.employeeId && item.assessmentType === result.channel).length + 1,
    completedAt: at,
    passed: result.passed,
  }, ...state.assessments] : state.assessments;
  const activities = state.activities.map((item) => {
    if (item.employeeId !== result.employeeId || !result.passed) return item;
    const template = state.templates.find((entry) => entry.id === item.templateId);
    if (!template || template.launch !== 'session' || template.agent !== result.agentType || item.status === 'completed') return item;
    if (result.scenarioId && template.scenarioId && template.scenarioId !== result.scenarioId) return item;
    return { ...item, status: 'completed' as const, completedAt: state.demoToday, checkScore: result.score, startedAt: item.startedAt ?? state.demoToday };
  });
  const label = result.channel ? `${result.score}% recorded as ${result.channel} evidence.` : 'Mentor note saved. No technical score was changed.';
  return toast({
    ...state,
    sessions: [session, ...state.sessions],
    employeeCompetencies,
    assessments,
    activities,
    notifications: notify(state, { persona: 'manager', employeeId: result.employeeId, title: 'Voice session finished', body: `${nameOf(state, result.employeeId)} · ${result.agentType}. ${label}`, href: `/manager/learners/${result.employeeId}` }),
    audit: audit(state, 'Completed mock voice session', 'session', session.id, `${result.summary} ${label}`, result.employeeId, nameOf(state, result.employeeId)),
  }, `Voice session saved. ${label}`);
}

function assistantSend(state: AppState, action: Extract<Action, { type: 'assistant-send' }>): AppState {
  const at = nowIso();
  const existing = state.sessions.find((session) => session.employeeId === action.employeeId && session.agentType === 'virtual-learning-manager' && session.status === 'active');
  const messages = [...(existing?.messages ?? []), { role: 'employee' as const, text: action.text, at }, { role: 'agent' as const, text: action.reply, at }];
  const sessions = existing
    ? state.sessions.map((session) => session.id === existing.id ? { ...session, messages } : session)
    : [{ id: uid('ses'), employeeId: action.employeeId, agentType: 'virtual-learning-manager' as const, objective: 'Coordinate the journey', messages, status: 'active' as const, competencyKeys: [], createdAt: at }, ...state.sessions];
  let next: AppState = { ...state, sessions };
  if (action.requestSupport) {
    next = {
      ...next,
      supportRequests: [{ id: uid('sup'), employeeId: action.employeeId, message: action.text, at, status: 'open' }, ...state.supportRequests],
      notifications: notify(state, { persona: 'manager', employeeId: action.employeeId, title: 'Support requested in chat', body: action.text, href: `/manager/learners/${action.employeeId}` }),
    };
  }
  return next;
}

function intervention(state: AppState, action: Extract<Action, { type: 'intervention' }>): AppState {
  if (action.status === 'dismissed' && !action.note?.trim()) return toast(state, 'Give a reason before dismissing the recommendation.');
  const decision = { key: action.key, employeeId: action.employeeId, status: action.status, modifiedText: action.recommendation, resolutionNote: action.note, updatedAt: nowIso() };
  const tasks = action.status === 'dismissed' ? state.tasks : [{ id: uid('task'), employeeId: action.employeeId, title: action.recommendation || 'Follow the intervention', due: state.demoToday, status: 'open' as const, source: 'Intervention centre' }, ...state.tasks];
  return toast({
    ...state,
    interventionDecisions: [decision, ...state.interventionDecisions.filter((item) => item.key !== action.key)],
    tasks,
    notifications: notify(state, { persona: 'employee', employeeId: action.employeeId, title: 'Manager updated an intervention', body: action.recommendation || action.note || 'See your journey.', href: '/employee/journey' }),
    audit: audit(state, `${action.status === 'dismissed' ? 'Dismissed' : 'Accepted'} intervention`, 'intervention', action.key, action.note || action.recommendation || action.status, action.employeeId),
  }, action.status === 'dismissed' ? 'Recommendation dismissed.' : 'Recommendation accepted and assigned.');
}

function feedback(state: AppState, employeeId: string, text: string): AppState {
  if (!text.trim()) return toast(state, 'Write the feedback before saving.');
  return toast({
    ...state,
    feedback: [{ id: uid('fb'), employeeId, author: state.managerActor, role: 'manager', text: text.trim(), at: nowIso() }, ...state.feedback],
    notifications: notify(state, { persona: 'employee', employeeId, title: 'New manager feedback', body: text.trim(), href: '/employee/progress' }),
    audit: audit(state, 'Added feedback', 'feedback', employeeId, text.trim(), employeeId),
  }, 'Feedback saved.');
}

function decision(state: AppState, action: Extract<Action, { type: 'decision' }>): AppState {
  if (!action.note.trim()) return toast(state, 'Add a note so the decision can be explained.');
  const closing = action.decision === 'ready' || action.decision === 'ready_with_conditions';
  const record = {
    employeeId: action.employeeId,
    recommendation: action.recommendation,
    reasons: action.reasons,
    managerDecision: action.decision,
    conditions: action.decision === 'ready_with_conditions' ? action.note.trim() : undefined,
    approvedBy: state.managerActor,
    approvedAt: nowIso(),
    note: action.note.trim(),
  };
  return toast({
    ...state,
    readiness: [record, ...state.readiness.filter((item) => item.employeeId !== action.employeeId)],
    employees: state.employees.map((employee) => employee.id === action.employeeId ? { ...employee, phase: closing ? 'closed' : employee.phase, completedOn: closing ? state.demoToday : employee.completedOn } : employee),
    notifications: notify(state, { persona: 'employee', employeeId: action.employeeId, title: 'Final decision recorded', body: action.note.trim(), href: '/employee/progress' }),
    audit: audit(state, 'Recorded readiness decision', 'readiness', action.employeeId, `${action.decision}. ${action.note.trim()}`, action.employeeId),
  }, 'Decision recorded. The employee can see it on My Progress.');
}

function validate(state: AppState, employeeId: string, competencyId: string, score: number): AppState {
  const bounded = Math.max(0, Math.min(100, Math.round(score)));
  return toast({
    ...state,
    employeeCompetencies: state.employeeCompetencies.map((item) => item.employeeId === employeeId && item.competencyId === competencyId ? { ...item, lastAssessedAt: nowIso(), evidence: { ...item.evidence, manager: { score: bounded, assessedAt: nowIso(), source: state.managerActor } } } : item),
    assessments: [{ id: uid('asm'), employeeId, competencyId, assessmentType: 'manager', title: 'Manager validation', score: bounded, feedback: 'Recorded by the manager. This is one evidence channel, weighted separately.', attemptNumber: 1, completedAt: nowIso(), passed: bounded >= 70 }, ...state.assessments],
    audit: audit(state, 'Recorded manager validation', 'competency', competencyId, `Score ${bounded}%.`, employeeId),
  }, 'Manager validation added to that competency.');
}

function mergeTemplates(existing: AppState['templates'], extras: ReturnType<typeof syntheticTemplate>[]) {
  const ids = new Set(existing.map((item) => item.id));
  return [...existing, ...extras.filter((item) => !ids.has(item.id))];
}
