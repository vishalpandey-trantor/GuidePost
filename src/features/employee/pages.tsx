import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { QUESTIONS } from '../../data/questions';
import { Button, Card, Empty, Field, Kpi, Page, Pill, Ring, inputClass } from '../../components/ui';
import { useGuidepost } from '../../state/store';
import { assistantReply } from '../../services/agents';
import { toAgentContext } from '../../services/derive';
import { formatDate, outcomeLabel, pct } from '../../utils/format';
import type { ActivityView } from '../../services/derive';

export function HomePage() {
  const { snap } = useGuidepost();
  const active = snap();
  if (!active) return null;
  const first = active.employee.phase === 'baseline_pending';
  return (
    <Page title={first ? `Welcome, ${active.employee.name.split(' ')[0]}` : `Hello, ${active.employee.name.split(' ')[0]}`} description={`${active.roleName} · ${active.productName} · Day ${active.day} of ${active.employee.targetDurationDays}`}>
      <div className="rounded-3xl bg-navy p-6 text-white">
        <Pill tone="warn">Illustrative journey</Pill>
        <h2 className="mt-3 max-w-2xl text-3xl font-semibold">Guidepost adapts the work to what you can already show, not to a fixed 45-day calendar.</h2>
        <p className="mt-3 max-w-2xl text-sm text-slate-300">Your manager is {active.managerName}. Your buddy is {active.buddyName}. The voice coach can talk a gap through with you. It does not replace either of them, and it cannot sign you off.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {['Technical', 'Process', 'Tools'].map((track) => (
            <div key={track} className="rounded-xl bg-white/10 p-3 text-sm">{track}<div className="text-slate-300">One of three tracks on this journey.</div></div>
          ))}
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          <Button to={first ? '/employee/profile' : active.next.to}>{first ? 'Start my onboarding' : 'Continue'}</Button>
          <Button kind="secondary" to="/employee/voice/technical-tutor">Start mock voice session</Button>
        </div>
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-3">
        <Card title="Next step"><p className="text-sm font-semibold">{active.next.title}</p><p className="mt-1 text-sm text-slate-500">{active.next.reason}</p></Card>
        <Card title="Readiness"><p className="text-sm">{outcomeLabel(active.readiness.outcome)}</p><p className="mt-1 text-sm text-slate-500">{active.readiness.reasons[0]}</p></Card>
        <Card title="Buddy"><p className="text-sm">{active.buddyName} · {active.employee.checkInFrequency} check-in</p><p className="mt-1 text-sm text-slate-500">Joined {formatDate(active.employee.joiningDate)}. Target {formatDate(active.targetDate)}.</p></Card>
      </div>
    </Page>
  );
}

export function JourneyPage() {
  const { snap, dispatch } = useGuidepost();
  const navigate = useNavigate();
  const active = snap();
  const [help, setHelp] = useState('');
  if (!active) return null;
  return (
    <Page title="My journey" description={`Day ${active.day} of ${active.employee.targetDurationDays}. Target ${formatDate(active.targetDate)}. Status: ${active.status}.`}>
      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Progress" value={pct(active.progress)} hint={`Expected pace about ${active.expected}%`} />
        <Kpi label="Competency" value={pct(active.attainment)} hint="Assessed mandatory items only" />
        <Kpi label="Technical" value={pct(active.trackProgress.technical)} />
        <Kpi label="Process / tools" value={`${pct(active.trackProgress.process)} · ${pct(active.trackProgress.tools)}`} />
      </div>
      <Card title="Where you are" subtitle="Phases scale with the target duration. A missed phase is a date that passed without the work, not a judgement.">
        <ol className="grid gap-2 md:grid-cols-3 xl:grid-cols-6">
          {active.phases.map((phase) => (
            <li key={phase.id} className="rounded-xl border border-[#e6eaf0] p-3">
              <div className="text-xs text-slate-500">Days {phase.start}–{phase.end}</div>
              <div className="font-semibold">{phase.title}</div>
              <div className="text-xs text-slate-500">{phase.focus}</div>
              <div className="mt-2"><Pill tone={phase.status === 'done' ? 'good' : phase.status === 'missed' ? 'bad' : phase.status === 'current' ? 'info' : 'neutral'}>{phase.status}</Pill></div>
            </li>
          ))}
        </ol>
      </Card>
      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        <Card title="Do this next" action={<Button onClick={() => { if (active.next.activityId) dispatch({ type: 'start-activity', activityId: active.next.activityId }); navigate(active.next.to); }}>Open</Button>}>
          <p className="font-semibold">{active.next.title}</p>
          <p className="mt-1 text-sm text-slate-500">{active.next.reason}</p>
        </Card>
        <Card title="Ask for support">
          <textarea className={inputClass} value={help} onChange={(event) => setHelp(event.target.value)} placeholder={`A note for ${active.buddyName} or ${active.managerName}`} />
          <div className="mt-2"><Button onClick={() => { dispatch({ type: 'support', employeeId: active.employee.id, message: help || 'Please check in with me.' }); setHelp(''); }}>Request support</Button></div>
        </Card>
      </div>
    </Page>
  );
}

