import type {
  ActivityTemplate,
  AgentContext,
  AppState,
  Competency,
  Employee,
  EvidenceType,
  PlanActivity,
  Priority,
  ReadinessOutcome,
} from '../models/types';
import { addDays, dayNumber, outcomeLabel } from '../utils/format';
import { phaseDefs, type PhaseDef } from './planning';
import { channelLabel, scoreCompetency } from './scoring';

export interface CompetencyView {
  competencyId: string;
  key: string;
  name: string;
  description: string;
  track: Competency['track'];
  target: number;
  mandatory: boolean;
  baseline: number | null;
  current: number | null;
  gap: number | null;
  coverage: number;
  present: EvidenceType[];
  missing: EvidenceType[];
  selfReport: number | null;
  confidence: number | null;
  lastAssessedAt?: string;
  evidence: Employee['id'] extends never ? never : import('../models/types').EmployeeCompetency['evidence'];
  enabled: boolean;
}

export interface ActivityView extends PlanActivity {
  template: ActivityTemplate;
}

export interface ReadinessView {
  outcome: ReadinessOutcome;
  reasons: string[];
  met: string[];
  unmet: string[];
  thin: string[];
  unassessed: string[];
  activityRate: number;
  attainment: number | null;
}

export interface Signal {
  key: string;
  type: string;
  severity: 'risk' | 'watch' | 'positive';
  priority: Priority;
  title: string;
  evidence: string;
  recommendation: string;
  owner: 'manager' | 'buddy';
  competencyKey?: string;
  templateId?: string;
}

export interface EmployeeSnapshot {
  employee: Employee;
  roleName: string;
  productName: string;
  managerName: string;
  buddyName: string;
  day: number;
  targetDate: string;
  views: CompetencyView[];
  activities: ActivityView[];
  plan?: AppState['plans'][number];
  progress: number;
  expected: number;
  attainment: number | null;
  readiness: ReadinessView;
  signals: Signal[];
  status: string;
  statusTone: 'good' | 'warn' | 'bad' | 'info' | 'neutral';
  flags: { onTrack: boolean; atRisk: boolean; readyForAssessment: boolean; awaitingApproval: boolean };
  next: NextAction;
  phases: (PhaseDef & { status: 'done' | 'current' | 'upcoming' | 'missed' })[];
  trackProgress: Record<'technical' | 'process' | 'tools', number | null>;
}

export interface NextAction {
  title: string;
  reason: string;
  to: string;
  kind: 'baseline' | 'wait' | 'activity' | 'done';
  activityId?: string;
  templateId?: string;
}

function personName(state: AppState, id: string) {
  return state.people.find((person) => person.id === id)?.name ?? 'Unassigned';
}

export function buildSnapshots(state: AppState): EmployeeSnapshot[] {
  return state.employees.map((employee) => buildSnapshot(state, employee.id)).filter((item): item is EmployeeSnapshot => !!item);
}

