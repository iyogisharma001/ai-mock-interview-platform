import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, CircleOff, FileText, Laptop, Loader2, PanelLeftClose, PanelLeftOpen, PhoneOff, Play, ScanSearch, X } from 'lucide-react';
import { Group, Panel, Separator } from 'react-resizable-panels';
import ProblemPanel from '../components/ProblemPanel.jsx';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Kbd, Logo, Skeleton, toast, useTitle } from '../components/ui.jsx';
import CodeEditor from '../components/CodeEditor.jsx';
import InterviewerPanel from '../components/InterviewerPanel.jsx';
import Terminal from '../components/Terminal.jsx';
import { useInterview } from '../hooks/useInterview.js';
import { useLocalInterview } from '../hooks/useLocalInterview.js';
import { isLocalId } from '../standalone/store.js';
import { useSpeech } from '../hooks/useSpeech.js';
import { languageLabel } from '../lib/api.js';
import { markAttempted, markSolved } from '../lib/progress.js';
import { durationKey } from './Lobby.jsx';

const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

/** Time left when a length was chosen in the lobby, otherwise time elapsed. */
function useClock(interviewId, startedAt, running) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!running) return undefined;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [running]);
  let minutes = 0;
  try {
    minutes = Number(localStorage.getItem(durationKey(interviewId))) || 0;
  } catch {
    /* no limit */
  }
  const elapsed = startedAt ? Math.max(0, Math.floor((now - new Date(startedAt).getTime()) / 1000)) : 0;
  if (!minutes) return { label: mmss(elapsed), remaining: null };
  const remaining = minutes * 60 - elapsed;
  return { label: remaining >= 0 ? mmss(remaining) : `+${mmss(-remaining)}`, remaining };
}

function ResizeHandle({ vertical = false }) {
  return (
    <Separator
      className={`group relative shrink-0 bg-ink-800 outline-none transition-colors hover:bg-signal/60 focus-visible:bg-signal ${vertical ? 'h-px cursor-row-resize' : 'w-px cursor-col-resize'}`}
    >
      {/* A wider invisible grab area than the 1px line. */}
      <span className={`absolute ${vertical ? 'inset-x-0 -inset-y-1.5' : 'inset-y-0 -inset-x-1.5'}`} aria-hidden="true" />
    </Separator>
  );
}

