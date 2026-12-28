import { AlertTriangle, ArrowRight, Check, Download, Flag, Lightbulb, Link2, Loader2, Play, RotateCcw, Timer } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { SiteHeader, toast, useTitle } from '../components/ui.jsx';
import { api } from '../lib/api.js';
import { recordResult } from '../lib/history.js';
import { progressMessage, waitedMs } from '../lib/reportProgress.js';
import { builtInNote, missingReason, SCORE_LABELS, scoredKeys, verdictNote } from '../lib/scores.js';
import { testsPassed } from '../lib/testsPassed.js';

const VERDICT = {
  strong_hire: { label: 'Strong hire', tone: 'text-signal' },
  hire: { label: 'Hire', tone: 'text-signal' },
  lean_hire: { label: 'Lean hire', tone: 'text-note' },
  lean_no_hire: { label: 'Lean no hire', tone: 'text-alarm' },
  no_hire: { label: 'No hire', tone: 'text-fail' },
};

const RUN_LABEL = {
  accepted: 'All tests passed',
  completed: 'Ran successfully',
  wrong_answer: 'Wrong answer',
  runtime_error: 'Runtime error',
  compile_error: 'Did not compile',
  timeout: 'Time limit exceeded',
  memory_limit: 'Memory limit exceeded',
  unavailable: 'Could not run',
};

// ---- Radar chart -------------------------------------------------------------------------

function ScoreRadar({ scores }) {
  const keys = scoredKeys(scores); // one corner for each score that was given
  const size = 260;
  const centre = size / 2;
  const radius = 88;
  const point = (i, value) => {
    const angle = (Math.PI * 2 * i) / keys.length - Math.PI / 2;
    return [centre + Math.cos(angle) * radius * (value / 10), centre + Math.sin(angle) * radius * (value / 10)];
  };
  const polygon = (value) => keys.map((_, i) => point(i, value).join(',')).join(' ');
  const shape = keys.map((k, i) => point(i, scores[k]).join(',')).join(' ');

  return (
    <svg viewBox={`-70 -6 ${size + 140} ${size + 12}`} className="h-auto w-full max-w-[22rem]" role="img" aria-label={`Scores: ${keys.map((k) => `${SCORE_LABELS[k]} ${scores[k]} of 10`).join(', ')}`}>
      {[2.5, 5, 7.5, 10].map((v) => <polygon key={v} points={polygon(v)} fill="none" stroke="var(--color-ink-700)" strokeWidth="1" />)}
      {keys.map((_, i) => {
        const [x, y] = point(i, 10);
        return <line key={i} x1={centre} y1={centre} x2={x} y2={y} stroke="var(--color-ink-700)" strokeWidth="1" />;
      })}
      <polygon points={shape} fill="var(--color-signal)" fillOpacity="0.22" stroke="var(--color-signal)" strokeWidth="2" strokeLinejoin="round" />
      {keys.map((k, i) => {
        const [x, y] = point(i, scores[k]);
        return <circle key={k} cx={x} cy={y} r="3.5" fill="var(--color-signal)" />;
      })}
      {keys.map((k, i) => {
        const [x, y] = point(i, 12.4);
        const anchor = x < centre - 8 ? 'end' : x > centre + 8 ? 'start' : 'middle';
        return (
          <text key={k} x={x} y={y} textAnchor={anchor} dominantBaseline="middle" fontSize="11" fill="var(--color-ink-300)">
            {SCORE_LABELS[k]} <tspan fill="var(--color-ink-100)" fontWeight="600">{scores[k]}</tspan>
          </text>
        );
      })}
    </svg>
  );
}

// ---- Timeline ----------------------------------------------------------------------------

const mmss = (ms) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