export function buildSnapshot(state: AppState, employeeId: string): EmployeeSnapshot | undefined {
  const employee = state.employees.find((item) => item.id === employeeId);
  if (!employee) return undefined;
  const roleName = state.roles.find((role) => role.id === employee.roleId)?.name ?? 'Role';
  const productName = state.products.find((product) => product.id === employee.productId)?.name ?? 'Product';
  const day = employee.phase === 'closed' && employee.completedOn ? dayNumber(employee.joiningDate, employee.completedOn) : dayNumber(employee.joiningDate, state.demoToday);
  const targetDate = addDays(employee.joiningDate, employee.targetDurationDays - 1);
  const views = state.employeeCompetencies
    .filter((item) => item.employeeId === employee.id)
    .map((item): CompetencyView | null => {
      const def = state.competencies.find((competency) => competency.id === item.competencyId);
      if (!def) return null;
      const scored = scoreCompetency(item, state.weights);
      const current = scored.current;
      return {
        competencyId: item.competencyId,
        key: def.key,
        name: def.name,
        description: def.description,
        track: def.track,
        target: item.targetScore,
        mandatory: item.mandatory,
        baseline: item.baselineScore,
        current,
        gap: current == null ? null : item.targetScore - current,
        coverage: scored.coverage,
        present: scored.present,
        missing: scored.missing,
        selfReport: employee.selfReport[item.competencyId] ?? null,
        confidence: employee.confidence[item.competencyId] ?? null,
        lastAssessedAt: item.lastAssessedAt,
        evidence: item.evidence,
        enabled: employee.tracks[def.track],
      };
    })
    .filter((item): item is CompetencyView => !!item);

  const plan = state.plans.find((item) => item.employeeId === employee.id);
  const activities: ActivityView[] = state.activities
    .filter((item) => item.employeeId === employee.id)
    .map((item) => {
      const template = state.templates.find((entry) => entry.id === item.templateId);
      return template ? { ...item, template } : null;
    })
    .filter((item): item is ActivityView => !!item)
    .sort((a, b) => a.dueDay - b.dueDay || a.template.title.localeCompare(b.template.title));

  const progress = activities.length ? Math.round((activities.filter((item) => item.status === 'completed').length / activities.length) * 100) : employee.phase === 'closed' ? 100 : 0;
  const expected = Math.min(100, Math.round((day / employee.targetDurationDays) * 100));
  const mandatory = views.filter((view) => view.mandatory && view.enabled);
  const scored = mandatory.filter((view) => view.current != null);
  const attainment = scored.length ? Math.round(scored.reduce((sum, view) => sum + Math.min(100, (view.current! / view.target) * 100), 0) / scored.length) : null;
  const activityRate = activities.length ? activities.filter((item) => item.status === 'completed').length / activities.length : 0;
  const readiness = recommend(employee.phase, mandatory, activityRate, day, employee.targetDurationDays);
  const decision = state.readiness.find((item) => item.employeeId === employee.id);
  const phases = decoratePhases(employee, day, activities, decision);
  const trackProgress = trackRates(activities);
  const signals = collectSignals(state, employee, views, activities, day, personName(state, employee.buddyId));
  const risk = signals.filter((signal) => signal.severity === 'risk');
  const dense = mandatory.length > 0 && mandatory.every((view) => view.current != null && view.present.length >= 2);
  const noDeep = !mandatory.some((view) => view.current != null && view.target - view.current >= 15);
  const awaitingApproval = employee.phase === 'active' && !decision?.managerDecision && activityRate >= 0.7 && noDeep && dense && (readiness.outcome === 'ready' || readiness.outcome === 'ready_with_conditions');
  const readyForAssessment = employee.phase === 'active' && !decision?.managerDecision && activityRate >= 0.7 && noDeep && !dense && mandatory.some((view) => view.current != null);
  const onTrack = employee.phase === 'active' && risk.length === 0;
  const atRisk = employee.phase === 'active' && risk.length > 0;
  const status = labelStatus(employee.phase, decision?.managerDecision, awaitingApproval, readyForAssessment, atRisk);
  const next = nextAction(employee, activities, plan?.status);

  return {
    employee,
    roleName,
    productName,
    managerName: personName(state, employee.managerId),
    buddyName: personName(state, employee.buddyId),
    day,
    targetDate,
    views,
    activities,
    plan,
    progress,
    expected,
    attainment,
    readiness,
    signals,
    status: status.label,
    statusTone: status.tone,
    flags: { onTrack, atRisk, readyForAssessment, awaitingApproval },
    next,
    phases,
    trackProgress,
  };
}

