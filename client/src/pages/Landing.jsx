import { ArrowRight, FileText, Lightbulb, ListChecks, Mic, Play, ScanSearch, ShieldCheck, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { LogoMark, SiteFooter, SiteHeader, useTitle } from '../components/ui.jsx';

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
    <div className="relative overflow-hidden rounded-xl border border-ink-700 bg-ink-900 shadow-2xl shadow-black/50" aria-label="Preview of an interview in progress" role="img">
      <div className="flex h-9 items-center gap-2 border-b border-ink-800 px-3">
        <span className="h-2.5 w-2.5 rounded-full bg-ink-700" /><span className="h-2.5 w-2.5 rounded-full bg-ink-700" /><span className="h-2.5 w-2.5 rounded-full bg-ink-700" />
        <span className="ml-3 text-xs text-ink-400">Two Sum · Python</span>
        <span className="ml-auto font-mono text-xs text-ink-300">12:48</span>
        <span className="flex items-center gap-1 rounded bg-signal px-2 py-0.5 text-[11px] font-semibold text-ink-950"><Play className="h-3 w-3 fill-current" />Run tests</span>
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
  { icon: Mic, title: 'An interviewer you can talk to', body: 'Explain your thinking out loud. It listens, asks follow-ups, and answers in a natural voice.' },
  { icon: ScanSearch, title: 'It reads your code as you type', body: 'Write a nested loop where a linear answer exists and it stops you, pointing at the exact lines.' },
  { icon: ShieldCheck, title: 'Runs your code for real', body: 'Visible and hidden tests run in a secure sandbox, including large inputs that catch slow solutions.' },
  { icon: Lightbulb, title: 'Hints when you are stuck', body: 'Unlock nudges one at a time, from gentle to strong. Every hint you use is noted honestly.' },
  { icon: FileText, title: 'Feedback that tells the truth', body: 'A hire or no-hire verdict, scores on five skills, and line-by-line notes on your final code.' },
  { icon: ListChecks, title: '1,137 problems, Striver included', body: "Every topic from arrays to graphs and system design, plus Striver's full SDE sheet with progress tracking." },
];

const STEPS = [
  { title: 'Pick a problem', body: 'Search 1,137 problems by topic, difficulty or sheet, or let us surprise you.' },
  { title: 'Solve it out loud', body: 'Talk through your idea, write code, run tests. The interviewer pushes back like a real one.' },
  { title: 'Get your report', body: 'See exactly where you lost points and what to practise next.' },
];

export default function Landing() {
  useTitle('');
  return (
    <div className="min-h-full">
      <SiteHeader />
      <main>
        <section className="relative overflow-hidden">
          <div className="pointer-events-none absolute -top-40 right-0 h-[32rem] w-[32rem] rounded-full bg-signal/10 blur-3xl" aria-hidden="true" />
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:py-24">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border border-ink-700 bg-ink-900 px-3 py-1 text-xs text-ink-300">
                <Sparkles className="h-3.5 w-3.5 text-signal" aria-hidden="true" />
                Free · Python, JavaScript and C++
              </p>
              <h1 className="mt-5 text-4xl font-semibold leading-[1.08] tracking-tight text-balance sm:text-6xl">
                A mock interview that talks back.
              </h1>
              <p className="mt-5 max-w-lg text-lg text-ink-300">
                Practise coding interviews with an AI interviewer that watches your code, stops you when your approach is too slow, and tells you honestly how you did.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link to="/problems" className="flex items-center gap-2 rounded-lg bg-signal px-5 py-3 text-sm font-semibold text-ink-950 transition hover:brightness-110">
                  Start practising <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <a href="#how-it-works" className="rounded-lg border border-ink-700 px-5 py-3 text-sm font-medium text-ink-100 transition hover:border-ink-600 hover:bg-ink-900">
                  See how it works
                </a>
              </div>
              <p className="mt-5 text-xs text-ink-400">No sign-up. Works in Chrome and Edge.</p>
            </div>
            <ProductPreview />
          </div>
        </section>

        <section className="border-y border-ink-800 bg-ink-900/40">
          <dl className="mx-auto grid max-w-6xl grid-cols-2 gap-6 px-4 py-8 sm:grid-cols-4 sm:px-6">
            {[['1,137', 'practice problems'], ['186', "on Striver's SDE sheet"], ['26', 'topics covered'], ['3', 'languages']].map(([value, label]) => (
              <div key={label}>
                <dt className="sr-only">{label}</dt>
                <dd className="text-2xl font-semibold tracking-tight">{value}</dd>
                <dd className="mt-0.5 text-sm text-ink-400">{label}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section id="how-it-works" className="mx-auto max-w-6xl scroll-mt-16 px-4 py-20 sm:px-6">
          <h2 className="text-3xl font-semibold tracking-tight">How it works</h2>
          <p className="mt-2 max-w-xl text-ink-300">Three steps, about forty-five minutes, the same shape as a real technical round.</p>
          <ol className="mt-10 grid gap-6 md:grid-cols-3">
            {STEPS.map((step, i) => (
              <li key={step.title} className="rounded-xl border border-ink-800 bg-ink-900 p-6">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-signal-dim font-mono text-sm font-semibold text-signal">{i + 1}</span>
                <h3 className="mt-4 font-semibold">{step.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-300">{step.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
          <h2 className="text-3xl font-semibold tracking-tight">Built to feel like the real thing</h2>
          <div className="mt-10 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, body }) => (
              <div key={title}>
                <Icon className="h-5 w-5 text-signal" aria-hidden="true" />
                <h3 className="mt-3 font-semibold">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-300">{body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
          <div className="flex flex-col items-start gap-6 rounded-2xl border border-ink-700 bg-gradient-to-br from-ink-900 to-signal-dim/40 p-8 sm:flex-row sm:items-center sm:p-10">
            <LogoMark className="h-12 w-12 shrink-0" />
            <div>
              <h2 className="text-2xl font-semibold tracking-tight">Your next interview is closer than you think.</h2>
              <p className="mt-1 text-ink-300">Do one practice round today and see where you stand.</p>
            </div>
            <Link to="/problems" className="flex shrink-0 items-center gap-2 rounded-lg bg-signal px-5 py-3 text-sm font-semibold text-ink-950 transition hover:brightness-110 sm:ml-auto">
              Start practising <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
