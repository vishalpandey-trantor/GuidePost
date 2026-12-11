import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  AudioLines,
  BadgeCheck,
  BarChart3,
  Bell,
  Bot,
  CircleUser,
  ClipboardCheck,
  ClipboardList,
  Compass,
  Contact,
  House,
  LayoutDashboard,
  Library,
  Menu,
  RotateCcw,
  Settings,
  Sparkles,
  Target,
  TrendingUp,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { PRODUCT } from '../brand';
import { useGuidepost } from '../state/store';
import { formatDate } from '../utils/format';
import { Button, Modal } from './ui';

type NavItem = { to: string; label: string; icon: typeof LayoutDashboard; end?: boolean };

const managerNav: NavItem[] = [
  { to: '/manager', label: 'Command Centre', icon: LayoutDashboard, end: true },
  { to: '/manager/onboarding', label: 'Onboarding', icon: UserPlus },
  { to: '/manager/plans', label: 'Learning Plans', icon: ClipboardList },
  { to: '/manager/cohort', label: 'Cohort', icon: Users },
  { to: '/manager/learners', label: 'Learner 360°', icon: Contact },
  { to: '/manager/interventions', label: 'Interventions', icon: Sparkles },
  { to: '/manager/reports', label: 'Progress Reports', icon: BarChart3 },
  { to: '/manager/readiness', label: 'Readiness', icon: BadgeCheck },
  { to: '/manager/configuration', label: 'Configuration', icon: Settings },
];

const employeeNav: NavItem[] = [
  { to: '/employee/home', label: 'Home', icon: House },
  { to: '/employee/journey', label: 'My Journey', icon: Compass },
  { to: '/employee/competencies', label: 'My Competencies', icon: Target },
  { to: '/employee/plan', label: 'Learning Plan', icon: ClipboardList },
  { to: '/employee/library', label: 'Learning Library', icon: Library },
  { to: '/employee/assistant', label: 'Learning Assistant', icon: Bot },
  { to: '/employee/voice', label: 'Voice practice', icon: AudioLines },
  { to: '/employee/assessments', label: 'Assessments', icon: ClipboardCheck },
  { to: '/employee/progress', label: 'My Progress', icon: TrendingUp },
  { to: '/employee/profile', label: 'My Profile', icon: CircleUser },
];