function recommend(phase: Employee['phase'], mandatory: CompetencyView[], activityRate: number, day: number, duration: number): ReadinessView {
  const deep = mandatory.filter((view) => view.current != null && view.target - view.current >= 15);
  const anyGap = mandatory.filter((view) => view.current == null || view.current < view.target);
  const thin = mandatory.filter((view) => view.current != null && view.present.length < 2);
  const unassessed = mandatory.filter((view) => view.current == null);
  const met = mandatory.filter((view) => view.current != null && view.current >= view.target && view.present.length >= 2).map((view) => view.name);
  const attainment = mandatory.filter((view) => view.current != null).length
    ? Math.round(mandatory.filter((view) => view.current != null).reduce((sum, view) => sum + Math.min(100, (view.current! / view.target) * 100), 0) / mandatory.filter((view) => view.current != null).length)
    : null;
  const reasons: string[] = [];
  let outcome: ReadinessOutcome = 'further_development';

  if (phase === 'baseline_pending') {
    outcome = 'not_yet_ready';
    reasons.push('The baseline assessment has not been completed, so current competency is unknown rather than zero.');
  } else if (phase === 'plan_pending') {
    outcome = 'not_yet_ready';
    reasons.push('A draft learning plan exists, and it stays a draft until a manager approves it.');
  } else if (unassessed.length >= 3 && activityRate < 0.3) {
    outcome = 'not_yet_ready';
    reasons.push(`${unassessed.length} mandatory competencies have no assessed evidence yet.`);
  } else if (deep.length && (activityRate < 0.35 || day > duration * 0.5)) {
    outcome = deep.length >= 2 && activityRate < 0.4 ? 'not_yet_ready' : 'further_development';
    reasons.push(`${deep.map((view) => `${view.name} is ${view.current}% against ${view.target}%`).join('. ')}.`);
  } else if (deep.length) {
    outcome = 'further_development';
    reasons.push(`A mandatory competency is still at least 15 points short: ${deep.map((view) => view.name).join(', ')}.`);
  } else if (activityRate < 0.75) {
    outcome = 'further_development';
    reasons.push(`Learning activities are ${Math.round(activityRate * 100)}% complete. Readiness is not awarded for a high average while the journey is still in progress.`);
    if (anyGap.length) reasons.push(`${anyGap.length} mandatory competencies are still under target.`);
  } else if (anyGap.length || thin.length) {
    outcome = 'ready_with_conditions';
    if (anyGap.length) reasons.push(`${anyGap.map((view) => `${view.name} (${view.current ?? 'not assessed'}% vs ${view.target}%)`).join('; ')}.`);
    if (thin.length) reasons.push(`Thin evidence on ${thin.map((view) => view.name).join(', ')}. At least two evidence types are required before a competency counts as met.`);
  } else {
    outcome = 'ready';
    reasons.push('Every mandatory competency is at or above target with at least two evidence types, and the assigned activities are largely complete.');
  }

  if (outcome === 'ready' || outcome === 'ready_with_conditions') {
    reasons.push('This is a recommendation. The manager records the decision.');
  }
  reasons.push('A high average cannot hide a mandatory competency that is still short. Each mandatory item is checked on its own.');

  return {
    outcome,
    reasons,
    met,
    unmet: anyGap.map((view) => view.name),
    thin: thin.map((view) => view.name),
    unassessed: unassessed.map((view) => view.name),
    activityRate,
    attainment,
  };
}

function decoratePhases(employee: Employee, day: number, activities: ActivityView[], decision: AppState['readiness'][number] | undefined) {
  return phaseDefs(employee.targetDurationDays).map((phase) => {
    let done = false;
    if (phase.id === 'baseline') done = employee.phase !== 'baseline_pending';
    else if (phase.id === 'final') done = employee.phase === 'closed' || !!decision?.managerDecision;
    else {
      const related = activities.filter((activity) => activity.template.phase === phase.id);
      done = related.length > 0 && related.every((activity) => activity.status === 'completed');
    }
    let status: 'done' | 'current' | 'upcoming' | 'missed' = 'upcoming';
    if (done) status = 'done';
    else if (day > phase.end) status = 'missed';
    else if (day >= phase.start) status = 'current';
    return { ...phase, status };
  });
}

function trackRates(activities: ActivityView[]) {
  const rate = (track: ActivityView['template']['track']) => {
    const rows = activities.filter((activity) => activity.template.track === track);
    if (!rows.length) return null;
    return Math.round((rows.filter((activity) => activity.status === 'completed').length / rows.length) * 100);
  };
  return { technical: rate('technical'), process: rate('process'), tools: rate('tools') };
}