function buildTimeline(interview) {
  if (!interview?.startedAt) return [];
  const start = new Date(interview.startedAt).getTime();
  const at = (value) => new Date(value || start).getTime() - start;
  const events = [{ t: 0, icon: Play, tone: 'text-ink-300', text: 'Interview started' }];
  for (const entry of interview.transcript || []) {
    if (entry.kind === 'interruption') {
      events.push({ t: at(entry.at), icon: AlertTriangle, tone: 'text-alarm', text: `Interrupted${entry.meta?.timeComplexity ? ` for ${entry.meta.timeComplexity}` : ''}${entry.meta?.startLine ? ` on lines ${entry.meta.startLine}–${entry.meta.endLine}` : ''}` });
    } else if (entry.role === 'system' && /revealed hint/i.test(entry.text)) {
      const n = entry.text.match(/hint (\d+) of (\d+)/i);
      events.push({ t: at(entry.at), icon: Lightbulb, tone: 'text-note', text: n ? `Used hint ${n[1]} of ${n[2]}` : 'Used a hint' });
    }
  }
  for (const run of interview.runs || []) {
    const good = run.status === 'accepted' || run.status === 'completed';
    events.push({
      t: at(run.at),
      icon: good ? Check : Timer,
      tone: good ? 'text-signal' : 'text-fail',
      text: `${RUN_LABEL[run.status] || run.status}${run.total ? ` · ${run.passed}/${run.total} tests` : ''}`,
    });
  }
  if (interview.endedAt) events.push({ t: at(interview.endedAt), icon: Flag, tone: 'text-ink-300', text: 'Interview ended' });
  return events.sort((a, b) => a.t - b.t);
}

