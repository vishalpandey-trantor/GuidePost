import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Mic, MicOff, Volume2, VolumeX } from 'lucide-react';
import { PRODUCT } from '../../brand';
import { useGuidepost } from '../../state/store';
import { AGENT_ORDER, scoreUtterance, spokenFeedback, voiceScript } from '../../services/agents';
import { toAgentContext } from '../../services/derive';
import type { AgentType, EvidenceType } from '../../models/types';
import { Button, Page, Pill } from '../../components/ui';

const COPY: Record<string, { blurb: string; channel: EvidenceType | null }> = {
  'technical-tutor': { blurb: 'Explains the weakest topic, then asks you to say it back.', channel: 'knowledge' },
  'simulated-customer': { blurb: 'A fictional customer reacts to your discovery and your next step.', channel: 'scenario' },
  'oral-examiner': { blurb: 'Scores an answer against a rubric and does not coach mid-answer.', channel: 'oral' },
  'learning-mentor': { blurb: 'Helps you choose what to do next. This does not change a technical score.', channel: null },
};

function pickVoice(agent: string, voices: SpeechSynthesisVoice[]) {
  const english = voices.filter((voice) => /^en/i.test(voice.lang));
  const pool = english.length ? english : voices;
  const find = (pattern: RegExp) => pool.find((voice) => pattern.test(voice.name));
  if (agent === 'simulated-customer') return find(/daniel|david|male|george|brian/i) ?? pool[1] ?? pool[0];
  if (agent === 'oral-examiner') return find(/rishi|uk|brian|google uk/i) ?? pool[0];
  if (agent === 'learning-mentor') return find(/samantha|victoria|zira|female|aria/i) ?? pool[0];
  return find(/jenny|aria|google|natural|samantha/i) ?? pool[0];
}