export function CompetenciesPage() {
  const { snap } = useGuidepost();
  const active = snap();
  const [track, setTrack] = useState<'all' | 'technical' | 'process' | 'tools'>('all');
  if (!active) return null;
  const rows = active.views.filter((view) => view.enabled && (track === 'all' || view.track === track));
  return (
    <Page title="My competencies" description="Self-report is stored separately from assessed evidence. A missing score is unknown, not zero.">
      <div className="mb-3 flex gap-2">
        {(['all', 'technical', 'process', 'tools'] as const).map((item) => <button key={item} className={`rounded-full px-3 py-1 text-sm ${track === item ? 'bg-navy text-white' : 'bg-white'}`} onClick={() => setTrack(item)}>{item}</button>)}
      </div>
      <div className="grid gap-3">
        {rows.map((view) => (
          <Card key={view.competencyId}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="font-semibold">{view.name}</h2>
                <p className="text-sm text-slate-500">{view.description}</p>
              </div>
              <Pill tone={view.gap != null && view.gap <= 0 ? 'good' : view.gap != null && view.gap >= 15 ? 'bad' : 'warn'}>{view.mandatory ? 'Mandatory' : 'Optional'}</Pill>
            </div>
            <div className="mt-3 grid gap-2 text-sm sm:grid-cols-4">
              <div>Baseline <b>{pct(view.baseline)}</b></div>
              <div>Current <b>{pct(view.current)}</b></div>
              <div>Target <b>{view.target}%</b></div>
              <div>Gap <b>{view.gap == null ? '—' : `${view.gap} pts`}</b></div>
            </div>
            <div className="mt-2 h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-accent" style={{ width: `${Math.min(100, view.current ?? 0)}%` }} /></div>
            <p className="mt-2 text-xs text-slate-500">Evidence: {view.present.join(', ') || 'none yet'}. {view.selfReport != null ? `Self-reported ${view.selfReport}%.` : ''} {view.confidence != null ? `Confidence ${view.confidence}/5.` : ''}</p>
          </Card>
        ))}
      </div>
    </Page>
  );
}

