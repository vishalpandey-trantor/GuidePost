import { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Button, Card, Empty, Field, Kpi, Page, Pill, inputClass } from '../../components/ui';
import { useGuidepost } from '../../state/store';
import { buildReport, timelineFor } from '../../services/derive';
import { channelLabel, heatTone } from '../../services/scoring';
import { addDays, formatDate, outcomeLabel, pct } from '../../utils/format';
import type { CheckIn, CreateEmployeeInput, ReadinessOutcome, Track } from '../../models/types';

const TONE = { good: 'good', warn: 'warn', bad: 'bad', info: 'info', neutral: 'neutral' } as const;

export function CommandPage() {
  const { kpis, snaps, attention, upcoming } = useGuidepost();
  return (
    <Page title="Command Centre" description="Every number is calculated from the people in this browser. Sample data, not a live workforce." actions={<Button to="/employee/voice/technical-tutor">Open mock voice demo</Button>}>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="In onboarding" value={String(kpis.total)} hint="Excludes people already closed" />
        <Kpi label="Active journeys" value={String(kpis.active)} />
        <Kpi label="On track" value={String(kpis.onTrack)} tone="good" />
        <Kpi label="At risk" value={String(kpis.atRisk)} tone="bad" />
        <Kpi label="Need a decision" value={String(kpis.needsIntervention)} hint="Open risk items not yet actioned" />
        <Kpi label="Ready to assess" value={String(kpis.readyForAssessment)} />
        <Kpi label="Awaiting approval" value={String(kpis.awaitingApproval)} />
        <Kpi label="Avg progress" value={pct(kpis.avgProgress)} hint={`Attainment ${pct(kpis.avgAttainment)} · time to ready ${kpis.avgTimeToReadiness ?? '—'}d`} />
      </div>
      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        <Card title="Attention">
          <div className="space-y-2">
            {attention.slice(0, 6).map((item) => (
              <Link key={`${item.employeeId}-${item.title}`} to={item.href} className="block rounded-xl border border-[#eef1f6] p-3 hover:border-orange-200">
                <div className="flex justify-between gap-2"><b>{item.name}</b><Pill tone={item.tone}>{item.title}</Pill></div>
                <p className="text-sm text-slate-500">{item.detail}</p>
              </Link>
            ))}
          </div>
        </Card>
        <Card title="Upcoming">
          {upcoming.map((item) => (
            <Link key={`${item.who}-${item.title}-${item.when}`} to={item.href} className="flex justify-between gap-3 border-b border-slate-100 py-2 text-sm last:border-0">
              <span><b>{item.who}</b> · {item.title}</span><span className="text-slate-500">{formatDate(item.when)}</span>
            </Link>
          ))}
        </Card>
      </div>
      <div className="table-wrap mt-4 rounded-2xl border border-[#e6eaf0] bg-white">
        <table>
          <thead><tr><th>Employee</th><th>Role</th><th>Product</th><th>Start</th><th>Target</th><th>Day</th><th>Progress</th><th>Attainment</th><th>Status</th><th>Next</th></tr></thead>
          <tbody>
            {snaps.map((item) => (
              <tr key={item.employee.id}>
                <td><Link className="font-semibold text-orange-700" to={`/manager/learners/${item.employee.id}`}>{item.employee.name}</Link></td>
                <td>{item.roleName}</td>
                <td>{item.productName}</td>
                <td>{formatDate(item.employee.joiningDate)}</td>
                <td>{formatDate(item.targetDate)}</td>
                <td>{item.day}</td>
                <td>{item.progress}%</td>
                <td>{pct(item.attainment)}</td>
                <td><Pill tone={TONE[item.statusTone]}>{item.status}</Pill></td>
                <td>{item.next.title}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Page>
  );
}

export function OnboardingPage() {
  const { state, dispatch } = useGuidepost();
  const [params] = useSearchParams();
  const demo = params.get('demo') === 'alex';
  const [step, setStep] = useState(0);
  const [done, setDone] = useState('');
  const [form, setForm] = useState<CreateEmployeeInput>({
    name: demo ? 'Alex Morgan' : '',
    email: demo ? 'alex.morgan@example.com' : '',
    employeeCode: demo ? 'EMP-3048' : '',
    joiningDate: state.demoToday,
    department: 'Professional Services',
    designation: 'Solutions Consultant',
    managerId: 'person-meera',
    buddyId: 'person-samir',
    roleId: 'role-sc',
    productId: 'prod-pa',
    experienceLevel: 'Some networking, new to the product',
    specialization: 'Branch connectivity',
    previousExperience: 'Has explained network designs. Has not owned this product.',
    learningPreferences: 'Short lessons and a voice explanation before a lab.',
    targetDurationDays: state.defaultDuration,
    tracks: { technical: true, process: true, tools: true },
    checkInFrequency: 'weekly',
    customExpectations: ['Can explain a branch flow without a script.'],
    competencyOverrides: [],
  });
  const framework = state.competencies.filter((item) => item.roleId === form.roleId && item.productId === form.productId);
  function override(id: string, patch: { targetScore?: number; mandatory?: boolean }) {
    setForm((current) => {
      const existing = current.competencyOverrides.find((item) => item.competencyId === id);
      const base = framework.find((item) => item.id === id)!;
      const next = { competencyId: id, targetScore: existing?.targetScore ?? base.targetScore, mandatory: existing?.mandatory ?? base.mandatory, ...patch };
      return { ...current, competencyOverrides: [...current.competencyOverrides.filter((item) => item.competencyId !== id), next] };
    });
  }
  function value(id: string) {
    const base = framework.find((item) => item.id === id)!;
    const existing = form.competencyOverrides.find((item) => item.competencyId === id);
    return { target: existing?.targetScore ?? base.targetScore, mandatory: existing?.mandatory ?? base.mandatory };
  }
  function create() {
    dispatch({ type: 'create-employee', input: form });
    setDone(form.name);
  }
  const titles = ['Employee', 'Role and product', 'Competencies', 'Tracks', 'Buddy', 'Create'];
  return (
    <Page title="Start onboarding" description="Creates a person, a competency snapshot and a baseline task. The learning plan stays a draft until you approve it after the assessment.">
      <div className="mb-3 flex flex-wrap gap-2">{titles.map((title, index) => <button key={title} className={`rounded-full px-3 py-1 text-sm ${step === index ? 'bg-navy text-white' : 'bg-white'}`} onClick={() => setStep(index)}>{index + 1}. {title}</button>)}</div>
      <Card>
        {step === 0 && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Name"><input className={inputClass} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></Field>
            <Field label="Email"><input className={inputClass} value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} /></Field>
            <Field label="Employee ID"><input className={inputClass} value={form.employeeCode} onChange={(event) => setForm({ ...form, employeeCode: event.target.value })} /></Field>
            <Field label="Joining date"><input className={inputClass} type="date" value={form.joiningDate} onChange={(event) => setForm({ ...form, joiningDate: event.target.value })} /></Field>
            <Field label="Department"><input className={inputClass} value={form.department} onChange={(event) => setForm({ ...form, department: event.target.value })} /></Field>
            <Field label="Designation"><input className={inputClass} value={form.designation} onChange={(event) => setForm({ ...form, designation: event.target.value })} /></Field>
          </div>
        )}
        {step === 1 && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Role"><select className={inputClass} value={form.roleId} onChange={(event) => setForm({ ...form, roleId: event.target.value, competencyOverrides: [] })}>{state.roles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}</select></Field>
            <Field label="Product"><select className={inputClass} value={form.productId} onChange={(event) => setForm({ ...form, productId: event.target.value, competencyOverrides: [] })}>{state.products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}</select></Field>
            <Field label="Experience"><input className={inputClass} value={form.experienceLevel} onChange={(event) => setForm({ ...form, experienceLevel: event.target.value })} /></Field>
            <Field label="Specialisation"><input className={inputClass} value={form.specialization} onChange={(event) => setForm({ ...form, specialization: event.target.value })} /></Field>
            <Field label="Target days"><input className={inputClass} type="number" min={20} max={90} value={form.targetDurationDays} onChange={(event) => setForm({ ...form, targetDurationDays: Number(event.target.value) })} /></Field>
          </div>
        )}
        {step === 2 && (
          <div className="max-h-96 space-y-2 overflow-auto">
            {framework.map((comp) => {
              const current = value(comp.id);
              return (
                <div key={comp.id} className="grid items-center gap-2 border-b border-slate-100 py-2 sm:grid-cols-[1fr_90px_110px]">
                  <div><b>{comp.name}</b><div className="text-xs text-slate-500">{comp.track} · {comp.description}</div></div>
                  <input className={inputClass} type="number" min={50} max={95} value={current.target} onChange={(event) => override(comp.id, { targetScore: Number(event.target.value) })} />
                  <label className="text-sm"><input type="checkbox" checked={current.mandatory} onChange={(event) => override(comp.id, { mandatory: event.target.checked })} /> Mandatory</label>
                </div>
              );
            })}
          </div>
        )}
        {step === 3 && (
          <div className="space-y-2">
            {(['technical', 'process', 'tools'] as Track[]).map((track) => (
              <label key={track} className="flex gap-2 text-sm"><input type="checkbox" checked={form.tracks[track]} onChange={(event) => setForm({ ...form, tracks: { ...form.tracks, [track]: event.target.checked } })} /> Enable {track}</label>
            ))}
          </div>
        )}
        {step === 4 && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Manager"><select className={inputClass} value={form.managerId} onChange={(event) => setForm({ ...form, managerId: event.target.value })}>{state.people.filter((person) => person.kind === 'manager').map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}</select></Field>
            <Field label="Buddy"><select className={inputClass} value={form.buddyId} onChange={(event) => setForm({ ...form, buddyId: event.target.value })}>{state.people.filter((person) => person.kind === 'buddy').map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}</select></Field>
            <Field label="Check-in"><select className={inputClass} value={form.checkInFrequency} onChange={(event) => setForm({ ...form, checkInFrequency: event.target.value as CheckIn })}><option value="weekly">Weekly</option><option value="biweekly">Every two weeks</option></select></Field>
          </div>
        )}
        {step === 5 && (
          <div className="text-sm">
            <p><b>{form.name || 'Name required'}</b> · {form.employeeCode} · {form.email}</p>
            <p className="text-slate-500">{state.roles.find((role) => role.id === form.roleId)?.name} · {state.products.find((product) => product.id === form.productId)?.name} · {form.targetDurationDays} days</p>
            <p className="mt-2">{framework.length} competencies will be copied onto this journey. Baseline comes next, in the employee experience.</p>
            {done && <p className="mt-3 rounded-lg bg-emerald-50 p-3">{done} is available in the employee switcher. The voice practice and baseline use the same record.</p>}
          </div>
        )}
        <div className="mt-4 flex justify-between">
          <Button kind="secondary" disabled={step === 0} onClick={() => setStep((value) => value - 1)}>Back</Button>
          {step < 5 ? <Button disabled={step === 0 && (!form.name.trim() || !form.email.includes('@') || !form.employeeCode.trim())} onClick={() => setStep((value) => value + 1)}>Continue</Button> : <Button disabled={!form.name.trim()} onClick={create}>Create journey</Button>}
        </div>
      </Card>
    </Page>
  );
}

