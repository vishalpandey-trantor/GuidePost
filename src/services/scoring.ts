import type { EmployeeCompetency, EvidenceType, ScoringWeights } from '../models/types';
import { EVIDENCE_TYPES } from '../models/types';

export const DEFAULT_WEIGHTS: ScoringWeights = {
  knowledge: 25,
  practical: 30,
  scenario: 20,
  oral: 15,
  manager: 10,
};

export function emptyEvidence(): EmployeeCompetency['evidence'] {
  return {
    knowledge: { score: null },
    practical: { score: null },
    scenario: { score: null },
    oral: { score: null },
    manager: { score: null },
  };
}

export function scoreCompetency(ec: EmployeeCompetency, weights: ScoringWeights) {
  const present = EVIDENCE_TYPES.filter((type) => ec.evidence[type]?.score != null);
  const missing = EVIDENCE_TYPES.filter((type) => ec.evidence[type]?.score == null);
  const weightSum = present.reduce((sum, type) => sum + weights[type], 0);
  if (!present.length || weightSum <= 0) {
    return { current: null as number | null, coverage: 0, present, missing };
  }
  const raw = present.reduce((sum, type) => sum + (ec.evidence[type].score as number) * weights[type], 0) / weightSum;
  return {
    current: Math.round(raw),
    coverage: present.length / EVIDENCE_TYPES.length,
    present,
    missing,
  };
}

export function blendKnowledge(previous: number | null, next: number, maxGain: number) {
  if (previous == null) return Math.min(100, Math.max(0, Math.round(next)));
  const mixed = Math.round(previous * 0.75 + next * 0.25);
  const raised = Math.min(mixed, previous + maxGain);
  return Math.max(previous, Math.min(100, raised));
}

export function heatTone(current: number | null, target: number) {
  if (current == null) return 'bg-slate-100 text-slate-500';
  const ratio = target <= 0 ? 1 : current / target;
  if (ratio >= 1) return 'bg-emerald-100 text-emerald-900';
  if (ratio >= 0.85) return 'bg-amber-100 text-amber-950';
  return 'bg-rose-100 text-rose-900';
}

export function channelLabel(type: EvidenceType) {
  switch (type) {
    case 'knowledge':
      return 'Knowledge';
    case 'practical':
      return 'Practical';
    case 'scenario':
      return 'Scenario';
    case 'oral':
      return 'Oral';
    case 'manager':
      return 'Manager / SME';
  }
}
