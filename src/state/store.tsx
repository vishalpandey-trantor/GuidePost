import { createContext, useContext, useEffect, useMemo, useReducer } from 'react';
import { buildSeed } from '../data/seed';
import type { AppState } from '../models/types';
import { attentionFrom, buildSnapshots, interventionsFrom, kpisFrom, upcomingFrom, type EmployeeSnapshot } from '../services/derive';
import { reducer, type Action } from '../services/reduce';

const KEY = 'guidepost-learning-manager-v1';

function load(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return buildSeed();
    const parsed = JSON.parse(raw) as AppState;
    if (parsed?.version !== 1 || !Array.isArray(parsed.employees) || !Array.isArray(parsed.templates)) return buildSeed();
    return { ...parsed, toasts: [] };
  } catch {
    return buildSeed();
  }
}

interface StoreValue {
  state: AppState;
  snaps: EmployeeSnapshot[];
  snap: (id?: string) => EmployeeSnapshot | undefined;
  kpis: ReturnType<typeof kpisFrom>;
  attention: ReturnType<typeof attentionFrom>;
  upcoming: ReturnType<typeof upcomingFrom>;
  interventions: ReturnType<typeof interventionsFrom>;
  dispatch: (action: Action) => void;
}

const StoreContext = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, load);
  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify({ ...state, toasts: [] }));
  }, [state]);
  const value = useMemo<StoreValue>(() => {
    const snaps = buildSnapshots(state);
    const interventions = interventionsFrom(state, snaps);
    const openRisk = new Set(interventions.filter((item) => item.severity === 'risk' && item.status === 'open').map((item) => item.employeeId)).size;
    return {
      state,
      snaps,
      snap: (id?: string) => snaps.find((item) => item.employee.id === (id || state.activeEmployeeId)),
      kpis: kpisFrom(state, snaps, openRisk),
      attention: attentionFrom(snaps),
      upcoming: upcomingFrom(state, snaps),
      interventions,
      dispatch,
    };
  }, [state]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useGuidepost() {
  const value = useContext(StoreContext);
  if (!value) throw new Error('Guidepost store is unavailable');
  return value;
}