function wait(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export function VoiceStudioPage() {
  const { snap, state } = useGuidepost();
  const active = snap();
  const previewing = useRef(0);
  if (!active) return null;
  const ctx = toAgentContext(active);

  function preview(agent: (typeof AGENT_ORDER)[number]) {
    const script = voiceScript(agent, { ...ctx, scenarioId: agent === 'simulated-customer' ? 'complex-network' : undefined });
    const token = ++previewing.current;
    window.speechSynthesis?.cancel();
    if (!window.speechSynthesis) return;
    const utterance = new SpeechSynthesisUtterance(script.sample);
    utterance.rate = 1;
    utterance.onend = () => {
      if (token !== previewing.current) window.speechSynthesis.cancel();
    };
    window.speechSynthesis.speak(utterance);
  }

  return (
    <Page title="Voice practice" description="A mock voice session. Guidepost speaks with this browser’s voice. You can answer on the microphone or by text. Nothing is sent to a live model." actions={<Button to="/employee/assistant" kind="secondary">Text assistant</Button>}>
      <div className="mb-4 rounded-2xl bg-navy p-5 text-white">
        <div className="text-xs font-semibold uppercase tracking-wide text-orange-200">Mock voice · {active.employee.name}</div>
        <h2 className="mt-2 text-2xl font-semibold">Talk through the gap, then see the evidence it creates.</h2>
        <p className="mt-2 max-w-2xl text-sm text-slate-300">{ctx.focusName} is {ctx.focusCurrent == null ? 'not assessed yet' : `${ctx.focusCurrent}%`} against {ctx.focusTarget}%. The tutor will start there. Captions stay on even if you mute the voice.</p>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {AGENT_ORDER.map((agent) => {
          const script = voiceScript(agent, ctx);
          return (
            <article key={agent} className="rounded-2xl border border-[#e6eaf0] bg-white p-4 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold">{script.name}</h2>
                  <p className="text-sm text-slate-500">{script.role}</p>
                </div>
                <Pill tone={COPY[agent].channel ? 'info' : 'neutral'}>{COPY[agent].channel ? `${COPY[agent].channel} evidence` : 'No score change'}</Pill>
              </div>
              <p className="mt-3 text-sm text-slate-600">{script.when}</p>
              <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">“{script.sample}”</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button to={`/employee/voice/${agent}`}>Start voice session</Button>
                <Button kind="secondary" onClick={() => preview(agent)}>Hear a sample</Button>
              </div>
            </article>
          );
        })}
      </div>
      <p className="mt-4 text-xs text-slate-500">{PRODUCT.name} does not record audio. If you use the microphone, the browser’s own speech recognition may process what you say. Typing never leaves this page. Cohort size in this browser: {state.employees.length}.</p>
    </Page>
  );
}

export function VoiceCallPage() {
  const { agent = '' } = useParams();
  const navigate = useNavigate();
  const { snap, dispatch } = useGuidepost();
  const active = snap();
  const valid = AGENT_ORDER.includes(agent as (typeof AGENT_ORDER)[number]);
  const script = active && valid ? voiceScript(agent as (typeof AGENT_ORDER)[number], toAgentContext(active, agent === 'simulated-customer' ? 'complex-network' : undefined)) : null;
  const [stage, setStage] = useState<'ready' | 'speaking' | 'listening' | 'thinking' | 'summary'>('ready');
  const [index, setIndex] = useState(0);
  const [caption, setCaption] = useState('Press start. You will see captions, and hear them if this browser can speak.');
  const [draft, setDraft] = useState('');
  const [muted, setMuted] = useState(false);
  const [listeningMic, setListeningMic] = useState(false);
  const [micNote, setMicNote] = useState('');
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(null);
  const [saved, setSaved] = useState(false);
  const [results, setResults] = useState<{ answer: string; score: number; feedback: string; missed: string[] }[]>([]);
  const gen = useRef(0);
  const recRef = useRef<{ stop: () => void } | null>(null);

  useEffect(() => {
    const load = () => setVoice(pickVoice(agent, window.speechSynthesis?.getVoices?.() ?? []) ?? null);
    load();
    window.speechSynthesis?.addEventListener?.('voiceschanged', load);
    return () => {
      gen.current += 1;
      window.speechSynthesis?.cancel();
      recRef.current?.stop();
      window.speechSynthesis?.removeEventListener?.('voiceschanged', load);
    };
  }, [agent]);

  if (!active || !script) {
    return <Page title="Voice session"><Button to="/employee/voice">Back to voice practice</Button></Page>;
  }

  const channel = COPY[script.agent].channel;
  const average = results.length ? Math.round(results.reduce((sum, item) => sum + item.score, 0) / results.length) : 0;
  const current = script.prompts[Math.min(index, script.prompts.length - 1)];

  async function say(text: string, token: number) {
    if (!script) return false;
    setCaption(text);
    setStage('speaking');
    await new Promise<void>((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        resolve();
      };
      const backup = window.setTimeout(finish, muted || !window.speechSynthesis ? Math.min(4200, 900 + text.length * 18) : Math.min(18000, 2200 + text.length * 42));
      if (muted || !window.speechSynthesis) return;
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = script.agent === 'oral-examiner' ? 0.96 : 1;
      if (voice) utterance.voice = voice;
      utterance.onend = () => {
        window.clearTimeout(backup);
        finish();
      };
      utterance.onerror = () => {
        window.clearTimeout(backup);
        finish();
      };
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utterance);
    });
    return token === gen.current;
  }

  async function start() {
    if (!script) return;
    const token = ++gen.current;
    window.speechSynthesis?.cancel();
    setResults([]);
    setIndex(0);
    setSaved(false);
    const ok = await say(script.prompts[0].spoken, token);
    if (ok) setStage('listening');
  }

  async function send(text: string) {
    if (!script) return;
    const clean = text.trim();
    if (!clean || stage !== 'listening') return;
    const token = gen.current;
    const judged = scoreUtterance(clean, current.groups);
    const finalTurn = index >= script.prompts.length - 1;
    const feedback = spokenFeedback(script.agent, judged.score, judged.missed, finalTurn);
    setResults((prev) => [...prev, { answer: clean, score: judged.score, feedback, missed: judged.missed.map((item) => item.label) }]);
    setDraft('');
    setStage('thinking');
    setCaption('Checking that reply against the rubric…');
    await wait(700);
    if (token !== gen.current) return;
    const heard = await say(feedback, token);
    if (!heard) return;
    if (finalTurn) {
      setStage('summary');
      return;
    }
    const nextIndex = index + 1;
    setIndex(nextIndex);
    const moved = await say(script.prompts[nextIndex].spoken, token);
    if (moved) setStage('listening');
  }

  function toggleMic() {
    const Ctor = (window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition }).SpeechRecognition
      || (window as unknown as { webkitSpeechRecognition?: new () => Recognition }).webkitSpeechRecognition;
    if (!Ctor) {
      setMicNote('This browser has no speech recognition. Type a reply, or tap one of the sample lines.');
      return;
    }
    if (listeningMic) {
      recRef.current?.stop();
      setListeningMic(false);
      return;
    }
    const recognition = new Ctor();
    recognition.lang = 'en-US';
    recognition.interimResults = true;
    recognition.continuous = false;
    recRef.current = recognition;
    setMicNote('Listening… the browser may process this audio. It is not stored by Guidepost.');
    setListeningMic(true);
    recognition.onresult = (event) => {
      let text = '';
      for (let i = 0; i < event.results.length; i += 1) text += event.results[i][0].transcript;
      setDraft(text);
    };
    recognition.onerror = () => {
      setListeningMic(false);
      setMicNote('The microphone could not be used. You can type instead.');
    };
    recognition.onend = () => setListeningMic(false);
    recognition.start();
  }

  function save() {
    if (!script || !active || saved) return;
    setSaved(true);
    const passed = script.agent !== 'learning-mentor' && average >= 70;
    dispatch({
      type: 'record-voice',
      result: {
        employeeId: active.employee.id,
        agentType: script.agent as Exclude<AgentType, 'virtual-learning-manager'>,
        scenarioId: script.agent === 'simulated-customer' ? 'complex-network' : undefined,
        objective: script.objective,
        messages: results.flatMap((item, itemIndex) => [
          { role: 'agent' as const, text: script.prompts[itemIndex]?.spoken ?? '', at: new Date().toISOString() },
          { role: 'employee' as const, text: item.answer, at: new Date().toISOString() },
          { role: 'agent' as const, text: item.feedback, at: new Date().toISOString() },
        ]),
        score: average,
        passed,
        summary: results.length ? results.map((item) => item.feedback).join(' ') : 'Ended before an answer was given.',
        competencyKeys: [toAgentContext(active).focusKey],
        channel: results.length ? channel : null,
      },
    });
  }

  const live = stage === 'speaking' || listeningMic;
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <Link className="text-sm font-semibold text-orange-700" to="/employee/voice">All voice agents</Link>
        <Pill tone="warn">Mock voice · no live model</Pill>
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="rounded-3xl bg-[#0c1730] p-6 text-white">
          <div className="flex items-center justify-between gap-3 text-xs uppercase tracking-wide text-slate-400">
            <span>{script.name}</span>
            <span>{stage === 'ready' ? 'Ready' : stage === 'speaking' ? 'Speaking' : stage === 'listening' ? 'Your turn' : stage === 'thinking' ? 'Scoring' : 'Summary'}</span>
          </div>
          <div className="mt-8 flex flex-col items-center">
            <div className={`voice-orb ${stage === 'speaking' ? 'speaking' : ''} ${listeningMic ? 'listening' : ''}`} />
            <div className={`wave mt-6 ${live ? 'live' : ''} ${listeningMic ? 'listen' : ''}`} aria-hidden="true">
              {Array.from({ length: 7 }, (_, bar) => <i key={bar} style={{ animationDelay: `${bar * 0.08}s` }} />)}
            </div>
            <p className="mt-2 text-xs text-slate-400">{listeningMic ? 'Microphone on' : muted ? 'Voice muted · captions only' : 'Browser voice · captions always on'}</p>
          </div>
          <p className="mx-auto mt-6 max-w-xl text-center text-lg leading-7" aria-live="polite">{caption}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {stage === 'ready' && <Button onClick={() => void start()}>Start session</Button>}
            <button className="inline-flex items-center gap-2 rounded-lg border border-white/15 px-3 py-2 text-sm" onClick={() => { setMuted((value) => !value); window.speechSynthesis?.cancel(); }}>{muted ? <VolumeX size={16} /> : <Volume2 size={16} />} {muted ? 'Unmute' : 'Mute'}</button>
            {stage !== 'ready' && stage !== 'summary' && <button className="rounded-lg border border-white/15 px-3 py-2 text-sm" onClick={() => { gen.current += 1; window.speechSynthesis?.cancel(); setStage('summary'); }}>End session</button>}
            {stage === 'summary' && <Button onClick={() => { save(); navigate('/employee/progress'); }} disabled={saved}>{saved ? 'Saved' : 'Save to the learning record'}</Button>}
          </div>
        </section>
        <aside className="rounded-3xl border border-[#e6eaf0] bg-white p-4">
          <h2 className="text-base font-semibold">Transcript</h2>
          <div className="mt-3 max-h-64 space-y-2 overflow-auto text-sm">
            {results.length === 0 && <p className="text-slate-500">The conversation will appear here. Sample replies are optional — say it your own way if you prefer.</p>}
            {results.map((item, itemIndex) => (
              <div key={itemIndex} className="space-y-2">
                <div className="rounded-xl bg-slate-50 p-2 text-slate-700">{script.prompts[itemIndex]?.spoken}</div>
                <div className="rounded-xl bg-orange-50 p-2">{item.answer}</div>
                <div className="text-xs text-slate-500">{item.feedback} {item.missed.length ? `Missing: ${item.missed.join(', ')}.` : 'Rubric covered.'} Score {item.score}%.</div>
              </div>
            ))}
          </div>
          {stage === 'listening' && (
            <div className="mt-4 space-y-2">
              {current.suggestions.map((item, itemIndex) => (
                <button key={item.label} className="block w-full rounded-xl border border-[#e6eaf0] p-2 text-left text-sm hover:border-orange-300" onClick={() => void send(item.text)}>
                  <span className="font-semibold">Line {String.fromCharCode(65 + itemIndex)}. </span>{item.text}
                </button>
              ))}
              <textarea className="min-h-24 w-full rounded-xl border border-[#d7dee8] p-2 text-sm" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Or type what you would say" />
              <div className="flex gap-2">
                <button className="inline-flex items-center gap-2 rounded-lg border border-[#d7dee8] px-3 py-2 text-sm font-semibold" onClick={toggleMic}>{listeningMic ? <MicOff size={16} /> : <Mic size={16} />} {listeningMic ? 'Stop' : 'Speak'}</button>
                <Button onClick={() => void send(draft)} disabled={!draft.trim()}>Send reply</Button>
              </div>
              {micNote && <p className="text-xs text-slate-500">{micNote}</p>}
            </div>
          )}
          {stage === 'summary' && (
            <div className="mt-4 rounded-xl bg-slate-50 p-3 text-sm">
              <div className="text-2xl font-semibold">{results.length ? `${average}%` : '—'}</div>
              <p className="mt-1 text-slate-600">{channel ? `Saving will store this as ${channel} evidence for the current gap. A course is not marked complete just because the call happened.` : 'A mentor conversation is saved as a note. Technical scores stay as they are.'}</p>
              <p className="mt-2 text-slate-600">{results.length && average >= 70 && channel === 'knowledge' ? 'Knowledge evidence can move by at most 8 points.' : 'You can run the session again. Earlier attempts stay in the history.'}</p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

interface Recognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}