function collectSignals(state: AppState, employee: Employee, views: CompetencyView[], activities: ActivityView[], day: number, buddyName: string): Signal[] {
  if (employee.phase !== 'active') return [];
  const signals: Signal[] = [];
  const last = lastEngagement(state, employee.id, activities);
  const quietDays = last ? dayNumber(last, state.demoToday) - 1 : day;
  if (day > 7 && quietDays >= 7) {
    signals.push({
      key: `${employee.id}|inactivity|na`,
      type: 'inactivity',
      severity: 'risk',
      priority: 'high',
      title: 'Learning inactivity',
      evidence: last ? `No learning activity, assessment or session since ${last}.` : 'No learning activity has been recorded.',
      recommendation: `Ask ${buddyName} to hold a check-in and restart the next assigned activity.`,
      owner: 'buddy',
      templateId: activities.find((activity) => activity.status !== 'completed')?.templateId,
    });
  }

  const byComp = new Map<string, number>();
  for (const assessment of state.assessments.filter((item) => item.employeeId === employee.id && item.score < 70)) {
    byComp.set(assessment.competencyId, (byComp.get(assessment.competencyId) ?? 0) + 1);
  }
  for (const [competencyId, count] of byComp) {
    if (count < 2) continue;
    const view = views.find((item) => item.competencyId === competencyId);
    if (!view) continue;
    signals.push({
      key: `${employee.id}|repeated|${view.key}`,
      type: 'repeated_failure',
      severity: 'risk',
      priority: 'high',
      title: `Repeated difficulty with ${view.name}`,
      evidence: `${count} assessed attempts on ${view.name} scored under 70%. Latest combined score is ${view.current ?? 'not calculated'}%.`,
      recommendation: `Assign a foundational module, a tutor session and a short reassessment on ${view.name}.`,
      owner: 'manager',
      competencyKey: view.key,
      templateId: templateFor(activities, view.key),
    });
  }

  const missed = activities.filter((activity) => activity.status !== 'completed' && activity.dueDay < day);
  if (missed.length >= 2) {
    signals.push({
      key: `${employee.id}|missed|na`,
      type: 'missed_milestones',
      severity: 'risk',
      priority: 'medium',
      title: 'Missed milestones',
      evidence: `${missed.length} assigned activities are past their day ${missed.map((item) => item.dueDay).slice(0, 3).join(', ')} targets.`,
      recommendation: 'Reset the next two activities as the only priority and schedule a buddy check-in.',
      owner: 'manager',
      templateId: missed[0]?.templateId,
    });
  }

  const gaps = views
    .filter((view) => view.mandatory && view.enabled && view.current != null && view.target - view.current >= 20)
    .filter((view) => !signals.some((signal) => signal.competencyKey === view.key))
    .sort((a, b) => (b.gap ?? 0) - (a.gap ?? 0))
    .slice(0, 2);
  for (const view of gaps) {
    signals.push({
      key: `${employee.id}|gap|${view.key}`,
      type: 'large_gap',
      severity: 'risk',
      priority: 'high',
      title: `${view.name} is well below target`,
      evidence: `Current ${view.current}% versus target ${view.target}%. Evidence so far: ${view.present.map(channelLabel).join(', ') || 'none'}.`,
      recommendation: `Prioritise ${view.name} with a module and a practical or oral check before adding new topics.`,
      owner: 'manager',
      competencyKey: view.key,
      templateId: templateFor(activities, view.key),
    });
  }

  for (const view of views) {
    const practical = view.evidence.practical.score;
    if (practical == null || practical >= 60) continue;
    if (signals.some((signal) => signal.competencyKey === view.key)) continue;
    signals.push({
      key: `${employee.id}|practical|${view.key}`,
      type: 'practical_failure',
      severity: 'risk',
      priority: 'high',
      title: `Practical result on ${view.name} is low`,
      evidence: `Latest practical evidence is ${practical}%.`,
      recommendation: 'Repeat the lab with the tutor available, then record a new practical result.',
      owner: 'manager',
      competencyKey: view.key,
      templateId: 'lab-remote',
    });
  }

  const lowOral = views.find((view) => view.evidence.oral.score != null && (view.evidence.oral.score as number) < 60);
  if (lowOral) {
    signals.push({
      key: `${employee.id}|oral|${lowOral.key}`,
      type: 'low_oral',
      severity: 'watch',
      priority: 'medium',
      title: 'Low oral result',
      evidence: `${lowOral.name} oral evidence is ${lowOral.evidence.oral.score}%.`,
      recommendation: 'Run a short oral re-check after a tutor session, rather than treating the course as complete.',
      owner: 'manager',
      competencyKey: lowOral.key,
      templateId: 'oral-capstone',
    });
  }

  const confidence = views
    .filter((view) => view.mandatory && view.current != null && view.selfReport != null && view.selfReport - view.current >= 20)
    .sort((a, b) => b.selfReport! - b.current! - (a.selfReport! - a.current!))[0];
  if (confidence) {
    signals.push({
      key: `${employee.id}|confidence|${confidence.key}`,
      type: 'confidence_gap',
      severity: 'watch',
      priority: 'low',
      title: 'Self-report is ahead of assessed evidence',
      evidence: `${confidence.name}: self-reported ${confidence.selfReport}%, assessed ${confidence.current}%. Confidence is kept separate from the score.`,
      recommendation: 'Use a practical or oral check so the learner can see the difference between confidence and evidence.',
      owner: 'buddy',
      competencyKey: confidence.key,
    });
  }

  return signals;
}

