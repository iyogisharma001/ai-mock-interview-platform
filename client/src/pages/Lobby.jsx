// The step between choosing a problem and starting: preview the problem, choose language and
// length, and check the microphone and speakers, like the waiting room of a video call.
import { ArrowLeft, ArrowRight, CircleCheck, Clock, Lightbulb, ListChecks, Loader2, MessageSquare, Mic, MicOff, Volume2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { SiteHeader, Skeleton, toast, useTitle } from '../components/ui.jsx';
import { useMicLevel } from '../hooks/useMicLevel.js';
import { api, currentMode, LANGUAGES } from '../lib/api.js';
import { recordInterview } from '../lib/history.js';
import { DISCUSSION_ONLY, discussionNote } from '../lib/problemList.js';

const DIFFICULTY = { easy: 'text-signal', medium: 'text-medium', hard: 'text-fail' };
const DURATIONS = [30, 45, 60];

export const durationKey = (interviewId) => `whiteboard:duration:${interviewId}`;

function readPref(key, allowed, fallback) {
  try {
    const value = localStorage.getItem(key);
    return allowed.includes(value) ? value : fallback;
  } catch {
    return fallback;
  }
}

function MicCheck() {
  const mic = useMicLevel();
  const bars = 16;
  const lit = Math.round(mic.level * bars);
  return (
    <div className="rounded-lg border border-ink-800 bg-ink-950 p-3.5">
      <div className="flex items-center gap-2 text-sm">
        {mic.state === 'denied' ? <MicOff className="h-4 w-4 text-fail" aria-hidden="true" /> : <Mic className="h-4 w-4 text-ink-300" aria-hidden="true" />}
        <span className="font-medium">Microphone</span>
        {mic.heard && <span className="ml-auto flex items-center gap-1 text-xs text-signal"><CircleCheck className="h-3.5 w-3.5" aria-hidden="true" />Working</span>}
      </div>
      {mic.state === 'live' ? (
        <>
          <div className="mt-3 flex h-5 items-end gap-1" role="meter" aria-label="Microphone level" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(mic.level * 100)}>
            {Array.from({ length: bars }, (_, i) => (
              <span key={i} className={`flex-1 rounded-sm transition-colors ${i < lit ? (i > 12 ? 'bg-alarm' : 'bg-signal') : 'bg-ink-800'}`} style={{ height: `${30 + (i / bars) * 70}%` }} />
            ))}
          </div>
          <p className="mt-2 text-xs text-ink-400">{mic.heard ? 'We can hear you clearly.' : 'Say something, the bars should move.'}</p>
        </>
      ) : (
        <>
          <p className="mt-1.5 text-xs leading-relaxed text-ink-400">
            {mic.state === 'denied' && 'Microphone access is blocked. Allow it from the icon in the address bar, or just type your answers.'}
            {mic.state === 'unsupported' && 'This browser cannot use a microphone here. You can still type your answers.'}
            {(mic.state === 'idle' || mic.state === 'asking') && 'Optional, but answering out loud is the best practice for a real interview.'}
          </p>
          {mic.state !== 'unsupported' && (
            <button type="button" onClick={mic.start} disabled={mic.state === 'asking'} className="mt-2.5 flex items-center gap-1.5 rounded-md border border-ink-700 px-3 py-1.5 text-xs text-ink-100 hover:border-ink-600 disabled:opacity-50">
              {mic.state === 'asking' ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Mic className="h-3.5 w-3.5" aria-hidden="true" />}
              {mic.state === 'denied' ? 'Try again' : 'Test microphone'}
            </button>
          )}
        </>
      )}
    </div>
  );
}