export function PlanPage() {
  const { snap, dispatch } = useGuidepost();
  const navigate = useNavigate();
  const active = snap();
  if (!active) return null;
  const approved = active.plan?.status === 'approved';
  function open(activity: ActivityView) {
    if (!approved) return;
    dispatch({ type: 'start-activity', activityId: activity.id });
    navigate(activity.template.launch === 'session' ? `/employee/voice/${activity.template.agent}` : `/employee/library/${activity.template.id}`);
  }
  return (
    <Page title="Learning plan" description={active.plan ? `Status: ${active.plan.status.replaceAll('_', ' ')}. ${active.plan.returnNote ?? ''}` : 'The plan appears after the baseline.'}>
      {!approved && <div className="mb-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-950">This plan is a draft until your manager approves it. You can read it. You cannot complete it yet.</div>}
      {!active.activities.length && <Empty title="No plan yet" body="Finish the baseline assessment and your manager will review the draft." />}
      {(['technical', 'process', 'tools'] as const).map((track) => {
        const rows = active.activities.filter((activity) => activity.template.track === track);
        if (!rows.length) return null;
        return (
          <Card key={track} title={track} className="mb-3">
            {rows.map((activity) => (
              <div key={activity.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 py-3 last:border-0">
                <div>
                  <div className="font-semibold">{activity.template.title}</div>
                  <div className="text-xs text-slate-500">{activity.template.estimatedMinutes} min · {activity.priority} · day {activity.dueDay} · {activity.template.sample ? 'Sample' : ''}</div>
                </div>
                <div className="flex items-center gap-2">
                  <Pill tone={activity.status === 'completed' ? 'good' : activity.status === 'in_progress' ? 'info' : 'neutral'}>{activity.status.replace('_', ' ')}</Pill>
                  {activity.status !== 'completed' && <Button disabled={!approved} onClick={() => open(activity)}>{activity.template.launch === 'session' ? 'Start voice' : 'Open'}</Button>}
                </div>
              </div>
            ))}
          </Card>
        );
      })}
    </Page>
  );
}

export function LibraryPage() {
  const { snap, state } = useGuidepost();
  const active = snap();
  const [query, setQuery] = useState('');
  const [track, setTrack] = useState('all');
  const [kind, setKind] = useState('all');
  const rows = useMemo(() => state.templates.filter((item) => {
    if (!active) return false;
    if (item.productIds && !item.productIds.includes(active.employee.productId)) return false;
    if (track !== 'all' && item.track !== track) return false;
    if (kind !== 'all' && item.contentType !== kind) return false;
    const hay = `${item.title} ${item.description} ${item.keys.join(' ')}`.toLowerCase();
    return hay.includes(query.toLowerCase());
  }), [state.templates, active, track, kind, query]);
  if (!active) return null;
  return (
    <Page title="Learning library" description="Sample resources for this prototype. They are labelled as samples and are not official procedures.">
      <div className="mb-3 grid gap-2 sm:grid-cols-3">
        <input className={inputClass} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search sample content" />
        <select className={inputClass} value={track} onChange={(event) => setTrack(event.target.value)}><option value="all">All tracks</option><option value="technical">Technical</option><option value="process">Process</option><option value="tools">Tools</option></select>
        <select className={inputClass} value={kind} onChange={(event) => setKind(event.target.value)}><option value="all">All types</option>{['video', 'article', 'pdf', 'lesson', 'lab', 'scenario', 'knowledge_check'].map((item) => <option key={item}>{item}</option>)}</select>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {rows.map((item) => (
          <Card key={item.id} title={item.title} subtitle={`${item.contentType} · ${item.estimatedMinutes} min · ${item.difficulty}`} action={<Pill>Sample</Pill>}>
            <p className="text-sm text-slate-600">{item.description}</p>
            <div className="mt-3"><Button to={`/employee/library/${item.id}`}>Open</Button></div>
          </Card>
        ))}
      </div>
      {rows.length === 0 && <Empty title="Nothing matches" body="Try another track or clear the search." />}
    </Page>
  );
}

export function ViewerPage() {
  const { templateId = '' } = useParams();
  const { state, snap, dispatch } = useGuidepost();
  const active = snap();
  const template = state.templates.find((item) => item.id === templateId);
  const activity = active?.activities.find((item) => item.templateId === templateId);
  const [choice, setChoice] = useState<number | null>(null);
  const [picks, setPicks] = useState<(number | null)[]>(template?.checkpoints?.map(() => null) ?? []);
  const [playing, setPlaying] = useState(false);
  if (!active || !template) return <Page title="Content"><Empty title="Missing module" body="That sample is not in the library." /></Page>;
  const lesson = template;
  const approved = active.plan?.status === 'approved';
  const submitCheck = () => {
    if (!activity || choice == null || !lesson.check) return;
    const score = choice === lesson.check.correctIndex ? 100 : 40;
    dispatch({ type: 'submit-check', activityId: activity.id, score, detail: lesson.check.explanation });
  };
  const submitLab = () => {
    if (!activity || !lesson.checkpoints || picks.some((item) => item == null)) return;
    const correct = lesson.checkpoints.filter((item, index) => picks[index] === item.correctIndex).length;
    const score = Math.round((correct / lesson.checkpoints.length) * 100);
    dispatch({ type: 'submit-check', activityId: activity.id, score, detail: `${correct} of ${lesson.checkpoints.length} decisions matched the sample rubric.` });
  };
  return (
    <Page title={template.title} description={template.description} actions={<Button to="/employee/library" kind="secondary">Library</Button>}>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
        <Card>
          {template.contentType === 'video' && (
            <button className="mb-3 grid h-40 w-full place-items-center rounded-xl bg-navy text-white" onClick={() => setPlaying((value) => !value)}>
              <span>{playing ? 'Sample transcript playing' : 'Play sample transcript'}</span>
              <span className="text-xs text-slate-300">No video file is shipped</span>
            </button>
          )}
          <h2 className="font-semibold">Objectives</h2>
          <ul className="mt-1 list-disc pl-5 text-sm text-slate-600">{template.objectives.map((item) => <li key={item}>{item}</li>)}</ul>
          <div className="mt-3 space-y-2 text-sm leading-6 text-slate-700">{template.body.map((item) => <p key={item}>{item}</p>)}</div>
          {template.checkpoints && (
            <div className="mt-4 space-y-4">
              {template.checkpoints.map((checkpoint, index) => (
                <fieldset key={checkpoint.prompt}>
                  <legend className="text-sm font-semibold">{index + 1}. {checkpoint.prompt}</legend>
                  {checkpoint.options.map((option, optionIndex) => (
                    <label key={option} className="mt-1 flex gap-2 text-sm"><input type="radio" name={`cp-${index}`} checked={picks[index] === optionIndex} onChange={() => setPicks((prev) => prev.map((item, itemIndex) => itemIndex === index ? optionIndex : item))} />{option}</label>
                  ))}
                  {picks[index] != null && <p className="mt-1 text-xs text-slate-500">{checkpoint.why}</p>}
                </fieldset>
              ))}
              <Button disabled={!approved || !activity || picks.some((item) => item == null)} onClick={submitLab}>Record lab result</Button>
            </div>
          )}
          {template.check && !template.checkpoints && (
            <fieldset className="mt-4">
              <legend className="text-sm font-semibold">{template.check.question}</legend>
              {template.check.options.map((option, optionIndex) => (
                <label key={option} className="mt-1 flex gap-2 text-sm"><input type="radio" name="check" checked={choice === optionIndex} onChange={() => setChoice(optionIndex)} />{option}</label>
              ))}
              <div className="mt-3"><Button disabled={!approved || !activity || choice == null} onClick={submitCheck}>Submit knowledge check</Button></div>
            </fieldset>
          )}
          {!template.check && !template.checkpoints && template.launch === 'content' && (
            <div className="mt-4"><Button disabled={!approved || !activity} onClick={() => activity && dispatch({ type: 'acknowledge', activityId: activity.id })}>Mark as read</Button></div>
          )}
          {template.launch === 'session' && <div className="mt-4"><Button to={`/employee/voice/${template.agent}`}>Open the voice session</Button></div>}
          {!approved && <p className="mt-3 text-sm text-amber-800">You can read this sample. Recording a result waits until the plan is approved.</p>}
          {!activity && <p className="mt-3 text-sm text-slate-500">This module is in the library. It is not currently on your plan, so it will not change your record.</p>}
        </Card>
        <Card title="Takeaways">
          <ul className="list-disc pl-4 text-sm text-slate-600">{template.takeaways.map((item) => <li key={item}>{item}</li>)}</ul>
          <p className="mt-3 text-xs text-slate-500">{template.completionCriteria}</p>
        </Card>
      </div>
    </Page>
  );
}

export function AssistantPage() {
  const { snap, state, dispatch } = useGuidepost();
  const active = snap();
  const [text, setText] = useState('');
  if (!active) return null;
  const learner = active;
  const session = state.sessions.find((item) => item.employeeId === learner.employee.id && item.agentType === 'virtual-learning-manager');
  const send = (message: string) => {
    const clean = message.trim();
    if (!clean) return;
    const reply = assistantReply(toAgentContext(learner), clean);
    dispatch({ type: 'assistant-send', employeeId: learner.employee.id, text: clean, reply: reply.reply, requestSupport: reply.requestSupport });
    setText('');
  };
  return (
    <Page title="Learning assistant" description="The Virtual Learning Manager in this prototype. Replies are chosen from your record. They are not a live model." actions={<Button to="/employee/voice">Switch to voice</Button>}>
      <Card>
        <div className="space-y-2">
          {(session?.messages ?? []).map((message, index) => (
            <div key={index} className={`max-w-[90%] rounded-xl p-3 text-sm ${message.role === 'employee' ? 'ml-auto bg-orange-50' : 'bg-slate-50'}`}>{message.text}</div>
          ))}
          {!session && <p className="text-sm text-slate-500">Ask what to do next, or ask for a voice session on your biggest gap.</p>}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {['What should I do next?', 'Can we do this by voice?', 'Why is my readiness what it is?'].map((prompt) => <button key={prompt} className="rounded-full bg-slate-100 px-3 py-1 text-xs" onClick={() => send(prompt)}>{prompt}</button>)}
        </div>
        <div className="mt-3 flex gap-2">
          <input className={inputClass} value={text} onChange={(event) => setText(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') send(text); }} placeholder="Ask about your journey" />
          <Button onClick={() => send(text)}>Send</Button>
        </div>
      </Card>
    </Page>
  );
}

export function AssessmentsPage() {
  const { snap, state } = useGuidepost();
  const active = snap();
  if (!active) return null;
  const rows = state.assessments.filter((item) => item.employeeId === active.employee.id);
  return (
    <Page title="Assessments" description="Each attempt stays on the record. The latest evidence of each type is what the score uses." actions={<Button to="/employee/voice/oral-examiner">Start oral check</Button>}>
      <div className="mb-3 grid gap-3 md:grid-cols-2">
        <Ring value={active.attainment} label="Assessed attainment against target" />
        <Card title="How a score is built"><p className="text-sm text-slate-600">Knowledge, practical, scenario, oral and manager evidence are weighted separately. Missing evidence is left out, not treated as zero. {active.employee.name}’s coverage is shown on each competency.</p></Card>
      </div>
      <div className="table-wrap rounded-2xl border border-[#e6eaf0] bg-white">
        <table>
          <thead><tr><th>When</th><th>Assessment</th><th>Type</th><th>Score</th><th>Result</th></tr></thead>
          <tbody>
            {rows.map((item) => <tr key={item.id}><td>{formatDate(item.completedAt)}</td><td>{item.title}<div className="text-xs text-slate-500">{item.feedback}</div></td><td>{item.assessmentType}</td><td>{item.score}%</td><td>{item.passed ? 'Passed' : 'Below 70%'}</td></tr>)}
            {rows.length === 0 && <tr><td colSpan={5}>No attempts yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </Page>
  );
}

export function ProgressPage() {
  const { snap, state } = useGuidepost();
  const active = snap();
  if (!active) return null;
  const decision = state.readiness.find((item) => item.employeeId === active.employee.id);
  return (
    <Page title="My progress" description="The recommendation explains itself. A manager decision, once recorded, is what you should treat as final.">
      <div className="grid gap-3 lg:grid-cols-2">
        <Card title={outcomeLabel(active.readiness.outcome)} subtitle={`Activity completion ${Math.round(active.readiness.activityRate * 100)}%`}>
          <ul className="list-disc pl-4 text-sm text-slate-600">{active.readiness.reasons.map((reason) => <li key={reason}>{reason}</li>)}</ul>
          {!!active.readiness.met.length && <p className="mt-2 text-sm">Met: {active.readiness.met.join(', ')}</p>}
          {!!active.readiness.unmet.length && <p className="mt-1 text-sm">Still short: {active.readiness.unmet.join(', ')}</p>}
        </Card>
        <Card title="Final review">
          {decision?.managerDecision ? (
            <>
              <Pill tone="good">{outcomeLabel(decision.managerDecision)}</Pill>
              <p className="mt-2 text-sm">{decision.note}</p>
              <p className="mt-1 text-xs text-slate-500">{decision.approvedBy} · {formatDate(decision.approvedAt)}</p>
            </>
          ) : <p className="text-sm text-slate-600">No manager decision yet. The recommendation above is not approval.</p>}
          <div className="mt-3 space-y-2 text-sm">{state.feedback.filter((item) => item.employeeId === active.employee.id).map((item) => <p key={item.id}><b>{item.author}:</b> {item.text}</p>)}</div>
        </Card>
      </div>
    </Page>
  );
}

export function ProfilePage() {
  const { snap, dispatch } = useGuidepost();
  const active = snap();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, { choice?: number; text?: string }>>({});
  const [selfReport, setSelfReport] = useState<Record<string, number>>({});
  const [confidence, setConfidence] = useState<Record<string, number>>({});
  if (!active) return null;
  const open = active.employee.phase === 'baseline_pending' || active.employee.reassessmentOpen;
  const question = QUESTIONS[step];
  const reviewing = step >= QUESTIONS.length;
  return (
    <Page title="My profile" description={`${active.employee.email} · ${active.employee.employeeCode} · ${active.employee.experienceLevel}`}>
      <Card title="Assignment">
        <p className="text-sm">{active.roleName} · {active.productName}</p>
        <p className="text-sm text-slate-500">{active.employee.previousExperience}</p>
        <p className="mt-2 text-sm">Buddy {active.buddyName}. Manager {active.managerName}.</p>
      </Card>
      {open ? (
        <Card className="mt-4" title={reviewing ? 'Self-report and confidence' : `Baseline ${step + 1} of ${QUESTIONS.length}`} subtitle="Assessed answers and self-report are saved separately.">
          {!reviewing && question && (
            <div>
              <p className="text-sm font-semibold">{question.prompt}</p>
              {question.options && question.options.map((option, index) => (
                <label key={option} className="mt-2 flex gap-2 text-sm"><input type="radio" name={question.id} checked={answers[question.id]?.choice === index} onChange={() => setAnswers((prev) => ({ ...prev, [question.id]: { choice: index } }))} />{option}</label>
              ))}
              {question.kind === 'written' && <textarea className={`${inputClass} mt-2`} value={answers[question.id]?.text ?? ''} onChange={(event) => setAnswers((prev) => ({ ...prev, [question.id]: { text: event.target.value } }))} placeholder="A short paragraph is enough" />}
              <div className="mt-3"><Button disabled={question.kind === 'written' ? (answers[question.id]?.text || '').trim().length < 20 : answers[question.id]?.choice == null} onClick={() => setStep((value) => value + 1)}>Continue</Button></div>
            </div>
          )}
          {reviewing && (
            <div className="grid gap-3">
              {active.views.filter((view) => view.enabled).slice(0, 8).map((view) => (
                <div key={view.competencyId}>
                  <div className="text-sm font-semibold">{view.name}</div>
                  <Field label={`Self-report ${selfReport[view.competencyId] ?? 50}%`}><input type="range" min={0} max={100} value={selfReport[view.competencyId] ?? 50} onChange={(event) => setSelfReport((prev) => ({ ...prev, [view.competencyId]: Number(event.target.value) }))} /></Field>
                  <Field label={`Confidence ${confidence[view.competencyId] ?? 3} / 5`}><input type="range" min={1} max={5} value={confidence[view.competencyId] ?? 3} onChange={(event) => setConfidence((prev) => ({ ...prev, [view.competencyId]: Number(event.target.value) }))} /></Field>
                </div>
              ))}
              <Button onClick={() => dispatch({ type: 'submit-baseline', employeeId: active.employee.id, answers, selfReport, confidence })}>Submit baseline</Button>
            </div>
          )}
        </Card>
      ) : (
        <Card className="mt-4" title="Baseline on record" subtitle="A manager can reopen this if a reassessment is needed.">
          <p className="text-sm text-slate-600">Current attainment {pct(active.attainment)}. Open My competencies to see each gap in plain language.</p>
          <div className="mt-3"><Button to="/employee/competencies">See the gaps</Button></div>
        </Card>
      )}
    </Page>
  );
}