function lastEngagement(state: AppState, employeeId: string, activities: ActivityView[]) {
  const dates: string[] = [];
  for (const activity of activities) {
    if (activity.completedAt) dates.push(activity.completedAt);
    if (activity.startedAt) dates.push(activity.startedAt);
  }
  for (const assessment of state.assessments) if (assessment.employeeId === employeeId) dates.push(assessment.completedAt.slice(0, 10));
  for (const session of state.sessions) if (session.employeeId === employeeId) dates.push((session.completedAt || session.createdAt).slice(0, 10));
  if (!dates.length) return undefined;
  return dates.sort().at(-1);
}

function templateFor(activities: ActivityView[], key: string) {
  return activities.find((activity) => activity.template.keys.includes(key) && activity.status !== 'completed')?.templateId
    ?? activities.find((activity) => activity.template.keys.includes(key))?.templateId;
}

function labelStatus(phase: Employee['phase'], decision: string | undefined, awaiting: boolean, ready: boolean, atRisk: boolean): { label: string; tone: EmployeeSnapshot['statusTone'] } {
  if (phase === 'closed') return { label: decision ? `Closed · ${outcomeLabel(decision)}` : 'Closed', tone: 'good' };
  if (phase === 'baseline_pending') return { label: 'Baseline due', tone: 'neutral' };
  if (phase === 'plan_pending') return { label: 'Plan in review', tone: 'warn' };
  if (awaiting) return { label: 'Awaiting approval', tone: 'info' };
  if (ready) return { label: 'Ready for assessment', tone: 'info' };
  if (atRisk) return { label: 'At risk', tone: 'bad' };
  return { label: 'On track', tone: 'good' };
}

function nextAction(employee: Employee, activities: ActivityView[], planStatus?: string): NextAction {
  if (employee.phase === 'baseline_pending') {
    return { title: 'Start my onboarding', reason: 'The baseline assessment creates the first evidence. Until then, gaps are unknown rather than zero.', to: '/employee/profile', kind: 'baseline' };
  }
  if (employee.phase === 'plan_pending' || planStatus === 'pending_approval' || planStatus === 'returned') {
    return {
      title: planStatus === 'returned' ? 'Plan returned for revision' : 'Waiting for plan approval',
      reason: 'You can read the draft. Activities open once the manager approves the plan.',
      to: '/employee/plan',
      kind: 'wait',
    };
  }
  const rank = { high: 0, medium: 1, low: 2 };
  const open = [...activities].filter((activity) => activity.status !== 'completed').sort((a, b) => rank[a.priority] - rank[b.priority] || a.dueDay - b.dueDay);
  const current = open.find((activity) => activity.status === 'in_progress') ?? open[0];
  if (!current) {
    return { title: 'Review readiness', reason: 'Assigned activities are complete. Readiness still depends on the evidence, not on completion alone.', to: '/employee/progress', kind: 'done' };
  }
  const session = current.template.launch === 'session';
  const to = session ? `/employee/practice/${current.template.agent}${current.template.scenarioId ? `?scenario=${current.template.scenarioId}` : ''}` : `/employee/library/${current.template.id}`;
  return {
    title: current.template.title,
    reason: `${current.template.track} · ${current.template.estimatedMinutes} min · ${current.priority} priority`,
    to,
    kind: 'activity',
    activityId: current.id,
    templateId: current.template.id,
  };
}