export function Shell() {
  const { state, snap, dispatch } = useGuidepost();
  const location = useLocation();
  const navigate = useNavigate();
  const persona = location.pathname.startsWith('/employee') ? 'employee' : 'manager';
  const nav = persona === 'manager' ? managerNav : employeeNav;
  const [open, setOpen] = useState(false);
  const [bell, setBell] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const active = snap();
  const notes = state.notifications.filter((item) => (item.persona === 'both' || item.persona === persona) && (persona === 'manager' || !item.employeeId || item.employeeId === state.activeEmployeeId));
  const unread = notes.filter((item) => !item.read).length;

  useEffect(() => setOpen(false), [location.pathname]);
  useEffect(() => {
    if (!state.toasts.length) return;
    const timer = window.setTimeout(() => dispatch({ type: 'dismiss-toast', id: state.toasts[0].id }), 3400);
    return () => window.clearTimeout(timer);
  }, [state.toasts, dispatch]);

  return (
    <div className="min-h-screen bg-canvas text-ink">
      {open && <button className="fixed inset-0 z-30 bg-slate-950/40 lg:hidden" aria-label="Close menu" onClick={() => setOpen(false)} />}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-[260px] flex-col bg-navy text-white transition-transform lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex items-center gap-3 px-4 py-4">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-accent font-bold text-[#1a1208]">G</div>
          <div>
            <div className="text-lg font-semibold leading-none">{PRODUCT.name}</div>
            <div className="mt-1 text-[11px] text-slate-400">{PRODUCT.tagline}</div>
          </div>
        </div>
        <div className="mx-3 grid grid-cols-2 rounded-lg bg-black/20 p-1 text-xs">
          <button className={`rounded-md py-1.5 font-semibold ${persona === 'manager' ? 'bg-white text-slate-900' : 'text-slate-300'}`} onClick={() => navigate('/manager')}>Manager</button>
          <button className={`rounded-md py-1.5 font-semibold ${persona === 'employee' ? 'bg-white text-slate-900' : 'text-slate-300'}`} onClick={() => navigate('/employee/home')}>Employee</button>
        </div>
        <nav className="mt-4 flex-1 space-y-1 overflow-y-auto px-3 pb-4" aria-label="Primary">
          {nav.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => `flex items-center gap-2 rounded-lg px-3 py-2 text-sm ${isActive ? 'bg-white/10 text-white' : 'text-slate-300 hover:bg-white/5'}`}>
                <Icon size={16} />
                {item.label}
              </NavLink>
            );
          })}
        </nav>
        <div className="border-t border-white/10 p-3">
          <div className="px-2 text-sm font-semibold">{persona === 'manager' ? state.managerActor : active?.employee.name}</div>
          <div className="px-2 text-xs text-slate-400">{persona === 'manager' ? 'L&D Manager' : active?.roleName}</div>
          <button className="mt-3 flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm text-slate-300 hover:bg-white/5" onClick={() => setResetOpen(true)}>
            <RotateCcw size={15} /> Reset sample data
          </button>
          <p className="px-2 pt-2 text-[11px] leading-4 text-slate-500">Sample people. Simulated voice. No live model and no external system.</p>
        </div>
      </aside>

      <div className="lg:pl-[260px]">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-[#e6eaf0] bg-white/90 px-4 py-3 backdrop-blur">
          <button className="rounded-lg p-2 lg:hidden" aria-label="Open menu" onClick={() => setOpen(true)}><Menu size={18} /></button>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold">{PRODUCT.name}</div>
            <div className="truncate text-xs text-slate-500">Demo date {formatDate(state.demoToday)} · {PRODUCT.line}</div>
          </div>
          {persona === 'employee' && (
            <label className="hidden text-xs text-slate-500 sm:block">
              Viewing
              <select className="ml-2 rounded-lg border border-[#d7dee8] bg-white px-2 py-1.5 text-sm text-ink" value={state.activeEmployeeId} onChange={(event) => dispatch({ type: 'set-active', id: event.target.value })}>
                {state.employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.name}</option>)}
              </select>
            </label>
          )}
          <div className="relative">
            <button className="relative rounded-lg p-2 hover:bg-slate-100" aria-label="Notifications" onClick={() => { setBell((value) => !value); dispatch({ type: 'read-notifications', persona, employeeId: state.activeEmployeeId }); }}>
              <Bell size={18} />
              {unread > 0 && <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[10px] font-bold text-white">{unread}</span>}
            </button>
            {bell && (
              <div className="absolute right-0 z-30 mt-2 w-80 rounded-xl border border-[#e6eaf0] bg-white p-3 shadow-xl">
                <div className="mb-2 text-sm font-semibold">Notifications</div>
                <div className="max-h-80 space-y-2 overflow-auto">
                  {notes.length === 0 && <p className="text-sm text-slate-500">Nothing new.</p>}
                  {notes.slice(0, 8).map((item) => (
                    <button key={item.id} className="block w-full rounded-lg bg-slate-50 p-2 text-left" onClick={() => { setBell(false); navigate(item.href); }}>
                      <div className="text-sm font-semibold">{item.title}</div>
                      <div className="text-xs text-slate-500">{item.body}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </header>
        <main className="mx-auto max-w-[1240px] px-4 py-5 sm:px-6">
          <Outlet />
        </main>
      </div>

      <div className="pointer-events-none fixed bottom-4 right-4 z-50 grid gap-2">
        {state.toasts.map((item) => (
          <div key={item.id} className="pointer-events-auto max-w-sm rounded-xl bg-navy px-4 py-3 text-sm text-white shadow-lg">{item.text}</div>
        ))}
      </div>

      <Modal open={resetOpen} title="Reset sample data?" onClose={() => setResetOpen(false)}>
        <p className="text-sm text-slate-600">This restores the original illustrative cohort and removes voice sessions, decisions and new hires stored in this browser.</p>
        <div className="mt-4 flex justify-end gap-2">
          <Button kind="secondary" onClick={() => setResetOpen(false)}>Cancel</Button>
          <Button onClick={() => { dispatch({ type: 'reset' }); setResetOpen(false); navigate('/manager'); }}>Reset</Button>
        </div>
      </Modal>
      <button className="sr-only" onClick={() => setOpen(false)}><X /></button>
    </div>
  );
}