function SpeakerCheck() {
  const [playing, setPlaying] = useState(false);
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const play = () => {
    const line = new SpeechSynthesisUtterance("Hi, I'm your interviewer. If you can hear me, you're all set.");
    line.rate = 1.04;
    line.onend = () => setPlaying(false);
    line.onerror = () => setPlaying(false);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(line);
    setPlaying(true);
  };
  return (
    <div className="rounded-lg border border-ink-800 bg-ink-950 p-3.5">
      <div className="flex items-center gap-2 text-sm">
        <Volume2 className="h-4 w-4 text-ink-300" aria-hidden="true" />
        <span className="font-medium">Speakers</span>
      </div>
      <p className="mt-1.5 text-xs leading-relaxed text-ink-400">
        {supported ? 'The interviewer speaks out loud. Headphones stop your microphone picking it up.' : 'This browser cannot speak out loud; the interviewer will reply in text.'}
      </p>
      {supported && (
        <button type="button" onClick={play} disabled={playing} className="mt-2.5 flex items-center gap-1.5 rounded-md border border-ink-700 px-3 py-1.5 text-xs text-ink-100 hover:border-ink-600 disabled:opacity-50">
          <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />{playing ? 'Playing…' : 'Play test voice'}
        </button>
      )}
    </div>
  );
}

