// The problem sheet: every problem grouped into steps (by topic, or by day for Striver's SDE sheet),
// each step a collapsible card with its own progress, and rows you can tick, star and start.
import {
  ArrowRight, Check, ChevronDown, ChevronsDownUp, ChevronsUpDown, Info, Lightbulb, ListChecks, Mic, RotateCw, Search, SearchX, Shuffle, Star,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { SiteFooter, SiteHeader, Skeleton, toast, useTitle } from '../components/ui.jsx';
import { currentMode, onModeChange } from '../lib/api.js';
import { toggleRevision, toggleSolved, useProgress } from '../lib/progress.js';
import { loadCatalogue } from '../standalone/catalogue.js';

// The order topics are learnt in, so the topic sheet reads like a roadmap.
const TOPIC_ORDER = [
  'Arrays', 'Hashing', 'Sorting', 'Two Pointers', 'Sliding Window', 'Prefix Sum', 'Matrix', 'Strings', 'Math', 'Bit Manipulation',
  'Binary Search', 'Linked List', 'Stack', 'Queue', 'Backtracking', 'Greedy', 'Intervals', 'Heap', 'Trees', 'Binary Search Tree',
  'Graphs', 'Union Find', 'Dynamic Programming', 'Trie', 'Design', 'System Design',
];
const DIFFICULTIES = ['easy', 'medium', 'hard'];
const DIFF_RANK = { easy: 0, medium: 1, hard: 2 };
const DIFF_STYLE = {
  easy: { text: 'text-signal', pill: 'bg-signal/10 text-signal', bar: 'bg-signal', label: 'Easy' },
  medium: { text: 'text-medium', pill: 'bg-medium/10 text-medium', bar: 'bg-medium', label: 'Medium' },
  hard: { text: 'text-fail', pill: 'bg-fail/10 text-fail', bar: 'bg-fail', label: 'Hard' },
};
const SHEET_TABS = [
  { id: 'topics', label: 'Topic-wise roadmap' },
  { id: 'striver-sde', label: "Striver's SDE Sheet" },
];
const STATUS_FILTERS = [
  { id: '', label: 'All' },
  { id: 'todo', label: 'Unsolved' },
  { id: 'solved', label: 'Solved' },
  { id: 'revision', label: 'Revision' },
];

function Bar({ value, total, className = 'bg-brand', height = 'h-1.5' }) {
  const pct = total ? Math.round((value / total) * 100) : 0;
  return (
    <div className={`${height} w-full overflow-hidden rounded-full bg-ink-800`} role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={value}>
      <div className={`h-full rounded-full transition-[width] duration-500 ${className}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

function Segmented({ value, onChange, options, label }) {
  return (
    <div className="flex rounded-lg border border-ink-800 bg-ink-900 p-0.5" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          onClick={() => onChange(o.id)}
          className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${value === o.id ? 'bg-ink-700 text-ink-100' : 'text-ink-400 hover:text-ink-100'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function ProblemRow({ problem, entry }) {
  const solved = entry?.status === 'solved';
  const style = DIFF_STYLE[problem.difficulty];
  return (
    <li className={`grid grid-cols-[2.25rem_minmax(0,1fr)_auto] items-center gap-2 border-t border-ink-800 px-3 py-2.5 transition-colors sm:grid-cols-[3.75rem_minmax(0,1fr)_6.5rem_3.5rem_5.5rem] sm:px-4 ${solved ? 'bg-signal/[0.04]' : 'hover:bg-ink-850'}`}>
      <button
        type="button"
        role="checkbox"
        aria-checked={solved}
        aria-label={`Mark ${problem.title} as ${solved ? 'not solved' : 'solved'}`}
        onClick={() => toggleSolved(problem)}
        className={`grid h-5 w-5 place-items-center rounded-md border transition-colors ${solved ? 'border-signal bg-signal text-ink-950' : entry?.status === 'attempted' ? 'border-medium/70 hover:border-medium' : 'border-ink-600 hover:border-ink-400'}`}
      >
        {solved && <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />}
      </button>
      <div className="min-w-0">
        <Link to={`/problems/${problem.slug}`} className={`block truncate text-sm font-medium hover:text-brand ${solved ? 'text-ink-300' : 'text-ink-100'}`}>
          {problem.title}
        </Link>
        <div className="mt-0.5 flex items-center gap-2.5 text-[11px] text-ink-400">
          {entry?.status === 'attempted' && <span className="text-medium">Attempted</span>}
          {problem.hasTests && <span className="flex items-center gap-1" title="Graded by automatic tests"><ListChecks className="h-3 w-3" aria-hidden="true" />Tests</span>}
          {problem.hints > 0 && <span className="flex items-center gap-1"><Lightbulb className="h-3 w-3" aria-hidden="true" />{problem.hints} hint{problem.hints === 1 ? '' : 's'}</span>}
          <span className={`sm:hidden ${style.text}`}>{style.label}</span>
        </div>
      </div>
      <Link
        to={`/problems/${problem.slug}`}
        className="flex items-center justify-center gap-1.5 rounded-lg border border-brand/40 bg-brand-dim px-2.5 py-1.5 text-xs font-semibold text-note transition-colors hover:border-brand hover:bg-brand hover:text-white"
        aria-label={`Start a mock interview on ${problem.title}`}
      >
        <Mic className="h-3.5 w-3.5" aria-hidden="true" /><span className="hidden sm:inline">Interview</span>
      </Link>
      <button
        type="button"
        onClick={() => toggleRevision(problem)}
        aria-pressed={!!entry?.revision}
        aria-label={entry?.revision ? 'Remove from revision' : 'Add to revision'}
        title={entry?.revision ? 'Remove from revision' : 'Mark for revision'}
        className="hidden justify-self-center rounded-md p-1.5 text-ink-400 transition-colors hover:bg-ink-800 hover:text-medium sm:block"
      >
        <Star className={`h-4 w-4 ${entry?.revision ? 'fill-medium text-medium' : ''}`} aria-hidden="true" />
      </button>
      <span className={`hidden justify-self-end rounded-full px-2.5 py-0.5 text-[11px] font-semibold sm:block ${style.pill}`}>{style.label}</span>
    </li>
  );
}

function StepCard({ index, step, open, onToggle, progress }) {
  const done = step.problems.filter((p) => progress[p.slug]?.status === 'solved').length;
  const total = step.total;
  const complete = done === total && total > 0;
  return (
    <section className={`overflow-hidden rounded-xl border bg-ink-900 transition-colors ${open ? 'border-ink-700' : 'border-ink-800 hover:border-ink-700'}`}>
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-3 px-4 py-3.5 text-left sm:gap-4 sm:px-5">
        <ChevronDown className={`h-4 w-4 shrink-0 text-ink-400 transition-transform ${open ? '' : '-rotate-90'}`} aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="block font-mono text-[10.5px] uppercase tracking-wider text-ink-400">Step {index + 1}</span>
          <span className="block truncate font-semibold text-ink-100">{step.name}</span>
        </span>
        <span className="hidden w-40 sm:block"><Bar value={done} total={total} className={complete ? 'bg-signal' : 'bg-brand'} /></span>
        <span className={`w-14 text-right font-mono text-xs ${complete ? 'text-signal' : 'text-ink-300'}`}>{done} / {total}</span>
      </button>
      {open && (
        <div>
          <div className="hidden grid-cols-[3.75rem_minmax(0,1fr)_6.5rem_3.5rem_5.5rem] gap-2 border-t border-ink-800 bg-ink-950/50 px-4 py-2 text-[11px] font-medium uppercase tracking-wider text-ink-400 sm:grid">
            <span>Status</span><span>Problem</span><span className="text-center">Practice</span><span className="text-center">Revise</span><span className="text-right">Difficulty</span>
          </div>
          <ul>{step.visible.map((p) => <ProblemRow key={p.slug} problem={p} entry={progress[p.slug]} />)}</ul>
        </div>
      )}
    </section>
  );
}

export default function Problems() {
  const navigate = useNavigate();
  const progress = useProgress();
  const [catalogue, setCatalogue] = useState(null);
  const [failed, setFailed] = useState(false);
  const [sheet, setSheet] = useState(() => {
    try { return localStorage.getItem('whiteboard:sheet') || 'topics'; } catch { return 'topics'; }
  });
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const [status, setStatus] = useState('');
  const [testsOnly, setTestsOnly] = useState(false);
  const [open, setOpen] = useState(() => new Set([0]));
  const [mode, setMode] = useState(currentMode());
  useTitle('Problem sheet');
  useEffect(() => onModeChange(setMode), []);

  const load = () => {
    setFailed(false);
    loadCatalogue()
      .then(({ problems }) => setCatalogue(problems.map((p) => ({
        slug: p.slug, title: p.title, type: p.type, difficulty: p.difficulty, topic: p.type === 'system-design' ? 'System Design' : p.topic,
        sheets: p.sheets, sheetSection: p.sheetSection, hasTests: p.testCases.length > 0, hints: p.hints.length,
      }))))
      .catch(() => { setFailed(true); toast("Couldn't load the problems. Check your connection and try again.", { tone: 'error' }); });
  };
  useEffect(load, []);

  useEffect(() => {
    try { localStorage.setItem('whiteboard:sheet', sheet); } catch { /* not important */ }
    setOpen(new Set([0]));
  }, [sheet]);

  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim().toLowerCase()), 200);
    return () => clearTimeout(timer);
  }, [search]);

  // Problems in the selected sheet, grouped into ordered steps.
  const steps = useMemo(() => {
    if (!catalogue) return [];
    const groups = new Map();
    if (sheet === 'topics') {
      for (const p of catalogue) {
        if (!groups.has(p.topic)) groups.set(p.topic, []);
        groups.get(p.topic).push(p);
      }
      const rank = (t) => (TOPIC_ORDER.includes(t) ? TOPIC_ORDER.indexOf(t) : TOPIC_ORDER.length);
      return [...groups].sort(([a], [b]) => rank(a) - rank(b)).map(([name, problems]) => ({
        name, problems: [...problems].sort((a, b) => DIFF_RANK[a.difficulty] - DIFF_RANK[b.difficulty]),
      }));
    }
    for (const p of catalogue) {
      if (!p.sheets.includes(sheet)) continue;
      const name = p.sheetSection || 'Other';
      if (!groups.has(name)) groups.set(name, []);
      groups.get(name).push(p);
    }
    const day = (name) => Number(/Day (\d+)/.exec(name)?.[1] ?? 999);
    return [...groups].sort(([a], [b]) => day(a) - day(b)).map(([name, problems]) => ({ name: name.replace(/^Day \d+:\s*/, ''), problems }));
  }, [catalogue, sheet]);

  const filtering = Boolean(query || difficulty || status || testsOnly);
  const shown = useMemo(() => steps.map((step) => ({
    ...step,
    total: step.problems.length,
    visible: step.problems.filter((p) => {
      const entry = progress[p.slug];
      return (!query || p.title.toLowerCase().includes(query))
        && (!difficulty || p.difficulty === difficulty)
        && (!testsOnly || p.hasTests)
        && (!status || (status === 'solved' ? entry?.status === 'solved' : status === 'todo' ? entry?.status !== 'solved' : entry?.revision));
    }),
  })), [steps, progress, query, difficulty, status, testsOnly]);

  // Overall and per-difficulty progress for the selected sheet.
  const totals = useMemo(() => {
    const all = steps.flatMap((s) => s.problems);
    const t = { total: all.length, solved: 0, revision: 0 };
    for (const d of DIFFICULTIES) t[d] = { total: 0, solved: 0 };
    for (const p of all) {
      const entry = progress[p.slug];
      t[p.difficulty].total += 1;
      if (entry?.status === 'solved') { t.solved += 1; t[p.difficulty].solved += 1; }
      if (entry?.revision) t.revision += 1;
    }
    return t;
  }, [steps, progress]);

  // The most recently opened problem that isn't solved yet.
  const resume = useMemo(() => {
    if (!catalogue) return null;
    const [slug] = Object.entries(progress)
      .filter(([, e]) => e.status === 'attempted' && e.at)
      .sort(([, a], [, b]) => b.at - a.at)[0] || [];
    return slug ? catalogue.find((p) => p.slug === slug) : null;
  }, [catalogue, progress]);

  const matches = shown.reduce((n, s) => n + s.visible.length, 0);
  const pct = totals.total ? Math.round((totals.solved / totals.total) * 100) : 0;
  const toggle = (i) => setOpen((prev) => {
    const next = new Set(prev);
    if (next.has(i)) next.delete(i); else next.add(i);
    return next;
  });
  const allOpen = open.size >= steps.length;

  const surprise = () => {
    const pool = shown.flatMap((s) => s.visible).filter((p) => progress[p.slug]?.status !== 'solved');
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick) navigate(`/problems/${pick.slug}`);
    else toast('Nothing unsolved matches those filters.', { tone: 'info' });
  };

  return (
    <div className="flex min-h-full flex-col">
      <SiteHeader />
      <main className={`mx-auto w-full max-w-6xl flex-1 px-4 pt-8 sm:px-6 ${resume ? 'pb-28' : 'pb-12'}`}>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Problem sheet</h1>
            <p className="mt-1.5 text-ink-300">Work through it step by step. Tick what you've solved, star what to revise, and practise any problem as a live interview.</p>
          </div>
          <div className="flex rounded-xl border border-ink-800 bg-ink-900 p-1" role="tablist" aria-label="Sheet">
            {SHEET_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={sheet === t.id}
                onClick={() => setSheet(t.id)}
                className={`rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${sheet === t.id ? 'bg-brand text-white' : 'text-ink-300 hover:text-ink-100'}`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Progress overview */}
        <div className="mt-6 grid gap-3 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,2fr)]">
          <div className="rounded-2xl border border-ink-800 bg-gradient-to-br from-ink-900 to-ink-850 p-5">
            <div className="flex items-baseline justify-between">
              <span className="text-sm text-ink-300">Your progress</span>
              <span className="font-mono text-xs text-ink-400">{totals.solved} / {totals.total} solved</span>
            </div>
            <div className="mt-2 text-4xl font-bold tracking-tight">{pct}<span className="text-xl text-ink-400">%</span></div>
            <div className="mt-3"><Bar value={totals.solved} total={totals.total} height="h-2.5" className="bg-gradient-to-r from-brand to-signal" /></div>
            <div className="mt-3 flex gap-4 text-xs text-ink-400">
              <span>{steps.length} steps</span>
              <span className="flex items-center gap-1"><Star className="h-3 w-3 fill-medium text-medium" aria-hidden="true" />{totals.revision} to revise</span>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {DIFFICULTIES.map((d) => (
              <div key={d} className="flex flex-col justify-between rounded-2xl border border-ink-800 bg-ink-900 p-4">
                <span className={`text-sm font-semibold ${DIFF_STYLE[d].text}`}>{DIFF_STYLE[d].label}</span>
                <span className="mt-3 text-2xl font-bold tracking-tight">{totals[d].solved}<span className="text-sm font-medium text-ink-400"> / {totals[d].total}</span></span>
                <span className="mt-2"><Bar value={totals[d].solved} total={totals[d].total} className={DIFF_STYLE[d].bar} /></span>
              </div>
            ))}
          </div>
        </div>

        {mode === 'standalone' && (
          <p className="mt-4 flex gap-2 rounded-xl border border-ink-800 bg-ink-900 px-4 py-3 text-sm text-ink-300">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-note" aria-hidden="true" />
            <span>Running in your browser right now: Python and JavaScript work fully and your sessions are saved on this device. C++ can't be run at the moment.</span>
          </p>
        )}

        {/* Toolbar */}
        <div className="z-30 lg:sticky lg:top-[4.75rem] -mx-1 mt-6 flex flex-wrap items-center gap-2 rounded-xl bg-ink-950/90 px-1 py-2 backdrop-blur">
          <div className="relative min-w-48 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search problems…"
              aria-label="Search problems"
              className="w-full rounded-lg border border-ink-800 bg-ink-900 py-2 pl-9 pr-3 text-sm placeholder:text-ink-400 focus:border-brand focus:outline-none"
            />
          </div>
          <Segmented label="Difficulty" value={difficulty} onChange={setDifficulty} options={[{ id: '', label: 'Any' }, ...DIFFICULTIES.map((d) => ({ id: d, label: DIFF_STYLE[d].label }))]} />
          <Segmented label="Status" value={status} onChange={setStatus} options={STATUS_FILTERS} />
          <button
            type="button"
            aria-pressed={testsOnly}
            onClick={() => setTestsOnly((v) => !v)}
            className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${testsOnly ? 'border-brand bg-brand-dim text-note' : 'border-ink-800 bg-ink-900 text-ink-300 hover:text-ink-100'}`}
          >
            <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />With tests
          </button>
          <button
            type="button"
            onClick={() => setOpen(allOpen ? new Set() : new Set(steps.map((_, i) => i)))}
            className="flex items-center gap-1.5 rounded-lg border border-ink-800 bg-ink-900 px-3 py-2 text-xs font-medium text-ink-300 hover:text-ink-100"
            title={allOpen ? 'Collapse all steps' : 'Expand all steps'}
          >
            {allOpen ? <ChevronsDownUp className="h-3.5 w-3.5" aria-hidden="true" /> : <ChevronsUpDown className="h-3.5 w-3.5" aria-hidden="true" />}
            {allOpen ? 'Collapse' : 'Expand'}
          </button>
          <button type="button" onClick={surprise} className="flex items-center gap-1.5 rounded-lg border border-ink-800 bg-ink-900 px-3 py-2 text-xs font-medium text-ink-300 hover:text-ink-100" title="Open a random unsolved problem">
            <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />Random
          </button>
        </div>

        {filtering && catalogue && (
          <p className="mt-2 text-xs text-ink-400" aria-live="polite">
            {matches.toLocaleString()} matching problem{matches === 1 ? '' : 's'} ·{' '}
            <button type="button" className="text-note hover:underline" onClick={() => { setSearch(''); setQuery(''); setDifficulty(''); setStatus(''); setTestsOnly(false); }}>Clear filters</button>
          </p>
        )}

        {/* Steps */}
        <div className="mt-3 space-y-2.5">
          {!catalogue && !failed && Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="flex items-center gap-4 rounded-xl border border-ink-800 bg-ink-900 px-5 py-4">
              <Skeleton className="h-4 w-4" />
              <div className="flex-1 space-y-2"><Skeleton className="h-2.5 w-12" /><Skeleton className={['h-4 w-40', 'h-4 w-56', 'h-4 w-32'][i % 3]} /></div>
              <Skeleton className="hidden h-1.5 w-40 sm:block" />
            </div>
          ))}
          {failed && (
            <div className="flex flex-col items-center gap-3 rounded-xl border border-ink-800 bg-ink-900 px-4 py-12 text-center text-sm text-ink-300">
              Couldn't load the problems.
              <button type="button" onClick={load} className="flex items-center gap-1.5 rounded-lg bg-brand px-3.5 py-2 font-semibold text-white"><RotateCw className="h-4 w-4" aria-hidden="true" />Try again</button>
            </div>
          )}
          {shown.map((step, i) => (filtering && step.visible.length === 0 ? null : (
            <StepCard key={`${sheet}-${step.name}`} index={i} step={step} progress={progress} open={(filtering && !!query) || open.has(i)} onToggle={() => toggle(i)} />
          )))}
          {catalogue && filtering && matches === 0 && (
            <div className="flex flex-col items-center gap-2 rounded-xl border border-ink-800 bg-ink-900 px-4 py-14 text-center text-sm text-ink-400">
              <SearchX className="h-6 w-6" aria-hidden="true" />No problems match those filters.
            </div>
          )}
        </div>
      </main>

      {resume && (
        <div className="pointer-events-none fixed inset-x-0 bottom-4 z-40 px-4">
          <Link
            to={`/problems/${resume.slug}`}
            className="pointer-events-auto mx-auto flex max-w-3xl items-center gap-3 rounded-xl bg-gradient-to-r from-brand to-[#2563eb] px-4 py-3 text-white shadow-2xl shadow-brand/20 transition hover:brightness-110"
          >
            <span className="min-w-0 flex-1">
              <span className="block text-[11px] font-medium text-white/75">Continue where you left off</span>
              <span className="block truncate font-semibold">{resume.title}</span>
            </span>
            <ArrowRight className="h-5 w-5 shrink-0" aria-hidden="true" />
          </Link>
        </div>
      )}
      <SiteFooter />
    </div>
  );
}