export function toAgentContext(snap: EmployeeSnapshot, scenarioId?: string): AgentContext {
  const focus = [...snap.views].filter((view) => view.enabled).sort((a, b) => (b.gap ?? 100) - (a.gap ?? 100))[0];
  return {
    employeeName: snap.employee.name,
    buddyName: snap.buddyName,
    managerName: snap.managerName,
    roleName: snap.roleName,
    productName: snap.productName,
    day: snap.day,
    duration: snap.employee.targetDurationDays,
    focusKey: focus?.key ?? 'routing',
    focusName: focus?.name ?? 'the assigned competency',
    focusCurrent: focus?.current ?? null,
    focusTarget: focus?.target ?? 80,
    nextTitle: snap.next.title,
    nextReason: snap.next.reason,
    readinessLabel: outcomeLabel(snap.readiness.outcome),
    readinessReasons: snap.readiness.reasons,
    planStatus: snap.plan?.status ?? 'none',
    phase: snap.employee.phase,
    scenarioId,
    topics: [...snap.views]
      .filter((view) => view.enabled)
      .sort((a, b) => (b.gap ?? 100) - (a.gap ?? 100))
      .slice(0, 3)
      .map((view) => ({ name: view.name, current: view.current, target: view.target, gap: view.gap })),
  };
}

export interface Kpis {
  total: number;
  active: number;
  onTrack: number;
  atRisk: number;
  needsIntervention: number;
  readyForAssessment: number;
  awaitingApproval: number;
  avgProgress: number | null;
  avgAttainment: number | null;
  avgTimeToReadiness: number | null;
}

export function kpisFrom(state: AppState, snaps: EmployeeSnapshot[], openRiskEmployees: number): Kpis {
  const live = snaps.filter((snap) => snap.employee.phase !== 'closed');
  const active = snaps.filter((snap) => snap.employee.phase === 'active');
  const progressValues = active.map((snap) => snap.progress);
  const attainmentValues = snaps.map((snap) => snap.attainment).filter((value): value is number => value != null);
  const durations = snaps
    .filter((snap) => snap.employee.phase === 'closed' && snap.employee.completedOn)
    .map((snap) => dayNumber(snap.employee.joiningDate, snap.employee.completedOn!));
  const avg = (values: number[]) => (values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length) : null);
  return {
    total: live.length,
    active: active.length,
    onTrack: active.filter((snap) => snap.flags.onTrack).length,
    atRisk: active.filter((snap) => snap.flags.atRisk).length,
    needsIntervention: openRiskEmployees,
    readyForAssessment: snaps.filter((snap) => snap.flags.readyForAssessment).length,
    awaitingApproval: snaps.filter((snap) => snap.flags.awaitingApproval).length,
    avgProgress: avg(progressValues),
    avgAttainment: avg(attainmentValues),
    avgTimeToReadiness: durations.length ? avg(durations) : null,
  };
}

export interface AttentionItem {
  employeeId: string;
  name: string;
  title: string;
  detail: string;
  tone: 'bad' | 'warn' | 'info' | 'neutral';
  href: string;
}

