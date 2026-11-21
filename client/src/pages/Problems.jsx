import { CircleCheck, CircleDashed, Info, ListChecks, Search, SearchX, Shuffle, Trophy } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { SiteFooter, SiteHeader, Skeleton, toast, useTitle } from '../components/ui.jsx';
import { api, currentMode, onModeChange } from '../lib/api.js';
import { summarise, useProgress } from '../lib/progress.js';

const DIFFICULTY = { easy: 'text-signal', medium: 'text-note', hard: 'text-alarm' };
const PAGE_SIZE = 50;
const EMPTY_FILTERS = { q: '', difficulty: '', topic: '', sheet: '', tests: '' };
const selectClass = 'rounded-md border border-ink-700 bg-ink-950 px-2.5 py-2 text-sm text-ink-100 focus:border-signal focus:outline-none';

function Chip({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-full border px-3 py-1 text-xs transition-colors ${active ? 'border-signal bg-signal-dim text-signal' : 'border-ink-700 text-ink-300 hover:border-ink-600 hover:text-ink-100'}`}
    >
      {children}
    </button>
  );
}

function StatusIcon({ status }) {
  if (status === 'solved') return <CircleCheck className="h-4 w-4 text-signal" aria-label="Solved" />;
  if (status === 'attempted') return <CircleDashed className="h-4 w-4 text-note" aria-label="Attempted" />;
  return <span className="block h-4 w-4" aria-hidden="true" />;
}

function ProgressBar({ label, value, total }) {
  const pct = total ? Math.round((value / total) * 100) : 0;
  return (
    <div>
      <div className="flex items-baseline justify-between text-xs">
        <span className="text-ink-300">{label}</span>
        <span className="font-mono text-ink-400">{value} / {total}</span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-ink-800" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={value} aria-label={label}>
        <div className="h-full rounded-full bg-signal transition-[width]" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export default function Problems() {
  const navigate = useNavigate();
  const progress = useProgress();
  const stats = summarise(progress);
  const [meta, setMeta] = useState(null);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [search, setSearch] = useState('');
  const [list, setList] = useState({ items: [], total: 0, page: 1, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState(currentMode());
  const requestId = useRef(0);
  useTitle('Problems');
  useEffect(() => onModeChange(setMode), []);

  useEffect(() => {
    api.problemMeta().then(setMeta).catch((err) => toast(err.message, { tone: 'error' }));
  }, []);

  // Debounce typing so the list is not refetched on every keystroke.
  useEffect(() => {
    const timer = setTimeout(() => setFilters((f) => (f.q === search.trim() ? f : { ...f, q: search.trim() })), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const load = async (page, append) => {
    const id = requestId.current + 1;
    requestId.current = id;
    setLoading(true);
    try {
      const data = await api.problems({ ...filters, page, limit: PAGE_SIZE });
      if (requestId.current !== id) return; // a newer request superseded this one
      setList((prev) => (append ? { ...data, items: [...prev.items, ...data.items] } : data));
    } catch (err) {
      if (requestId.current === id) toast(err.message, { tone: 'error' });
    } finally {
      if (requestId.current === id) setLoading(false);
    }
  };

  useEffect(() => {
    load(1, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  const setFilter = (key, value) => setFilters((f) => ({ ...f, [key]: f[key] === value ? '' : value }));
  const filtersActive = Object.values(filters).some(Boolean);

  const surprise = async () => {
    if (!list.total) return;
    const index = Math.floor(Math.random() * list.total);
    const data = await api.problems({ ...filters, page: index + 1, limit: 1 });
    if (data.items[0]) navigate(`/problems/${data.items[0].slug}`);
  };

  let lastSection = null;

  return (
    <div className="flex min-h-full flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">Problems</h1>
            <p className="mt-1.5 text-ink-300">Pick a problem to set up your interview. Your progress is saved in this browser.</p>
          </div>
          <div className="w-full max-w-xs space-y-3 rounded-xl border border-ink-800 bg-ink-900 p-4 sm:w-72">
            <div className="flex items-center gap-2 text-sm font-medium"><Trophy className="h-4 w-4 text-signal" aria-hidden="true" />Your progress</div>
            <ProgressBar label="Solved overall" value={stats.solved} total={meta?.total ?? 1137} />
            {meta?.sheets.map((s) => <ProgressBar key={s.id} label={s.name} value={stats.bySheet[s.id] || 0} total={s.count} />)}
          </div>
        </div>

        {mode === 'standalone' && (
          <p className="mt-6 flex gap-2 rounded-lg border border-ink-700 bg-ink-900 px-4 py-3 text-sm text-ink-300">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-note" aria-hidden="true" />
            <span>Running in your browser right now: Python and JavaScript work fully and your sessions are saved on this device. C++ can't be run at the moment.</span>
          </p>
        )}

        <div className="mt-8 flex flex-wrap items-center gap-2">
          <Chip active={!filters.sheet && !filters.tests} onClick={() => setFilters((f) => ({ ...f, sheet: '', tests: '' }))}>
            All problems{meta ? ` · ${meta.total}` : ''}
          </Chip>
          {meta?.sheets.map((s) => (
            <Chip key={s.id} active={filters.sheet === s.id} onClick={() => setFilter('sheet', s.id)}>{s.name} · {s.count}</Chip>
          ))}
          <Chip active={filters.tests === '1'} onClick={() => setFilter('tests', '1')}>With automatic tests{meta ? ` · ${meta.withTests}` : ''}</Chip>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <div className="relative min-w-48 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search problems…"
              aria-label="Search problems"
              className="w-full rounded-md border border-ink-700 bg-ink-950 py-2 pl-9 pr-3 text-sm placeholder:text-ink-400 focus:border-signal focus:outline-none"
            />
          </div>
          <select aria-label="Topic" value={filters.topic} onChange={(e) => setFilters((f) => ({ ...f, topic: e.target.value }))} className={selectClass}>
            <option value="">All topics</option>
            {meta?.topics.map((t) => <option key={t.name} value={t.name}>{t.name} ({t.count})</option>)}
          </select>
          <select aria-label="Difficulty" value={filters.difficulty} onChange={(e) => setFilters((f) => ({ ...f, difficulty: e.target.value }))} className={selectClass}>
            <option value="">Any difficulty</option>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
        </div>

        <div className="mt-4 flex items-center justify-between text-xs text-ink-400">
          <span aria-live="polite">{loading && !list.items.length ? 'Loading problems…' : `${list.total.toLocaleString()} problem${list.total === 1 ? '' : 's'}`}</span>
          <span className="flex gap-4">
            {filtersActive && (
              <button type="button" className="hover:text-ink-100" onClick={() => { setSearch(''); setFilters(EMPTY_FILTERS); }}>Clear filters</button>
            )}
            <button type="button" className="flex items-center gap-1.5 text-signal hover:underline disabled:opacity-40" disabled={!list.total} onClick={surprise}>
              <Shuffle className="h-3.5 w-3.5" aria-hidden="true" />Surprise me
            </button>
          </span>
        </div>

        <div className="mt-2 overflow-hidden rounded-xl border border-ink-800">
          <div className="hidden grid-cols-[2.5rem_minmax(0,1fr)_10rem_5rem_5.5rem] gap-3 border-b border-ink-800 bg-ink-900 px-4 py-2.5 text-xs font-medium text-ink-400 sm:grid">
            <span>Status</span><span>Title</span><span>Topic</span><span>Tests</span><span className="text-right">Difficulty</span>
          </div>
          <ul>
            {list.items.map((p) => {
              const header = p.sheetSection && p.sheetSection !== lastSection ? p.sheetSection : null;
              if (p.sheetSection) lastSection = p.sheetSection;
              return (
                <li key={p.slug} className="border-t border-ink-800 first:border-t-0">
                  {header && <div className="bg-ink-900/70 px-4 py-1.5 font-mono text-[11px] uppercase tracking-wider text-ink-400">{header}</div>}
                  <Link
                    to={`/problems/${p.slug}`}
                    className="grid grid-cols-[2rem_minmax(0,1fr)_5rem] items-center gap-3 px-4 py-3 transition-colors hover:bg-ink-900 sm:grid-cols-[2.5rem_minmax(0,1fr)_10rem_5rem_5.5rem]"
                  >
                    <StatusIcon status={progress[p.slug]?.status} />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{p.title}</span>
                      <span className="block truncate text-xs text-ink-400 sm:hidden">{p.topic}</span>
                    </span>
                    <span className="hidden truncate text-sm text-ink-300 sm:block">{p.type === 'system-design' ? 'System design' : p.topic}</span>
                    <span className="hidden sm:block">
                      {p.hasTests && <span className="inline-flex items-center gap-1 rounded border border-ink-700 px-1.5 py-0.5 text-[11px] text-ink-300" title="Graded by automatic tests"><ListChecks className="h-3 w-3" aria-hidden="true" />Tests</span>}
                    </span>
                    <span className={`text-right text-xs font-medium capitalize ${DIFFICULTY[p.difficulty]}`}>{p.difficulty}</span>
                  </Link>
                </li>
              );
            })}
            {loading && list.items.length === 0 && Array.from({ length: 10 }, (_, i) => (
              <li key={i} className="flex items-center gap-4 border-t border-ink-800 px-4 py-3.5 first:border-t-0">
                <Skeleton className="h-4 w-4 rounded-full" />
                <Skeleton className={['h-3.5 w-1/3', 'h-3.5 w-1/2', 'h-3.5 w-2/5'][i % 3]} />
                <Skeleton className="ml-auto h-3 w-12" />
              </li>
            ))}
            {!loading && list.items.length === 0 && (
              <li className="flex flex-col items-center gap-2 px-4 py-14 text-center text-sm text-ink-400">
                <SearchX className="h-6 w-6" aria-hidden="true" />
                No problems match those filters.
              </li>
            )}
          </ul>
        </div>

        {list.page < list.pages && (
          <button
            type="button"
            disabled={loading}
            onClick={() => load(list.page + 1, true)}
            className="mt-4 w-full rounded-lg border border-ink-700 py-2.5 text-sm text-ink-300 hover:border-ink-600 hover:text-ink-100 disabled:opacity-50"
          >
            {loading ? 'Loading…' : `Show more (${(list.total - list.items.length).toLocaleString()} left)`}
          </button>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