function Timeline({ interview }) {
  const events = buildTimeline(interview);
  if (events.length < 2) return null;
  return (
    <section>
      <h2 className="text-sm font-medium text-ink-400">How the interview went</h2>
      <ol className="mt-3 space-y-0">
        {events.map((e, i) => {
          const Icon = e.icon;
          return (
            // eslint-disable-next-line react/no-array-index-key
            <li key={i} className="relative grid grid-cols-[3.25rem_1.5rem_1fr] items-start gap-2 pb-3 text-sm">
              <span className="pt-0.5 text-right font-mono text-xs text-ink-400">{mmss(e.t)}</span>
              <span className="relative flex justify-center">
                <Icon className={`relative z-10 mt-0.5 h-4 w-4 rounded-full bg-ink-950 ${e.tone}`} aria-hidden="true" />
                {i < events.length - 1 && <span className="absolute top-5 h-full w-px bg-ink-800" aria-hidden="true" />}
              </span>
              <span className="text-ink-100">{e.text}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

// ---- Page --------------------------------------------------------------------------------

function ScoreBar({ label, value, missing }) {
  if (typeof value !== 'number') {
    return (
      <div className="grid grid-cols-[7.5rem_1fr] items-center gap-3 text-sm">
        <span className="text-ink-300">{label}</span>
        <span className="text-ink-400">{missing}</span>
      </div>
    );
  }
  const tone = value >= 7 ? 'bg-signal' : value >= 5 ? 'bg-note' : 'bg-alarm';
  return (
    <div className="grid grid-cols-[7.5rem_1fr_1.5rem] items-center gap-3 text-sm">
      <span className="text-ink-300">{label}</span>
      <div className="h-1.5 rounded-full bg-ink-800" role="meter" aria-valuemin={0} aria-valuemax={10} aria-valuenow={value} aria-label={label}>
        <div className={`h-full rounded-full ${tone}`} style={{ width: `${value * 10}%` }} />
      </div>
      <span className="text-right font-mono tabular-nums">{value}</span>
    </div>
  );
}

function List({ title, items, marker, tone }) {
  if (!items?.length) return null;
  return (
    <section>
      <h2 className="text-sm font-medium text-ink-400">{title}</h2>
      <ul className="mt-2 space-y-2">
        {items.map((item) => (
          <li key={item} className="flex gap-2.5 text-sm leading-relaxed text-ink-100">
            <span className={`shrink-0 ${tone}`}>{marker}</span>
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function WritingReport({ interview, local }) {
  const [openedAt] = useState(Date.now);
  const [now, setNow] = useState(openedAt);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const waited = waitedMs({ now, openedAt, endedAt: interview?.endedAt });
  return (
    <div className="mx-auto mt-20 max-w-md text-center">
      <Loader2 className="mx-auto h-8 w-8 animate-spin text-signal" aria-hidden="true" />
      <h1 className="mt-6 text-xl font-semibold">Writing your report</h1>
      <p role="status" className="mt-2 text-sm text-ink-300">{progressMessage(waited)}</p>
      <p className="mt-4 font-mono text-sm tabular-nums text-ink-400" aria-label="Time so far">{mmss(waited)}</p>
      <p className="mt-4 text-xs text-ink-400">
        {local ? 'Keep this tab open: the report is written here.' : 'You can leave this page. The report will be waiting in My interviews.'}
      </p>
    </div>
  );
}

export default function Report() {
  const { id } = useParams();
  const [state, setState] = useState({ status: 'loading' });
  const [interview, setInterview] = useState(null);
  useTitle(interview?.problem?.title ? `Feedback: ${interview.problem.title}` : 'Your feedback');

  useEffect(() => {
    let cancelled = false;
    let timer;
    api.interview(id).then((data) => !cancelled && setInterview(data)).catch(() => {});

    const poll = async () => {
      try {
        const data = await api.report(id);
        if (cancelled) return;
        setState(data);
        if (data.status === 'queued') timer = setTimeout(poll, 2000);
        if (data.status === 'ready' && data.report) recordResult(id, data.report);
      } catch (err) {
        if (!cancelled) setState({ status: 'error', message: err.message });
      }
    };
    poll();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [id]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast(id.startsWith('local-') ? 'Link copied. This report is saved in this browser only, so it opens on this device.' : 'Link copied.', { tone: 'success' });
    } catch {
      toast('Could not copy the link. Copy it from the address bar instead.', { tone: 'error' });
    }
  };

  const shell = (children) => (
    <div className="min-h-full">
      <div className="print:hidden"><SiteHeader /></div>
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">{children}</main>
    </div>
  );

  if (state.status === 'loading') {
    return shell(<p role="status" className="mt-20 text-center text-sm text-ink-400"><Loader2 className="mr-2 inline h-4 w-4 animate-spin" aria-hidden="true" />Opening your report…</p>);
  }
  if (state.status === 'queued') return shell(<WritingReport interview={interview} local={id.startsWith('local-')} />);
  if (state.status === 'none') {
    return shell(<p className="mt-16 text-ink-300">This interview is still in progress. <Link className="text-signal hover:underline" to={`/interview/${id}`}>Return to it</Link> and end the session to get a report.</p>);
  }
  if (state.status !== 'ready') {
    return shell(<p role="alert" className="mt-16 text-fail">{state.message || 'Your report could not be written. Please try again later.'}</p>);
  }

  const r = state.report;
  const verdict = VERDICT[r.verdict] || VERDICT.lean_no_hire;
  const minutes = Math.max(1, Math.round((r.metrics?.durationSec || 0) / 60));
  const slug = interview?.problem?.slug;
  const date = interview?.startedAt ? new Date(interview.startedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }) : '';

  return shell(
    <>
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <button type="button" onClick={() => window.print()} className="flex items-center gap-1.5 rounded-md border border-ink-700 px-3 py-1.5 text-sm text-ink-100 hover:border-ink-600">
          <Download className="h-4 w-4" aria-hidden="true" />Download PDF
        </button>
        <button type="button" onClick={copyLink} className="flex items-center gap-1.5 rounded-md border border-ink-700 px-3 py-1.5 text-sm text-ink-100 hover:border-ink-600">
          <Link2 className="h-4 w-4" aria-hidden="true" />Copy link
        </button>
        {slug && (
          <Link to={`/problems/${slug}`} className="flex items-center gap-1.5 rounded-md border border-ink-700 px-3 py-1.5 text-sm text-ink-100 hover:border-ink-600">
            <RotateCcw className="h-4 w-4" aria-hidden="true" />Try this problem again
          </Link>
        )}
      </div>

      <header className="mt-8 border-b border-ink-800 pb-8">
        <p className="text-sm text-ink-400">{[interview?.candidateName, interview?.problem?.title, date].filter(Boolean).join(' · ')}</p>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h1 className={`text-4xl font-semibold tracking-tight ${verdict.tone}`}>{verdict.label}</h1>
            {verdictNote(r.scores) && <span className="text-sm text-ink-300">{verdictNote(r.scores)}</span>}
          </div>
          <div className="font-mono text-4xl font-semibold tabular-nums">{r.overall.toFixed(1)}<span className="text-lg text-ink-400">/10</span></div>
        </div>
        <p className="mt-5 leading-relaxed text-ink-100">{r.summary}</p>
        {r.generatedBy === 'heuristic' && (
          <p className="mt-3 rounded-md border border-ink-700 bg-ink-900 px-3 py-2 text-xs text-ink-300">
            {r.notice || builtInNote}
          </p>
        )}
      </header>

      <section className="grid items-center gap-8 border-b border-ink-800 py-8 md:grid-cols-[22rem_1fr]">
        <div className="flex justify-center"><ScoreRadar scores={r.scores} /></div>
        <div className="space-y-3">
          {Object.entries(SCORE_LABELS).map(([key, label]) => <ScoreBar key={key} label={label} value={r.scores[key]} missing={missingReason(r).label} />)}
          {typeof r.scores.communication !== 'number' && <p className="pt-1 text-xs leading-relaxed text-ink-400">{missingReason(r).why}</p>}
        </div>
      </section>

      <dl className="grid grid-cols-2 gap-x-6 gap-y-5 border-b border-ink-800 py-8 sm:grid-cols-4">
        {[
          ['Your time', r.timeComplexity],
          ['Your space', r.spaceComplexity],
          testsPassed(r.metrics),
          ['Interruptions', r.metrics?.interruptions ?? 0],
          ['Hints used', r.metrics?.hintsUsed ?? 0],
          ['Duration', `${minutes} min`],
          ['Runs', r.metrics?.runs ?? 0],
          ['Times you spoke', r.metrics?.candidateTurns ?? 0],
        ].map(([term, value]) => (
          <div key={term}>
            <dt className="text-xs text-ink-400">{term}</dt>
            <dd className="mt-1 font-mono text-sm">{value}</dd>
          </div>
        ))}
        <div className="col-span-2 sm:col-span-4">
          <dt className="text-xs text-ink-400">Optimal</dt>
          <dd className="mt-1 font-mono text-sm">{r.optimalComplexity}</dd>
        </div>
      </dl>

      <div className="grid gap-10 py-8 md:grid-cols-[1fr_17rem]">
        <div className="space-y-8">
          <List title="What went well" items={r.strengths} marker="+" tone="text-signal" />
          <List title="What to work on" items={r.improvements} marker="!" tone="text-alarm" />
          {r.codeReview?.length > 0 && (
            <section>
              <h2 className="text-sm font-medium text-ink-400">Line-by-line notes</h2>
              <ul className="mt-2 divide-y divide-ink-800 border-y border-ink-800">
                {r.codeReview.map((c) => (
                  <li key={`${c.lines}-${c.comment}`} className="grid grid-cols-[4.5rem_1fr] gap-3 py-2.5 text-sm">
                    <span className="font-mono text-note">L{c.lines}</span>
                    <span className="text-ink-100">{c.comment}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <List title="Practise next" items={r.nextSteps} marker="→" tone="text-note" />
        </div>
        <Timeline interview={interview} />
      </div>

      {interview?.finalCode?.trim() && (
        <section className="border-t border-ink-800 py-8">
          <h2 className="text-sm font-medium text-ink-400">Final submission</h2>
          <pre className="mt-2 overflow-x-auto rounded-lg border border-ink-800 bg-ink-900 p-4 font-mono text-[13px] leading-relaxed print:whitespace-pre-wrap">
            {interview.finalCode.split('\n').map((line, i) => (
              // eslint-disable-next-line react/no-array-index-key
              <div key={i}><span className="mr-4 inline-block w-6 select-none text-right text-ink-600">{i + 1}</span>{line}</div>
            ))}
          </pre>
        </section>
      )}

      <div className="flex flex-wrap gap-3 print:hidden">
        <Link to="/problems" className="inline-flex items-center gap-2 rounded-md bg-brand px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1d4ed8]">Start another interview<ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
        <Link to="/history" className="inline-flex items-center gap-2 rounded-md border border-ink-700 px-4 py-2.5 text-sm text-ink-100 hover:border-ink-600">See all my interviews</Link>
      </div>
      <p className="mt-8 hidden text-xs text-ink-400 print:block">Whiteboard · AI mock interview report · {window.location.href}</p>
    </>,
  );
}
