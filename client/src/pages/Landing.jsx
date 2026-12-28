import { ArrowRight, FileText, Lightbulb, ListChecks, Mic, Play, ScanSearch, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { SiteFooter, SiteHeader, useTitle } from '../components/ui.jsx';
import stats from '../lib/catalogueStats.json'; // written by `npm --prefix server run catalogue:export`
import { topicNote } from '../lib/problemList.js';

const number = (n) => n.toLocaleString('en-US');

// An illustrated, non-interactive version of the interview screen, so visitors see the product.
function ProductPreview() {
  const code = [
    ['def', ' two_sum(nums, target):'],
    ['    for', ' i in range(len(nums)):'],
    ['        for', ' j in range(i + 1, len(nums)):'],
    ['            if', ' nums[i] + nums[j] == target:'],
    ['                return', ' [i, j]'],
    ['    return', ' []'],
  ];
  return (
    <div className="relative overflow-hidden rounded-lg border border-ink-700 bg-ink-950 shadow-[0_1px_2px_rgba(0,0,0,0.04),0_8px_24px_-8px_rgba(0,0,0,0.12)]" aria-label="Preview of an interview in progress" role="img">
      <div className="flex h-9 items-center gap-2 border-b border-ink-800 bg-ink-900 px-3">
        <span className="h-2.5 w-2.5 rounded-full bg-ink-700" /><span className="h-2.5 w-2.5 rounded-full bg-ink-700" /><span className="h-2.5 w-2.5 rounded-full bg-ink-700" />
        <span className="ml-3 text-xs text-ink-400">Two Sum · Python</span>
        <span className="ml-auto font-mono text-xs text-ink-300">12:48</span>
        <span className="flex items-center gap-1 rounded bg-brand px-2 py-0.5 text-[11px] font-semibold text-white"><Play className="h-3 w-3 fill-current" />Run tests</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_15rem]">
        <div className="min-w-0 overflow-hidden border-ink-800 py-3 font-mono text-[11.5px] leading-6 sm:border-r">
          {code.map(([kw, rest], i) => {
            const flagged = i >= 1 && i <= 4;
            return (
              <div key={i} className={`flex pr-3 ${flagged ? 'interrupt-line border-l-2 border-alarm' : 'border-l-2 border-transparent'}`}>
                <span className="w-8 shrink-0 select-none pr-2 text-right text-ink-600">{i + 1}</span>
                <span className="whitespace-pre text-note">{kw}</span>
                <span className="whitespace-pre text-ink-100">{rest}</span>
              </div>
            );
          })}
          <div className="mx-3 mt-3 rounded-md border border-ink-800 bg-ink-950 px-3 py-2 text-[11px] leading-5">
            <div className="text-alarm">Time limit exceeded · 4/5 passed</div>
            <div className="text-ink-400">Test 5 (hidden) · 12,000 numbers · timeout</div>
          </div>
        </div>
        <div className="space-y-2.5 p-3 text-[12px] leading-relaxed">
          <div className="flex items-center gap-2">
            <span className="grid h-6 w-6 place-items-center rounded-full bg-signal-dim">
              <span className="flex h-3 items-center gap-[2px]">{[0, 1, 2].map((b) => <span key={b} className="voice-bar h-full w-[2px] rounded-full bg-signal" style={{ animationDelay: `${b * 0.12}s` }} />)}</span>
            </span>
            <span className="text-[11px] text-ink-300">Interviewer · speaking</span>
          </div>
          <div className="rounded-lg border border-alarm/40 bg-alarm-dim p-2.5">
            <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-alarm">Interruption · O(n²)</div>
            <p className="text-ink-100">Wait, look at lines 2 to 5. Isn't that O of n squared? Can we do better before running tests?</p>
          </div>
          <div className="ml-6 rounded-lg bg-ink-800 px-2.5 py-2 text-ink-100">I could store what I've seen in a hash map…</div>
          <p className="text-ink-300">Good. What would that cost you in space?</p>
        </div>
      </div>
    </div>
  );
}

const FEATURES = [
  { icon: Mic, title: 'Talk through your approach', body: 'Speak or type. The interviewer listens, asks follow-up questions and answers out loud, the way a person would on a video call.' },
  { icon: ScanSearch, title: 'Interrupted when you go off track', body: 'Start writing an O(n²) loop where a linear solution exists and it stops you, pointing at the lines in question.' },
  { icon: ShieldCheck, title: 'Code runs against real tests', body: `${number(stats.withTests)} problems have visible and hidden test cases. ${number(stats.withLargeInput)} of them include a large input, where a slow solution can run out of time.` },
  { icon: Lightbulb, title: 'Hints, one at a time', body: 'Each problem has graded hints. Using one is fine, but it is noted in your report, as it would be in a real interview.' },
  { icon: FileText, title: 'A written report afterwards', body: 'A hire or no-hire verdict, scores for problem solving, code quality, communication, testing and complexity, and notes on your code.' },
  { icon: ListChecks, title: 'Track what you have solved', body: "Tick problems off, mark them for revision and work through the topic roadmap or Striver's SDE sheet day by day." },
];

