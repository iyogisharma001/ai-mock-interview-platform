import { ArrowRight, CircleDashed, FileText, History as HistoryIcon, PlayCircle, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { SiteFooter, SiteHeader, useTitle } from '../components/ui.jsx';
import { languageLabel } from '../lib/api.js';
import { readHistory, removeFromHistory } from '../lib/history.js';

const VERDICT = {
  strong_hire: ['Strong hire', 'text-signal'],
  hire: ['Hire', 'text-signal'],
  lean_hire: ['Lean hire', 'text-note'],
  lean_no_hire: ['Lean no hire', 'text-alarm'],
  no_hire: ['No hire', 'text-fail'],
};
const DIFFICULTY = { easy: 'text-signal', medium: 'text-note', hard: 'text-alarm' };

/** Small line chart of overall scores, oldest to newest. */
function Trend({ scores }) {
  if (scores.length < 2) return <p className="text-xs text-ink-400">Finish two interviews to see your trend.</p>;
  const w = 260;
  const h = 64;
  const step = w / (scores.length - 1);
  const y = (v) => h - 6 - (v / 10) * (h - 12);
  const points = scores.map((v, i) => `${i * step},${y(v)}`).join(' ');
  return (
    <svg viewBox={`-4 0 ${w + 8} ${h}`} className="h-16 w-full" role="img" aria-label={`Overall scores over time: ${scores.join(', ')}`}>
      <line x1="0" x2={w} y1={y(5)} y2={y(5)} stroke="var(--color-ink-700)" strokeDasharray="3 4" />
      <polyline points={points} fill="none" stroke="var(--color-signal)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      {scores.map((v, i) => <circle key={i} cx={i * step} cy={y(v)} r="3" fill="var(--color-signal)" />)}
    </svg>
  );
}

export default function History() {
  useTitle('My interviews');
  const [entries, setEntries] = useState(readHistory);
  const finished = entries.filter((e) => typeof e.overall === 'number');
  const average = finished.length ? finished.reduce((sum, e) => sum + e.overall, 0) / finished.length : null;
  const best = finished.length ? Math.max(...finished.map((e) => e.overall)) : null;
  const trend = [...finished].reverse().slice(-12).map((e) => e.overall);

  const remove = (id) => {
    removeFromHistory(id);
    setEntries(readHistory());
  };

  return (
    <div className="flex min-h-full flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-10 sm:px-6">
        <h1 className="text-3xl font-semibold tracking-tight">My interviews</h1>
        <p className="mt-1.5 text-ink-300">Every session you've started in this browser, with your scores.</p>

        {entries.length === 0 ? (
          <div className="mt-12 flex flex-col items-center rounded-xl border border-dashed border-ink-700 px-6 py-16 text-center">
            <HistoryIcon className="h-8 w-8 text-ink-400" aria-hidden="true" />
            <p className="mt-4 font-medium">No interviews yet</p>
            <p className="mt-1 text-sm text-ink-400">Your sessions and scores will appear here.</p>
            <Link to="/problems" className="mt-6 inline-flex items-center gap-2 rounded-md bg-signal px-4 py-2.5 text-sm font-semibold text-ink-950 transition hover:brightness-110">
              Start your first interview<ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <>
            <section className="mt-8 grid gap-4 sm:grid-cols-[repeat(3,minmax(0,1fr))_minmax(0,1.6fr)]">
              {[
                ['Interviews', entries.length],
                ['Average score', average === null ? '–' : average.toFixed(1)],
                ['Best score', best === null ? '–' : best.toFixed(1)],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl border border-ink-800 bg-ink-900 p-4">
                  <div className="text-xs text-ink-400">{label}</div>
                  <div className="mt-1 font-mono text-2xl font-semibold tabular-nums">{value}</div>
                </div>
              ))}
              <div className="rounded-xl border border-ink-800 bg-ink-900 p-4">
                <div className="text-xs text-ink-400">Score trend</div>
                <div className="mt-2"><Trend scores={trend} /></div>
              </div>
            </section>

            <ul className="mt-8 divide-y divide-ink-800 overflow-hidden rounded-xl border border-ink-800">
              {entries.map((e) => {
                const done = typeof e.overall === 'number';
                const [verdictLabel, verdictTone] = VERDICT[e.verdict] || ['', ''];
                return (
                  <li key={e.id} className="group flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3.5 hover:bg-ink-900">
                    <Link to={done ? `/report/${e.id}` : `/interview/${e.id}`} className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{e.title}</span>
                      <span className="mt-0.5 block text-xs text-ink-400">
                        <span className={`capitalize ${DIFFICULTY[e.difficulty] || ''}`}>{e.difficulty}</span>
                        {' · '}{languageLabel(e.language)}
                        {' · '}{new Date(e.startedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </Link>
                    {done ? (
                      <span className="flex items-center gap-3 text-sm">
                        <span className={`hidden sm:inline ${verdictTone}`}>{verdictLabel}</span>
                        <span className="font-mono font-semibold tabular-nums">{e.overall.toFixed(1)}</span>
                        <Link to={`/report/${e.id}`} className="flex items-center gap-1 rounded-md border border-ink-700 px-2.5 py-1 text-xs text-ink-300 hover:text-ink-100"><FileText className="h-3.5 w-3.5" aria-hidden="true" />Report</Link>
                      </span>
                    ) : (
                      <span className="flex items-center gap-3 text-sm">
                        <span className="flex items-center gap-1 text-xs text-ink-400"><CircleDashed className="h-3.5 w-3.5" aria-hidden="true" />Not finished</span>
                        <Link to={`/interview/${e.id}`} className="flex items-center gap-1 rounded-md border border-ink-700 px-2.5 py-1 text-xs text-ink-300 hover:text-ink-100"><PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />Resume</Link>
                      </span>
                    )}
                    <button type="button" onClick={() => remove(e.id)} className="rounded p-1 text-ink-400 opacity-0 transition hover:bg-ink-800 hover:text-fail focus:opacity-100 group-hover:opacity-100" aria-label={`Remove ${e.title} from this list`} title="Remove from this list">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                );
              })}
            </ul>
            <p className="mt-3 text-xs text-ink-400">This list lives in this browser. Removing an item only hides it here.</p>
          </>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
