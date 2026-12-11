import { syntheticTemplate } from '../data/content';
import type {
  ActivityPhase,
  ActivityTemplate,
  Competency,
  Employee,
  EmployeeCompetency,
  LearningPlan,
  PlanActivity,
  Priority,
  ScoringWeights,
} from '../models/types';
import { scoreCompetency } from './scoring';

export interface PhaseDef {
  id: 'baseline' | 'foundation' | 'guided' | 'practical' | 'validation' | 'final';
  title: string;
  focus: string;
  start: number;
  end: number;
}

const PHASE_DUE: Record<ActivityPhase, number> = {
  foundation: 12,
  guided: 22,
  practical: 32,
  validation: 40,
};

export function phaseDefs(duration: number): PhaseDef[] {
  const scale = duration / 45;
  const point = (day: number) => Math.max(1, Math.round(day * scale));
  const ends = [point(3), point(12), point(22), point(32), point(40), Math.max(point(45), duration)];
  for (let i = 1; i < ends.length; i += 1) ends[i] = Math.max(ends[i], ends[i - 1] + 1);
  ends[5] = Math.max(ends[5], duration);
  const starts = [1, ends[0] + 1, ends[1] + 1, ends[2] + 1, ends[3] + 1, ends[4] + 1];
  return [
    { id: 'baseline', title: 'Onboarding', focus: 'Welcome and baseline assessment', start: starts[0], end: ends[0] },
    { id: 'foundation', title: 'Foundation', focus: 'Close the largest knowledge gaps', start: starts[1], end: ends[1] },
    { id: 'guided', title: 'Guided learning', focus: 'Structured practice with a specialist', start: starts[2], end: ends[2] },
    { id: 'practical', title: 'Practical application', focus: 'Labs and customer scenarios', start: starts[3], end: ends[3] },
    { id: 'validation', title: 'Validation', focus: 'Assessments and oral evidence', start: starts[4], end: ends[4] },
    { id: 'final', title: 'Final readiness', focus: 'Manager review and approval', start: starts[5], end: Math.max(ends[5], duration) },
  ];
}

function planningScore(ec: EmployeeCompetency, weights: ScoringWeights, source: 'baseline' | 'current') {
  if (source === 'baseline') return ec.baselineScore;
  return scoreCompetency(ec, weights).current ?? ec.baselineScore;
}

export function generatePlan(
  employee: Employee,
  competencies: EmployeeCompetency[],
  catalog: Competency[],
  templates: ActivityTemplate[],
  weights: ScoringWeights,
  source: 'baseline' | 'current',
  createdAt: string,
) {
  const extras: ActivityTemplate[] = [];
  const pool = [...templates];
  const ranked = competencies
    .map((ec) => {
      const def = catalog.find((item) => item.id === ec.competencyId);
      return def ? { ec, def } : null;
    })
    .filter((item): item is { ec: EmployeeCompetency; def: Competency } => !!item && employee.tracks[item.def.track])
    .map((item) => {
      const current = planningScore(item.ec, weights, source);
      const gap = current == null ? 100 : Math.max(0, item.ec.targetScore - current);
      return { ...item, current, gap };
    })
    .sort((a, b) => Number(b.ec.mandatory) - Number(a.ec.mandatory) || b.gap - a.gap);

  const chosen: ActivityTemplate[] = [];
  const add = (template?: ActivityTemplate) => {
    if (!template || chosen.some((item) => item.id === template.id)) return;
    if (!employee.tracks[template.track]) return;
    if (template.productIds && !template.productIds.includes(employee.productId)) return;
    chosen.push(template);
  };

  for (const item of ranked) {
    if (item.gap < 8 && item.current != null) continue;
    const matching = pool
      .filter((template) => template.keys.includes(item.def.key))
      .filter((template) => !template.productIds || template.productIds.includes(employee.productId))
      .sort((a, b) => PHASE_DUE[a.phase] - PHASE_DUE[b.phase]);
    const want = item.gap >= 22 || item.current == null ? 2 : 1;
    let added = 0;
    for (const template of matching) {
      if (added >= want) break;
      if (!chosen.some((picked) => picked.id === template.id)) {
        add(template);
        added += 1;
      }
    }
    if (!added) {
      const synthetic = syntheticTemplate(item.def);
      extras.push(synthetic);
      pool.push(synthetic);
      add(synthetic);
    }
    if (chosen.length >= 8) break;
  }

  for (const id of ['lab-remote', 'customer-discovery', 'oral-capstone', 'tutor-routing']) {
    add(pool.find((template) => template.id === id));
  }

  for (const track of ['technical', 'process', 'tools'] as const) {
    if (!employee.tracks[track]) continue;
    if (chosen.some((template) => template.track === track)) continue;
    const fallback = ranked.find((item) => item.def.track === track);
    if (!fallback) continue;
    const synthetic = syntheticTemplate(fallback.def);
    extras.push(synthetic);
    add(synthetic);
  }

  const phaseOrder: ActivityPhase[] = ['foundation', 'guided', 'practical', 'validation'];
  chosen.sort((a, b) => phaseOrder.indexOf(a.phase) - phaseOrder.indexOf(b.phase) || a.title.localeCompare(b.title));

  const activities: PlanActivity[] = chosen.map((template, index) => {
    const due = Math.max(4, Math.round(PHASE_DUE[template.phase] * (employee.targetDurationDays / 45)));
    const priority: Priority = index < 3 ? 'high' : index < 6 ? 'medium' : 'low';
    return {
      id: `${employee.id}:${template.id}`,
      templateId: template.id,
      employeeId: employee.id,
      priority,
      status: 'ready',
      dueDay: Math.min(employee.targetDurationDays - 1, due),
    };
  });

  const plan: LearningPlan = {
    id: `plan-${employee.id}`,
    employeeId: employee.id,
    status: 'pending_approval',
    createdAt,
    activityIds: activities.map((activity) => activity.id),
  };

  return { plan, activities, extras };
}

export type Pace = 'fresh' | 'on_track' | 'behind' | 'complete';

export function stampPace(activities: PlanActivity[], pace: Pace, day: number, today: string, joining: string): PlanActivity[] {
  let marked = false;
  return activities.map((activity, index) => {
    if (pace === 'fresh') return activity;
    if (pace === 'complete') {
      const when = addOffset(today, -Math.min(12, activities.length - index));
      return { ...activity, status: 'completed', startedAt: when, completedAt: when };
    }
    if (pace === 'behind') {
      if (index === 0) {
        return { ...activity, status: 'completed', startedAt: addOffset(today, -18), completedAt: addOffset(today, -9) };
      }
      return activity;
    }
    if (activity.dueDay < day) {
      const when = addOffset(joining, activity.dueDay - 1);
      return { ...activity, status: 'completed', startedAt: when, completedAt: when };
    }
    if (!marked) {
      marked = true;
      return { ...activity, status: 'in_progress', startedAt: today };
    }
    return activity;
  });
}

function addOffset(iso: string, days: number) {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function mergeActivities(existing: PlanActivity[], incoming: PlanActivity[]) {
  const kept = existing.filter((activity) => activity.status === 'completed' || activity.status === 'in_progress');
  const ids = new Set(kept.map((activity) => activity.id));
  return [...kept, ...incoming.filter((activity) => !ids.has(activity.id))];
}