const STEPS = [
  { title: 'Choose a problem', body: `Pick one of ${number(stats.withTests)} problems with automatic tests, or one of ${number(stats.withoutTests)} more to talk through. Set the length: 30, 45 or 60 minutes.` },
  { title: 'Solve it out loud', body: 'Explain your idea first, then code it in Python, JavaScript or C++ and run it, against tests if the problem has them.' },
  { title: 'Read your report', body: 'See where you lost marks and which topics to practise next.' },
];

const TOPICS = [
  'Arrays', 'Strings', 'Linked List', 'Binary Search', 'Trees', 'Graphs',
  'Dynamic Programming', 'Greedy', 'Stack', 'Heap', 'Backtracking', 'System Design',
];

export default function Landing() {
  useTitle('');
  return (
    <div className="min-h-full">
      <SiteHeader />
      <main>
        <section className="border-b border-ink-800">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-14 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:py-20">
            <div>
              <p className="text-sm font-medium text-brand">Mock interviews for software engineers</p>
              <h1 className="mt-3 text-4xl font-semibold leading-tight tracking-tight text-balance sm:text-5xl">
                Practise coding interviews with an interviewer that talks back.
              </h1>
              <p className="mt-5 max-w-lg text-lg leading-relaxed text-ink-300">
                Solve a problem while explaining your thinking. The interviewer follows your code as you write it, asks questions, and stops you if your approach is too slow.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link to="/problems" className="flex items-center gap-2 rounded-md bg-brand px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#1d4ed8]">
                  Start an interview <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <a href="#how-it-works" className="rounded-md border border-ink-700 bg-ink-950 px-5 py-2.5 text-sm font-medium text-ink-100 transition-colors hover:bg-ink-900">
                  How it works
                </a>
              </div>
              <p className="mt-6 text-sm text-ink-400">Free, no account needed. Works best in Chrome or Edge on a laptop.</p>
            </div>
            <ProductPreview />
          </div>
        </section>

        <section className="border-b border-ink-800 bg-ink-900">
          <dl className="mx-auto grid max-w-6xl grid-cols-2 divide-ink-800 px-4 sm:grid-cols-4 sm:divide-x sm:px-6">
            {[[number(stats.withTests), 'problems with automatic tests'], [number(stats.withoutTests), 'more to talk through'], [number(stats.striverSde), "from Striver's SDE sheet"], ['3', 'languages: Python, JavaScript, C++']].map(([value, label]) => (
              <div key={label} className="py-6 sm:px-6 sm:first:pl-0">
                <dt className="sr-only">{label}</dt>
                <dd className="text-2xl font-semibold tracking-tight">{value}</dd>
                <dd className="mt-0.5 text-sm text-ink-400">{label}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section id="how-it-works" className="mx-auto max-w-6xl scroll-mt-16 px-4 py-16 sm:px-6 lg:py-20">
          <h2 className="text-3xl font-semibold tracking-tight">How it works</h2>
          <p className="mt-2 max-w-xl text-ink-300">A session follows the same shape as a real technical round and takes about 45 minutes.</p>
          <ol className="mt-10 grid gap-x-10 gap-y-8 md:grid-cols-3">
            {STEPS.map((step, i) => (
              <li key={step.title} className="border-t border-ink-800 pt-5">
                <span className="font-mono text-sm text-ink-400">Step {i + 1}</span>
                <h3 className="mt-1.5 text-lg font-semibold">{step.title}</h3>
                <p className="mt-1.5 leading-relaxed text-ink-300">{step.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="border-t border-ink-800 bg-ink-900">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
            <h2 className="text-3xl font-semibold tracking-tight">What you get</h2>
            <div className="mt-10 grid gap-x-12 gap-y-10 md:grid-cols-2">
              {FEATURES.map(({ icon: Icon, title, body }) => (
                <div key={title} className="flex gap-4">
                  <Icon className="mt-0.5 h-5 w-5 shrink-0 text-brand" aria-hidden="true" />
                  <div>
                    <h3 className="font-semibold">{title}</h3>
                    <p className="mt-1 leading-relaxed text-ink-300">{body}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="border-t border-ink-800">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="text-3xl font-semibold tracking-tight">Problems by topic</h2>
                <p className="mt-2 text-ink-300">Every common interview topic, from arrays to system design.</p>
              </div>
              <Link to="/problems" className="flex items-center gap-1 text-sm font-medium text-brand hover:underline">
                See all {Object.keys(stats.topics).length} topics <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
            <ul className="mt-8 grid grid-cols-1 gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
              {TOPICS.map((name) => (
                <li key={name} className="border-b border-ink-800">
                  <Link to="/problems" className="flex items-center justify-between gap-3 py-3.5 hover:text-brand">
                    <span className="font-medium">{name}</span>
                    <span className="text-right text-sm text-ink-400">{topicNote(stats.topics[name])}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="border-t border-ink-800 bg-ink-900">
          <div className="mx-auto flex max-w-6xl flex-col items-start gap-5 px-4 py-14 sm:flex-row sm:items-center sm:px-6">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">Try one interview today</h2>
              <p className="mt-1 text-ink-300">Pick an easy problem, talk it through, and read the report.</p>
            </div>
            <Link to="/problems" className="flex shrink-0 items-center gap-2 rounded-md bg-brand px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#1d4ed8] sm:ml-auto">
              Start an interview <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