export function PlansPage() {
  const { snaps, dispatch } = useGuidepost();
  const { employeeId } = useParams();
  const selected = snaps.find((item) => item.employee.id === (employeeId || item.employee.id) && item.plan) ?? snaps.find((item) => item.plan);
  const [note, setNote] = useState('Please add more routing practice before approval.');
  if (!selected) return <Page title="Learning plans"><Empty title="No plans" body="Plans appear after a baseline." /></Page>;
  return (
    <Page title="Learning plans" description="A plan stays a draft until you approve it. Completed activities are kept if you regenerate.">
      <div className="mb-3 flex flex-wrap gap-2">{snaps.filter((item) => item.plan).map((item) => <Link key={item.employee.id} className={`rounded-full px-3 py-1 text-sm ${item.employee.id === selected.employee.id ? 'bg-navy text-white' : 'bg-white'}`} to={`/manager/plans/${item.employee.id}`}>{item.employee.name}</Link>)}</div>
      <Card title={`${selected.employee.name}`} subtitle={selected.plan?.status.replaceAll('_', ' ')} action={<Pill>{selected.activities.length} activities</Pill>}>
        {selected.activities.map((activity) => (
          <div key={activity.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 py-2 text-sm">
            <span>{activity.template.title}</span>
            <span className="flex items-center gap-2">
              <select className="rounded border px-2 py-1" value={activity.priority} onChange={(event) => dispatch({ type: 'set-priority', activityId: activity.id, priority: event.target.value as 'high' | 'medium' | 'low' })}>
                <option value="high">high</option><option value="medium">medium</option><option value="low">low</option>
              </select>
              <Pill>{activity.status.replace('_', ' ')}</Pill>
            </span>
          </div>
        ))}
        <div className="mt-3 flex flex-wrap gap-2">
          <Button onClick={() => dispatch({ type: 'approve-plan', employeeId: selected.employee.id })}>Approve plan</Button>
          <Button kind="secondary" onClick={() => dispatch({ type: 'regenerate', employeeId: selected.employee.id })}>Regenerate from evidence</Button>
        </div>
        <div className="mt-3 flex gap-2">
          <input className={inputClass} value={note} onChange={(event) => setNote(event.target.value)} />
          <Button kind="secondary" onClick={() => dispatch({ type: 'return-plan', employeeId: selected.employee.id, note })}>Return</Button>
        </div>
      </Card>
    </Page>
  );
}

export function CohortPage() {
  const { snaps, state } = useGuidepost();
  const [role, setRole] = useState('all');
  const [status, setStatus] = useState('all');
  const rows = snaps.filter((item) => (role === 'all' || item.employee.roleId === role) && (status === 'all' || item.status === status));
  const keys = ['routing', 'architecture', 'policy', 'troubleshooting', 'explanation', 'time'];
  return (
    <Page title="Cohort" description="Comparison uses the same scores as the individual record. Filters do not change the Command Centre totals.">
      <div className="mb-3 flex flex-wrap gap-2">
        <select className={inputClass} value={role} onChange={(event) => setRole(event.target.value)}><option value="all">All roles</option>{state.roles.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
        <select className={inputClass} value={status} onChange={(event) => setStatus(event.target.value)}><option value="all">All statuses</option>{Array.from(new Set(snaps.map((item) => item.status))).map((item) => <option key={item}>{item}</option>)}</select>
      </div>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Shown" value={String(rows.length)} />
        <Kpi label="At risk" value={String(rows.filter((item) => item.flags.atRisk).length)} tone="bad" />
        <Kpi label="Avg progress" value={pct(rows.length ? Math.round(rows.reduce((sum, item) => sum + item.progress, 0) / rows.length) : null)} />
        <Kpi label="Ready or waiting" value={String(rows.filter((item) => item.flags.awaitingApproval || item.flags.readyForAssessment).length)} />
      </div>
      <Card title="Competency heatmap" subtitle="Colour is current score against that person’s target. Grey means not assessed.">
        <div className="table-wrap">
          <table>
            <thead><tr><th>Employee</th>{keys.map((key) => <th key={key}>{key}</th>)}</tr></thead>
            <tbody>
              {rows.map((item) => (
                <tr key={item.employee.id}>
                  <td><Link to={`/manager/learners/${item.employee.id}`}>{item.employee.name}</Link></td>
                  {keys.map((key) => {
                    const view = item.views.find((entry) => entry.key === key);
                    return <td key={key}><span className={`inline-block rounded px-2 py-1 text-xs font-semibold ${view ? heatTone(view.current, view.target) : 'bg-slate-100'}`}>{view ? pct(view.current) : '—'}</span></td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </Page>
  );
}

export function LearnerPage() {
  const { employeeId } = useParams();
  const { snaps, state, dispatch } = useGuidepost();
  const selected = snaps.find((item) => item.employee.id === employeeId) ?? snaps[0];
  const [note, setNote] = useState('');
  const [scores, setScores] = useState<Record<string, number>>({});
  const events = useMemo(() => selected ? timelineFor(state, selected.employee.id) : [], [state, selected]);
  if (!selected) return null;
  return (
    <Page title={selected.employee.name} description={`${selected.roleName} · ${selected.productName} · Day ${selected.day} · Buddy ${selected.buddyName}`} actions={<Button to={`/manager/readiness/${selected.employee.id}`}>Readiness</Button>}>
      <div className="mb-3 flex flex-wrap gap-2">{snaps.map((item) => <Link key={item.employee.id} className={`rounded-full px-3 py-1 text-sm ${item.employee.id === selected.employee.id ? 'bg-navy text-white' : 'bg-white'}`} to={`/manager/learners/${item.employee.id}`}>{item.employee.name}</Link>)}</div>
      <div className="grid gap-3 lg:grid-cols-2">
        <Card title="Competencies">
          {selected.views.filter((view) => view.enabled).map((view) => (
            <div key={view.competencyId} className="border-b border-slate-100 py-2 text-sm">
              <div className="flex justify-between"><b>{view.name}</b><span>{pct(view.current)} / {view.target}%</span></div>
              <div className="text-xs text-slate-500">Baseline {pct(view.baseline)} · {view.present.map(channelLabel).join(', ') || 'no evidence'}</div>
              <div className="mt-1 flex gap-2">
                <input className="w-20 rounded border px-2 py-1" type="number" min={0} max={100} value={scores[view.competencyId] ?? view.current ?? 80} onChange={(event) => setScores((prev) => ({ ...prev, [view.competencyId]: Number(event.target.value) }))} />
                <Button kind="secondary" onClick={() => dispatch({ type: 'validate', employeeId: selected.employee.id, competencyId: view.competencyId, score: scores[view.competencyId] ?? view.current ?? 80 })}>Record my validation</Button>
              </div>
            </div>
          ))}
        </Card>
        <div className="space-y-3">
          <Card title="Timeline">
            {events.slice(0, 8).map((event) => <p key={event.at + event.title} className="border-b border-slate-100 py-2 text-sm"><b>{event.title}.</b> {event.detail}</p>)}
            {events.length === 0 && <p className="text-sm text-slate-500">No history yet.</p>}
          </Card>
          <Card title="Voice sessions">
            {state.sessions.filter((session) => session.employeeId === selected.employee.id && session.agentType !== 'virtual-learning-manager').map((session) => (
              <p key={session.id} className="border-b border-slate-100 py-2 text-sm"><b>{session.agentType}</b> · {session.score ?? '—'}% · {session.outcome}</p>
            ))}
            {state.sessions.filter((session) => session.employeeId === selected.employee.id && session.agentType !== 'virtual-learning-manager').length === 0 && <p className="text-sm text-slate-500">No voice session saved yet.</p>}
          </Card>
          <Card title="Feedback">
            <textarea className={inputClass} value={note} onChange={(event) => setNote(event.target.value)} placeholder="A note the employee will see" />
            <div className="mt-2 flex flex-wrap gap-2">
              <Button onClick={() => { dispatch({ type: 'feedback', employeeId: selected.employee.id, text: note }); setNote(''); }}>Save feedback</Button>
              <Button kind="secondary" onClick={() => dispatch({ type: 'support', employeeId: selected.employee.id, message: 'Manager scheduled a check-in.' })}>Schedule a check-in</Button>
            </div>
          </Card>
        </div>
      </div>
    </Page>
  );
}

export function InterventionsPage() {
  const { interventions, dispatch } = useGuidepost();
  const [tab, setTab] = useState<'open' | 'accepted' | 'dismissed'>('open');
  const [notes, setNotes] = useState<Record<string, string>>({});
  const rows = interventions.filter((item) => tab === 'open' ? item.status === 'open' : tab === 'accepted' ? item.status === 'accepted' || item.status === 'modified' : item.status === 'dismissed');
  return (
    <Page title="Intervention centre" description="Recommendations are generated from the records on this page’s cohort. Accept, edit or dismiss them. They are not a live model.">
      <div className="mb-3 flex gap-2">{(['open', 'accepted', 'dismissed'] as const).map((item) => <button key={item} className={`rounded-full px-3 py-1 text-sm ${tab === item ? 'bg-navy text-white' : 'bg-white'}`} onClick={() => setTab(item)}>{item}</button>)}</div>
      <div className="grid gap-3">
        {rows.map((item) => (
          <Card key={item.key} title={item.title} subtitle={item.employeeName} action={<Pill tone={item.severity === 'risk' ? 'bad' : item.severity === 'positive' ? 'info' : 'warn'}>{item.priority}</Pill>}>
            <p className="text-sm"><b>Evidence.</b> {item.evidence}</p>
            <p className="mt-1 text-sm"><b>Suggestion.</b> {item.modifiedText || item.recommendation}</p>
            <p className="mt-1 text-xs text-slate-500">Suggested owner: {item.owner}</p>
            {tab === 'open' && (
              <div className="mt-3 grid gap-2">
                <textarea className={inputClass} value={notes[item.key] ?? item.recommendation} onChange={(event) => setNotes((prev) => ({ ...prev, [item.key]: event.target.value }))} />
                <div className="flex flex-wrap gap-2">
                  <Button onClick={() => dispatch({ type: 'intervention', key: item.key, employeeId: item.employeeId, status: 'accepted', recommendation: notes[item.key] ?? item.recommendation, templateId: item.templateId })}>Accept</Button>
                  <Button kind="secondary" onClick={() => dispatch({ type: 'intervention', key: item.key, employeeId: item.employeeId, status: 'modified', recommendation: notes[item.key] ?? item.recommendation, note: 'Edited before assignment' })}>Save edit and assign</Button>
                  <Button kind="danger" onClick={() => dispatch({ type: 'intervention', key: item.key, employeeId: item.employeeId, status: 'dismissed', note: notes[item.key] || 'Not needed right now' })}>Dismiss</Button>
                </div>
              </div>
            )}
          </Card>
        ))}
        {rows.length === 0 && <Empty title="Nothing in this tab" body="Open items appear when the records show inactivity, repeated low scores, or someone ready for review." />}
      </div>
    </Page>
  );
}

export function ReportsPage() {
  const { state, snaps } = useGuidepost();
  const [from, setFrom] = useState(addDays(state.demoToday, -14));
  const [to, setTo] = useState(state.demoToday);
  const [who, setWho] = useState('all');
  const report = buildReport(state, snaps, from, to, who);
  return (
    <Page title="Progress report" description="Built from local records for the dates you choose. Nothing is emailed.">
      <div className="mb-3 grid gap-2 sm:grid-cols-3">
        <input className={inputClass} type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
        <input className={inputClass} type="date" value={to} onChange={(event) => setTo(event.target.value)} />
        <select className={inputClass} value={who} onChange={(event) => setWho(event.target.value)}><option value="all">Whole cohort</option>{snaps.map((item) => <option key={item.employee.id} value={item.employee.id}>{item.employee.name}</option>)}</select>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="People" value={String(report.employees)} />
        <Kpi label="Progress" value={pct(report.progress)} />
        <Kpi label="Technical" value={pct(report.tracks.technical)} hint={`Process ${pct(report.tracks.process)} · Tools ${pct(report.tracks.tools)}`} />
        <Kpi label="Attainment" value={pct(report.attainment)} />
      </div>
      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        <Card title="Completed in range">{report.completed.map((item) => <p key={item.title + item.who} className="border-b border-slate-100 py-2 text-sm">{item.who} · {item.title}</p>)}{report.completed.length === 0 && <p className="text-sm text-slate-500">No completions in these dates.</p>}</Card>
        <Card title="Assessments">{report.assessments.map((item) => <p key={item.title + item.when} className="border-b border-slate-100 py-2 text-sm">{item.who} · {item.title} · {item.score}%</p>)}{report.assessments.length === 0 && <p className="text-sm text-slate-500">No assessments in these dates.</p>}</Card>
        <Card title="Missed activities">{report.missed.map((item) => <p key={item.who + item.title} className="py-1 text-sm">{item.who} · {item.title}</p>)}</Card>
        <Card title="Risks and feedback">{report.risks.map((item) => <p key={item.who + item.title} className="py-1 text-sm">{item.who}: {item.title}</p>)}{report.feedback.map((item) => <p key={item.when + item.text} className="py-1 text-sm">{item.author} on {item.who}: {item.text}</p>)}</Card>
      </div>
    </Page>
  );
}

export function ReadinessPage() {
  const { employeeId } = useParams();
  const { snaps, state, dispatch } = useGuidepost();
  const queue = snaps.filter((item) => item.employee.phase !== 'baseline_pending');
  const selected = queue.find((item) => item.employee.id === employeeId) ?? queue.find((item) => item.flags.awaitingApproval) ?? queue[0];
  const [decision, setDecision] = useState<ReadinessOutcome>('ready_with_conditions');
  const [note, setNote] = useState('Approved with a buddy shadow on the first customer call.');
  if (!selected) return null;
  const saved = state.readiness.find((item) => item.employeeId === selected.employee.id);
  return (
    <Page title="Readiness and approval" description="Guidepost recommends. You decide. The note is stored with the audit entry.">
      <div className="mb-3 flex flex-wrap gap-2">{queue.map((item) => <Link key={item.employee.id} className={`rounded-full px-3 py-1 text-sm ${item.employee.id === selected.employee.id ? 'bg-navy text-white' : 'bg-white'}`} to={`/manager/readiness/${item.employee.id}`}>{item.employee.name}</Link>)}</div>
      <div className="grid gap-3 lg:grid-cols-2">
        <Card title={outcomeLabel(selected.readiness.outcome)} subtitle={`${selected.employee.name} · attainment ${pct(selected.attainment)}`}>
          <ul className="list-disc pl-4 text-sm text-slate-600">{selected.readiness.reasons.map((reason) => <li key={reason}>{reason}</li>)}</ul>
          <p className="mt-2 text-sm">Met: {selected.readiness.met.join(', ') || 'none yet'}.</p>
          <p className="text-sm">Thin or missing: {[...selected.readiness.thin, ...selected.readiness.unassessed].join(', ') || 'none'}.</p>
        </Card>
        <Card title="Your decision">
          {saved?.managerDecision && <p className="mb-2 text-sm">Current decision: <b>{outcomeLabel(saved.managerDecision)}</b>. {saved.note}</p>}
          <select className={inputClass} value={decision} onChange={(event) => setDecision(event.target.value as ReadinessOutcome)}>
            <option value="ready">Ready</option>
            <option value="ready_with_conditions">Ready with conditions</option>
            <option value="further_development">Further development required</option>
            <option value="not_yet_ready">Not yet ready</option>
          </select>
          <textarea className={`${inputClass} mt-2`} value={note} onChange={(event) => setNote(event.target.value)} />
          <div className="mt-2"><Button onClick={() => dispatch({ type: 'decision', employeeId: selected.employee.id, decision, recommendation: selected.readiness.outcome, note, reasons: selected.readiness.reasons })}>Record decision</Button></div>
        </Card>
      </div>
    </Page>
  );
}

export function ConfigPage() {
  const { state, dispatch } = useGuidepost();
  const [weights, setWeights] = useState(state.weights);
  const [role, setRole] = useState('role-sc');
  const [product, setProduct] = useState('prod-pa');
  const sum = Object.values(weights).reduce((total, value) => total + value, 0);
  const rows = state.competencies.filter((item) => item.roleId === role && item.productId === product);
  return (
    <Page title="Configuration" description="Targets and weights apply to the calculations immediately. This does not connect to another product." actions={<Button to="/manager/onboarding?demo=alex" kind="secondary">Create Alex Morgan</Button>}>
      <Card title="Evidence weights" subtitle={`Must total 100. Currently ${sum}.`}>
        <div className="grid gap-2 sm:grid-cols-5">
          {(Object.keys(weights) as (keyof typeof weights)[]).map((key) => (
            <Field key={key} label={key}><input className={inputClass} type="number" min={0} max={100} value={weights[key]} onChange={(event) => setWeights({ ...weights, [key]: Number(event.target.value) })} /></Field>
          ))}
        </div>
        <div className="mt-3"><Button disabled={sum !== 100} onClick={() => dispatch({ type: 'weights', weights })}>Save weights</Button></div>
      </Card>
      <Card className="mt-4" title="Framework">
        <div className="mb-3 flex gap-2">
          <select className={inputClass} value={role} onChange={(event) => setRole(event.target.value)}>{state.roles.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
          <select className={inputClass} value={product} onChange={(event) => setProduct(event.target.value)}>{state.products.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
        </div>
        {rows.map((comp) => <p key={comp.id} className="border-b border-slate-100 py-2 text-sm"><b>{comp.name}</b> · target {comp.targetScore}% · {comp.mandatory ? 'mandatory' : 'optional'} · {comp.track}</p>)}
      </Card>
    </Page>
  );
}