export function attentionFrom(snaps: EmployeeSnapshot[]): AttentionItem[] {
  const items: AttentionItem[] = [];
  for (const snap of snaps) {
    if (snap.employee.phase === 'baseline_pending') {
      items.push({ employeeId: snap.employee.id, name: snap.employee.name, title: 'Baseline not started', detail: 'No competency scores yet. Missing evidence is not treated as zero.', tone: 'neutral', href: `/manager/learners/${snap.employee.id}` });
    }
    if (snap.employee.phase === 'plan_pending') {
      items.push({ employeeId: snap.employee.id, name: snap.employee.name, title: 'Learning plan needs approval', detail: 'The draft stays hidden as an active journey until you approve it.', tone: 'warn', href: `/manager/plans/${snap.employee.id}` });
    }
    for (const signal of snap.signals.filter((item) => item.severity === 'risk').slice(0, 2)) {
      items.push({ employeeId: snap.employee.id, name: snap.employee.name, title: signal.title, detail: signal.evidence, tone: 'bad', href: `/manager/interventions` });
    }
    if (snap.flags.awaitingApproval) {
      items.push({ employeeId: snap.employee.id, name: snap.employee.name, title: 'Awaiting final approval', detail: snap.readiness.reasons[0] ?? '', tone: 'info', href: `/manager/readiness/${snap.employee.id}` });
    } else if (snap.flags.readyForAssessment) {
      items.push({ employeeId: snap.employee.id, name: snap.employee.name, title: 'Ready for final assessment', detail: 'Scores are close to target, but evidence is still thin on at least one mandatory competency.', tone: 'info', href: `/manager/readiness/${snap.employee.id}` });
    }
  }
  return items;
}

export interface UpcomingItem {
  when: string;
  title: string;
  who: string;
  href: string;
}

export function upcomingFrom(state: AppState, snaps: EmployeeSnapshot[]): UpcomingItem[] {
  const items: UpcomingItem[] = [];
  for (const snap of snaps) {
    if (snap.employee.phase === 'closed') continue;
    const freq = snap.employee.checkInFrequency === 'weekly' ? 7 : 14;
    let next = freq;
    while (next < snap.day) next += freq;
    if (next - snap.day <= 10) {
      items.push({
        when: addDays(snap.employee.joiningDate, next - 1),
        title: `Buddy check-in · ${snap.buddyName}`,
        who: snap.employee.name,
        href: `/manager/learners/${snap.employee.id}`,
      });
    }
    const soon = snap.activities.find((activity) => activity.status !== 'completed' && activity.dueDay >= snap.day && activity.dueDay - snap.day <= 7);
    if (soon) {
      items.push({
        when: addDays(snap.employee.joiningDate, soon.dueDay - 1),
        title: soon.template.title,
        who: snap.employee.name,
        href: `/manager/learners/${snap.employee.id}`,
      });
    }
    const daysLeft = snap.employee.targetDurationDays - snap.day;
    if (daysLeft <= 14 && daysLeft >= 0) {
      items.push({
        when: snap.targetDate,
        title: 'Final review window',
        who: snap.employee.name,
        href: `/manager/readiness/${snap.employee.id}`,
      });
    }
  }
  return items.sort((a, b) => a.when.localeCompare(b.when)).slice(0, 8);
}

export interface InterventionView extends Signal {
  employeeId: string;
  employeeName: string;
  status: 'open' | 'accepted' | 'modified' | 'dismissed';
  modifiedText?: string;
  resolutionNote?: string;
}

export function interventionsFrom(state: AppState, snaps: EmployeeSnapshot[]): InterventionView[] {
  const live: InterventionView[] = [];
  for (const snap of snaps) {
    for (const signal of snap.signals) {
      const decision = state.interventionDecisions.find((item) => item.key === signal.key);
      live.push({
        ...signal,
        employeeId: snap.employee.id,
        employeeName: snap.employee.name,
        status: decision?.status ?? 'open',
        modifiedText: decision?.modifiedText,
        resolutionNote: decision?.resolutionNote,
      });
    }
    if (snap.flags.awaitingApproval || snap.flags.readyForAssessment) {
      const key = `${snap.employee.id}|ready|na`;
      const decision = state.interventionDecisions.find((item) => item.key === key);
      live.push({
        key,
        type: 'ready_for_review',
        severity: 'positive',
        priority: 'medium',
        title: snap.flags.awaitingApproval ? 'Ready for a final decision' : 'Ready for the final evidence check',
        evidence: snap.readiness.reasons[0] ?? 'See the readiness breakdown.',
        recommendation: snap.flags.awaitingApproval ? 'Open the evidence pack and record a decision. The recommendation is not the decision.' : 'Commission the missing oral or practical evidence before sign-off.',
        owner: 'manager',
        employeeId: snap.employee.id,
        employeeName: snap.employee.name,
        status: decision?.status ?? 'open',
        modifiedText: decision?.modifiedText,
        resolutionNote: decision?.resolutionNote,
        templateId: 'oral-capstone',
      });
    }
  }
  const rank = { high: 0, medium: 1, low: 2 };
  return live.sort((a, b) => rank[a.priority] - rank[b.priority] || a.employeeName.localeCompare(b.employeeName));
}