export default function Lobby() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [problem, setProblem] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [name, setName] = useState(() => {
    try {
      return localStorage.getItem('candidateName') || '';
    } catch {
      return '';
    }
  });
  const [language, setLanguage] = useState(() => readPref('language', Object.keys(LANGUAGES), 'python'));
  const [minutes, setMinutes] = useState(() => Number(readPref('duration', DURATIONS.map(String), '45')));
  const [starting, setStarting] = useState(false);
  useTitle(problem?.title);

  useEffect(() => {
    let cancelled = false;
    setProblem(null);
    setNotFound(false);
    api.problem(slug)
      .then((p) => !cancelled && setProblem(p))
      .catch(() => !cancelled && setNotFound(true));
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const isDesign = problem?.type === 'system-design';

  const start = async (event) => {
    event.preventDefault();
    if (!name.trim() || !problem) return;
    setStarting(true);
    try {
      localStorage.setItem('candidateName', name.trim());
      localStorage.setItem('language', language);
      localStorage.setItem('duration', String(minutes));
      const { id } = await api.createInterview({ candidateName: name.trim(), problemSlug: problem.slug, language });
      localStorage.setItem(durationKey(id), String(minutes));
      recordInterview({ id, problem, language: isDesign ? 'markdown' : language, minutes });
      navigate(`/interview/${id}`);
    } catch (err) {
      toast(err.message, { tone: 'error' });
      setStarting(false);
    }
  };

  if (notFound) {
    return (
      <div className="min-h-full">
        <SiteHeader />
        <main className="mx-auto max-w-md px-4 py-24 text-center">
          <h1 className="text-xl font-semibold">We couldn't find that problem.</h1>
          <Link to="/problems" className="mt-5 inline-flex items-center gap-2 rounded-md bg-ink-100 px-4 py-2 text-sm font-semibold text-ink-950 hover:bg-ink-300"><ArrowLeft className="h-4 w-4" aria-hidden="true" />Back to problems</Link>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-full">
      <SiteHeader />
      <main className="mx-auto grid max-w-6xl gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:py-12">
        <section className="min-w-0">
          <Link to="/problems" className="inline-flex items-center gap-1.5 text-sm text-ink-400 hover:text-ink-100"><ArrowLeft className="h-4 w-4" aria-hidden="true" />All problems</Link>
          {problem ? (
            <>
              <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                <span className={`font-medium capitalize ${DIFFICULTY[problem.difficulty]}`}>{problem.difficulty}</span>
                <span className="text-ink-400">{isDesign ? 'System design' : problem.topic}</span>
                {problem.sheetSection && <span className="text-ink-400">· {problem.sheetSection}</span>}
              </div>
              <h1 className="mt-2 text-3xl font-semibold tracking-tight">{problem.title}</h1>
              <div className="mt-6 whitespace-pre-wrap rounded-xl border border-ink-800 bg-ink-900 p-5 text-sm leading-relaxed text-ink-300">{problem.description}</div>
              <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-300">
                {problem.hasTests ? (
                  <li className="flex items-center gap-2">
                    <ListChecks className="h-4 w-4 text-ink-400" aria-hidden="true" />
                    {`${problem.totalTests} automatic tests (${problem.totalTests - problem.sampleTests.length} hidden)`}
                  </li>
                ) : (
                  <li className="flex items-start gap-2">
                    <MessageSquare className="mt-0.5 h-4 w-4 shrink-0 text-ink-400" aria-hidden="true" />
                    <span><span className="font-medium text-ink-100">{DISCUSSION_ONLY}.</span> {discussionNote(problem.type)}</span>
                  </li>
                )}
                {problem.hintCount > 0 && <li className="flex items-center gap-2"><Lightbulb className="h-4 w-4 text-ink-400" aria-hidden="true" />{problem.hintCount} hints available</li>}
              </ul>
            </>
          ) : (
            <div className="mt-5 space-y-3" aria-busy="true">
              <Skeleton className="h-4 w-32" /><Skeleton className="h-8 w-2/3" /><Skeleton className="mt-4 h-48 w-full" />
            </div>
          )}
        </section>

        <form onSubmit={start} className="h-fit space-y-5 rounded-xl border border-ink-800 bg-ink-900 p-5 shadow-xl shadow-ink-100/10 lg:sticky lg:top-20">
          <div>
            <h2 className="text-lg font-semibold">Get ready</h2>
            <p className="mt-1 text-sm text-ink-400">A quick check before your interviewer joins.</p>
          </div>

          <div>
            <label className="block text-sm text-ink-300" htmlFor="name">Your name</label>
            <input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
              required
              autoComplete="given-name"
              placeholder="What should the interviewer call you?"
              className="mt-1.5 w-full rounded-md border border-ink-700 bg-ink-950 px-3 py-2 text-sm placeholder:text-ink-400 focus:border-brand focus:outline-none"
            />
          </div>

          {!isDesign && (
            <fieldset>
              <legend className="text-sm text-ink-300">Language</legend>
              <div className="mt-1.5 grid grid-cols-3 gap-2">
                {Object.entries(LANGUAGES).map(([lang, label]) => (
                  <label key={lang} className={`cursor-pointer rounded-md border px-2 py-2 text-center text-sm transition-colors ${language === lang ? 'border-brand bg-brand-dim text-note' : 'border-ink-700 text-ink-300 hover:border-ink-600'}`}>
                    <input type="radio" name="language" value={lang} checked={language === lang} onChange={() => setLanguage(lang)} className="sr-only" />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          <fieldset>
            <legend className="flex items-center gap-1.5 text-sm text-ink-300"><Clock className="h-3.5 w-3.5" aria-hidden="true" />Length</legend>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              {DURATIONS.map((m) => (
                <label key={m} className={`cursor-pointer rounded-md border px-2 py-2 text-center text-sm transition-colors ${minutes === m ? 'border-brand bg-brand-dim text-note' : 'border-ink-700 text-ink-300 hover:border-ink-600'}`}>
                  <input type="radio" name="minutes" value={m} checked={minutes === m} onChange={() => setMinutes(m)} className="sr-only" />
                  {m} min
                </label>
              ))}
            </div>
          </fieldset>

          <div className="space-y-2.5">
            <MicCheck />
            <SpeakerCheck />
          </div>

          <button
            type="submit"
            disabled={starting || !problem || !name.trim()}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-brand py-3 text-sm font-semibold text-white transition hover:bg-[#1d4ed8] active:scale-[0.99] disabled:opacity-40"
          >
            {starting ? <><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />Starting…</> : <>Start interview<ArrowRight className="h-4 w-4" aria-hidden="true" /></>}
          </button>
          <p className="text-center text-xs text-ink-400">Your code runs privately in a secure sandbox.</p>
        </form>
      </main>
    </div>
  );
}