export default function Interview() {
  const { id } = useParams();
  const navigate = useNavigate();
  const editorRef = useRef(null);
  const handlers = useRef({});

  const voice = useSpeech({
    onUtterance: (text) => handlers.current.say?.(text, true),
    onBargeIn: () => handlers.current.bargeIn?.(),
  });
  const getEditorState = () => {
    const editor = editorRef.current;
    return editor ? { code: editor.getValue(), cursorLine: editor.getPosition()?.lineNumber || 1 } : null;
  };
  // Interviews started while the backend was offline run entirely in this browser.
  const local = isLocalId(id);
  const remote = useInterview(id, voice, getEditorState, !local);
  const browserSession = useLocalInterview(id, voice, getEditorState, local);
  const iv = local ? browserSession : remote;
  handlers.current = { say: iv.say, bargeIn: iv.bargeIn };

  const [highlight, setHighlight] = useState(null);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [smallScreenOk, setSmallScreenOk] = useState(false);
  const [narrow, setNarrow] = useState(() => window.innerWidth < 900);
  useEffect(() => {
    const onResize = () => setNarrow(window.innerWidth < 900);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  const problemPanel = useRef(null);
  const [problemCollapsed, setProblemCollapsed] = useState(false);
  const toggleProblem = () => {
    const panel = problemPanel.current;
    if (!panel) return;
    if (panel.isCollapsed()) panel.expand();
    else panel.collapse();
  };
  const live = iv.status === 'live';
  const clock = useClock(id, iv.session?.interview.startedAt, live);
  const lowTime = clock.remaining !== null && clock.remaining <= 300;
  const warned = useRef({ five: false, up: false });
  useEffect(() => {
    if (!live || clock.remaining === null) return;
    if (clock.remaining <= 300 && clock.remaining > 0 && !warned.current.five) {
      warned.current.five = true;
      toast('5 minutes left. Start wrapping up and state your final complexity.', { tone: 'info', duration: 7000 });
    }
    if (clock.remaining <= 0 && !warned.current.up) {
      warned.current.up = true;
      toast("Time's up. Finish your thought, then end the interview for your report.", { tone: 'info', duration: 9000 });
    }
  }, [clock.remaining, live]);
  const isCoding = iv.session?.problem.type === 'coding';
  useTitle(iv.session?.problem.title);
  useEffect(() => {
    if (iv.error && iv.status !== 'error') toast(iv.error, { tone: /reconnect/i.test(iv.error) ? 'info' : 'error' });
  }, [iv.error, iv.status]);
  useEffect(() => {
    if (iv.notice) toast(iv.notice.text, { tone: 'info', duration: 9000 });
  }, [iv.notice]);

  useEffect(() => {
    if (iv.session?.problem) markAttempted(iv.session.problem);
  }, [iv.session?.problem]);
  useEffect(() => {
    if (iv.run.result?.status === 'accepted' && iv.session?.problem) {
      markSolved(iv.session.problem);
      toast('All tests passed. Nice work.', { tone: 'success' });
    }
  }, [iv.run.result, iv.session?.problem]);

  // A fresh interruption lights up the offending lines.
  useEffect(() => {
    if (iv.interruption) setHighlight({ startLine: iv.interruption.startLine, endLine: iv.interruption.endLine, key: iv.interruption.id });
  }, [iv.interruption]);

  const handleChange = useCallback((code, cursorLine) => {
    iv.sendCode(code, cursorLine);
    setHighlight(null); // the candidate is responding to the feedback
  }, [iv.sendCode]);

  const run = useCallback(() => {
    const editor = editorRef.current;
    if (!editor || iv.run.state === 'running') return;
    iv.runCode(editor.getValue(), editor.getPosition()?.lineNumber || 1);
  }, [iv.runCode, iv.run.state]);

  // Ctrl/Cmd + Enter runs the tests.
  useEffect(() => {
    const onKey = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter' && live && isCoding) {
        event.preventDefault();
        run();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [run, live, isCoding]);

  const end = async () => {
    setConfirmEnd(false);
    voice.stopListening();
    voice.hush();
    await iv.end();
    if (iv.session?.problem && !iv.session.problem.hasTests) markSolved(iv.session.problem);
    navigate(`/report/${id}`);
  };

  if (iv.status === 'error') {
    return (
      <main className="grid h-full place-items-center px-6 text-center">
        <div className="flex max-w-sm flex-col items-center">
          <CircleOff className="h-8 w-8 text-ink-400" aria-hidden="true" />
          <p className="mt-4 text-lg font-medium">{iv.error}</p>
          <Link to="/problems" className="mt-5 rounded-md bg-ink-100 px-4 py-2 text-sm font-semibold text-ink-950 hover:bg-ink-300">Back to problems</Link>
        </div>
      </main>
    );
  }
  if (!iv.session || iv.initialCode === null) {
    return (
      <div className="flex h-full flex-col" aria-busy="true" aria-label="Joining interview">
        <div className="flex h-12 shrink-0 items-center gap-4 border-b border-ink-800 bg-ink-900 px-4">
          <Skeleton className="h-6 w-28" />
          <Skeleton className="h-4 w-40" />
          <Skeleton className="ml-auto h-7 w-56" />
        </div>
        <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[20rem_minmax(0,1fr)_22rem]">
          <div className="hidden space-y-3 border-r border-ink-800 bg-ink-900 p-5 lg:block">
            <Skeleton className="h-3 w-24" /><Skeleton className="h-6 w-2/3" />
            <Skeleton className="h-3 w-full" /><Skeleton className="h-3 w-11/12" /><Skeleton className="h-3 w-4/5" />
          </div>
          <div className="space-y-2.5 p-6">{[60, 80, 45, 70, 30].map((w) => <Skeleton key={w} className="h-3.5" style={{ width: `${w}%` }} />)}</div>
          <div className="hidden flex-col items-center justify-center gap-3 border-l border-ink-800 text-sm text-ink-400 lg:flex">
            <Loader2 className="h-5 w-5 animate-spin text-signal" aria-hidden="true" />
            Your interviewer is joining…
          </div>
        </div>
      </div>
    );
  }

  const { problem, interview, aiMode } = iv.session;

  return (
    <div className="flex h-full flex-col">
      <header className="flex h-12 shrink-0 items-center gap-4 border-b border-ink-800 bg-ink-900 px-4">
        <Logo compact />
        <span className="h-4 w-px bg-ink-700" />
        <button type="button" onClick={toggleProblem} className="rounded p-1 text-ink-400 hover:bg-ink-800 hover:text-ink-100" title={problemCollapsed ? 'Show the problem' : 'Hide the problem'} aria-label={problemCollapsed ? 'Show the problem' : 'Hide the problem'}>
          {problemCollapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
        </button>
        <h1 className="min-w-0 truncate text-sm font-medium">{problem.title}</h1>
        <span className="rounded border border-ink-700 px-1.5 py-0.5 text-[11px] text-ink-300">{languageLabel(interview.language)}</span>

        <div className="ml-auto flex items-center gap-2">
          <span className={`font-mono text-sm tabular-nums ${!live ? 'text-ink-400' : lowTime ? 'text-alarm' : 'text-ink-100'}`} aria-label={clock.remaining === null ? 'Elapsed time' : 'Time left'} title={clock.remaining === null ? 'Elapsed time' : 'Time left'}>{clock.label}</span>
          {live && isCoding && (
            <>
              <button type="button" onClick={iv.requestReview} className="flex items-center gap-1.5 rounded-md border border-ink-700 px-3 py-1.5 text-xs text-ink-300 hover:border-ink-600 hover:text-ink-100">
                <ScanSearch className="h-3.5 w-3.5" aria-hidden="true" />Review my code
              </button>
              <button type="button" onClick={run} disabled={iv.run.state === 'running'} title="Ctrl + Enter" className="flex items-center gap-1.5 rounded-md bg-brand px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#1d4ed8] disabled:opacity-60">
                {iv.run.state === 'running'
                  ? <><Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />Running…</>
                  : <><Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />{problem.hasTests ? 'Run tests' : 'Run code'}<span className="hidden xl:inline"><Kbd>Ctrl ↵</Kbd></span></>}
              </button>
            </>
          )}
          {live ? (
            <button type="button" onClick={() => setConfirmEnd(true)} className="flex items-center gap-1.5 rounded-md border border-fail/50 px-3 py-1.5 text-xs text-fail hover:bg-fail/10">
              <PhoneOff className="h-3.5 w-3.5" aria-hidden="true" />End interview
            </button>
          ) : (
            <Link to={`/report/${id}`} className="flex items-center gap-1.5 rounded-md bg-ink-100 px-3 py-1.5 text-xs font-semibold text-ink-950 hover:bg-ink-300"><FileText className="h-3.5 w-3.5" aria-hidden="true" />View report</Link>
          )}
        </div>
      </header>

      <Group orientation="horizontal" className="min-h-0 flex-1" id="interview-room">
        <Panel
          id="problem"
          panelRef={problemPanel}
          defaultSize="24%"
          minSize="16%"
          maxSize="45%"
          collapsible
          collapsedSize="0%"
          onResize={(size) => setProblemCollapsed(size.asPercentage < 1)}
        >
          <ProblemPanel interviewId={id} problem={problem} language={interview.language} hints={iv.hints} live={live} onHint={iv.requestHint} />
        </Panel>
        <ResizeHandle />

        <Panel id="workspace" minSize="30%">
          <Group orientation="vertical" className="h-full" id="workspace-split">
            <Panel id="editor" minSize="25%">
              <section className="flex h-full min-h-0 min-w-0 flex-col" aria-label="Code editor">
                {iv.interruption && highlight && (
                  <div role="alert" className="flex shrink-0 items-center gap-3 border-b border-alarm/40 bg-alarm-dim px-4 py-2 text-sm">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-alarm" aria-hidden="true" />
                    <span className="text-xs font-semibold uppercase tracking-wider text-alarm">Hold on</span>
                    <span className="min-w-0 flex-1 truncate text-ink-100">
                      Lines {iv.interruption.startLine}–{iv.interruption.endLine} look like {iv.interruption.timeComplexity}; target is {iv.interruption.expectedTime}.
                    </span>
                    <button type="button" onClick={() => { iv.dismissInterruption(); setHighlight(null); }} className="rounded p-1 text-ink-300 hover:bg-ink-800 hover:text-ink-100" aria-label="Dismiss"><X className="h-4 w-4" /></button>
                  </div>
                )}
                <div className="min-h-0 flex-1">
                  <CodeEditor
                    language={interview.language}
                    initialValue={iv.initialCode}
                    readOnly={!live}
                    highlight={highlight}
                    onChange={handleChange}
                    editorRef={editorRef}
                  />
                </div>
              </section>
            </Panel>
            {isCoding && (
              <>
                <ResizeHandle vertical />
                <Panel id="output" defaultSize="32%" minSize="10%" collapsible collapsedSize="0%">
                  <div className="flex h-full min-h-0 flex-col">
                    <div className="flex h-8 shrink-0 items-center border-b border-ink-800 bg-ink-900 px-4 font-mono text-[11px] uppercase tracking-wider text-ink-400">Output</div>
                    <div className="min-h-0 flex-1"><Terminal lines={iv.terminal} run={iv.run} /></div>
                  </div>
                </Panel>
              </>
            )}
          </Group>
        </Panel>
        <ResizeHandle />

        <Panel id="interviewer" defaultSize="26%" minSize="18%" maxSize="45%">
          <InterviewerPanel
            messages={iv.messages}
            voice={voice}
            aiMode={aiMode}
            disabled={!live}
            onSend={iv.say}
            onJump={(meta) => setHighlight({ startLine: meta.startLine, endLine: meta.endLine, key: Date.now() })}
          />
        </Panel>
      </Group>

      {narrow && !smallScreenOk && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-ink-950/95 px-6 text-center" role="dialog" aria-modal="true" aria-labelledby="small-title">
          <div className="max-w-xs">
            <Laptop className="mx-auto h-10 w-10 text-signal" aria-hidden="true" />
            <h2 id="small-title" className="mt-4 text-lg font-semibold">Best on a laptop</h2>
            <p className="mt-2 text-sm text-ink-300">The interview room needs room for the problem, your code and the interviewer side by side. On a small screen it will feel cramped.</p>
            <button type="button" onClick={() => setSmallScreenOk(true)} className="mt-5 w-full rounded-md border border-ink-700 py-2.5 text-sm text-ink-100 hover:border-ink-600">Continue anyway</button>
          </div>
        </div>
      )}

      {confirmEnd && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-ink-100/40 px-6" role="dialog" aria-modal="true" aria-labelledby="end-title">
          <div className="toast-in w-full max-w-sm rounded-xl border border-ink-700 bg-ink-900 p-5 shadow-sm">
            <div className="flex items-center gap-2.5">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-fail/15"><PhoneOff className="h-4 w-4 text-fail" aria-hidden="true" /></span>
              <h2 id="end-title" className="text-base font-semibold">End the interview?</h2>
            </div>
            <p className="mt-3 text-sm text-ink-300">We'll lock your code and start writing your feedback report. You can't come back to this session afterwards.</p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmEnd(false)} className="rounded-md border border-ink-700 px-3 py-1.5 text-sm text-ink-300 hover:text-ink-100">Keep going</button>
              <button type="button" onClick={end} className="rounded-md bg-fail px-3 py-1.5 text-sm font-semibold text-ink-950">End and get report</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