export interface ReportModel {
  from: string;
  to: string;
  employees: number;
  progress: number | null;
  tracks: { technical: number | null; process: number | null; tools: number | null };
  attainment: number | null;
  completed: { title: string; who: string; when: string }[];
  assessments: { title: string; who: string; score: number; when: string; passed: boolean }[];
  missed: { who: string; title: string }[];
  risks: { who: string; title: string }[];
  feedback: { who: string; author: string; text: string; when: string }[];
}

export function buildReport(state: AppState, snaps: EmployeeSnapshot[], from: string, to: string, employeeId?: string): ReportModel {
  const selected = snaps.filter((snap) => !employeeId || employeeId === 'all' || snap.employee.id === employeeId);
  const inRange = (iso?: string) => !!iso && iso.slice(0, 10) >= from && iso.slice(0, 10) <= to;
  const avg = (values: number[]) => (values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length) : null);
  const completed = selected.flatMap((snap) => snap.activities.filter((activity) => inRange(activity.completedAt)).map((activity) => ({ title: activity.template.title, who: snap.employee.name, when: activity.completedAt! })));
  const assessments = state.assessments
    .filter((item) => selected.some((snap) => snap.employee.id === item.employeeId) && inRange(item.completedAt))
    .map((item) => ({ title: item.title, who: state.employees.find((employee) => employee.id === item.employeeId)?.name ?? '', score: item.score, when: item.completedAt.slice(0, 10), passed: item.passed }));
  const missed = selected.flatMap((snap) => snap.activities.filter((activity) => activity.status !== 'completed' && activity.dueDay < snap.day).map((activity) => ({ who: snap.employee.name, title: activity.template.title })));
  const risks = selected.flatMap((snap) => snap.signals.filter((signal) => signal.severity === 'risk').map((signal) => ({ who: snap.employee.name, title: signal.title })));
  const feedback = state.feedback
    .filter((item) => selected.some((snap) => snap.employee.id === item.employeeId) && inRange(item.at))
    .map((item) => ({ who: state.employees.find((employee) => employee.id === item.employeeId)?.name ?? '', author: item.author, text: item.text, when: item.at.slice(0, 10) }));
  const trackAvg = (track: 'technical' | 'process' | 'tools') => avg(selected.map((snap) => snap.trackProgress[track]).filter((value): value is number => value != null));
  return {
    from,
    to,
    employees: selected.length,
    progress: avg(selected.map((snap) => snap.progress)),
    tracks: { technical: trackAvg('technical'), process: trackAvg('process'), tools: trackAvg('tools') },
    attainment: avg(selected.map((snap) => snap.attainment).filter((value): value is number => value != null)),
    completed,
    assessments,
    missed: missed.slice(0, 12),
    risks,
    feedback,
  };
}

export interface TimelineEvent {
  at: string;
  title: string;
  detail: string;
}

export function timelineFor(state: AppState, employeeId: string): TimelineEvent[] {
  const events: TimelineEvent[] = [];
  for (const entry of state.audit) {
    if (entry.employeeId === employeeId) events.push({ at: entry.timestamp, title: entry.action, detail: entry.details });
  }
  for (const note of state.feedback) {
    if (note.employeeId === employeeId) events.push({ at: note.at, title: `${note.role === 'manager' ? 'Manager' : 'Buddy'} feedback`, detail: `${note.author}: ${note.text}` });
  }
  for (const request of state.supportRequests) {
    if (request.employeeId === employeeId) events.push({ at: request.at, title: 'Support request', detail: request.message });
  }
  return events.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 40);
}
