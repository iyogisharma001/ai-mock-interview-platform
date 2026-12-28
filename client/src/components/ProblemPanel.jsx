// Left side of the interview room: the problem, the hints, and a private notes pad, as tabs.
import { FileText, Lightbulb, NotebookPen } from 'lucide-react';
import { useEffect, useState } from 'react';
import { DISCUSSION_ONLY } from '../lib/problemList.js';

const notesKey = (interviewId) => `whiteboard:notes:${interviewId}`;

function readNotes(interviewId) {
  try {
    return localStorage.getItem(notesKey(interviewId)) || '';
  } catch {
    return '';
  }
}

function Tab({ active, onClick, icon: Icon, children, badge }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`relative flex items-center gap-1.5 px-3 py-2.5 text-xs font-medium transition-colors ${active ? 'text-ink-100' : 'text-ink-400 hover:text-ink-100'}`}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {children}
      {badge}
      {active && <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-signal" aria-hidden="true" />}
    </button>
  );
}

export default function ProblemPanel({ interviewId, problem, language, hints, live, onHint }) {
  const [tab, setTab] = useState('problem');
  const [notes, setNotes] = useState(() => readNotes(interviewId));
  const isCoding = problem.type === 'coding';

  // Save notes as they are typed (debounced), per interview.
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(notesKey(interviewId), notes);
      } catch {
        /* storage blocked: notes last for this visit only */
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [notes, interviewId]);

  return (
    <section className="flex h-full min-h-0 flex-col bg-ink-900" aria-label="Problem">
      <div className="flex shrink-0 border-b border-ink-800 px-2" role="tablist">
        <Tab active={tab === 'problem'} onClick={() => setTab('problem')} icon={FileText}>Problem</Tab>
        {problem.hintCount > 0 && (
          <Tab
            active={tab === 'hints'}
            onClick={() => setTab('hints')}
            icon={Lightbulb}
            badge={<span className="rounded bg-ink-800 px-1 font-mono text-[10px] text-ink-300">{hints.length}/{problem.hintCount}</span>}
          >
            Hints
          </Tab>
        )}
        <Tab active={tab === 'notes'} onClick={() => setTab('notes')} icon={NotebookPen}>Notes</Tab>
      </div>

      {tab === 'problem' && (
        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          <div className="flex flex-wrap items-center gap-x-2 text-xs">
            <span className="capitalize text-note">{problem.difficulty}</span>
            <span className="text-ink-400">{problem.topic || problem.tags.join(' · ')}</span>
            {problem.sheetSection && <span className="text-ink-400">· {problem.sheetSection}</span>}
          </div>
          <h2 className="mt-2 text-lg font-semibold">{problem.title}</h2>
          <div className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-ink-300">{problem.description}</div>
          {isCoding && (
            <p className="mt-6 border-t border-ink-800 pt-4 text-xs text-ink-400">
              {problem.hasTests ? (
                <>{problem.totalTests} tests, {problem.totalTests - problem.sampleTests.length} hidden. Implement <code className="font-mono text-ink-100">{problem.functionName[language]}</code>.</>
              ) : (
                <><span className="font-medium text-ink-100">{DISCUSSION_ONLY}.</span> No automatic tests for this one. Run code runs your file as it is, so call your solution with your own inputs and print the result.</>
              )}
            </p>
          )}
        </div>
      )}

      {tab === 'hints' && (
        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          <p className="text-xs text-ink-400">Each hint is a little stronger than the last. Hints you use are noted in your report.</p>
          <ol className="mt-3 space-y-2">
            {hints.map((hint, i) => (
              // eslint-disable-next-line react/no-array-index-key
              <li key={i} className="toast-in rounded-md border border-ink-800 bg-ink-950 px-3 py-2.5 text-sm text-ink-100">
                <span className="mr-2 font-mono text-xs text-note">{i + 1}</span>{hint}
              </li>
            ))}
          </ol>
          {live && hints.length < problem.hintCount && (
            <button type="button" onClick={onHint} className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-md border border-ink-700 py-2 text-xs text-ink-300 hover:border-ink-600 hover:text-ink-100">
              <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />{hints.length ? 'Show the next hint' : 'Show a hint'}
            </button>
          )}
          {hints.length >= problem.hintCount && <p className="mt-3 text-xs text-ink-400">That's every hint for this problem.</p>}
        </div>
      )}

      {tab === 'notes' && (
        <div className="flex min-h-0 flex-1 flex-col p-3">
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={'Jot down your plan, edge cases, complexity…\n\nOnly you can see these notes; the interviewer does not read them.'}
            aria-label="Your notes"
            className="min-h-0 flex-1 resize-none rounded-md border border-ink-800 bg-ink-950 p-3 font-mono text-[13px] leading-relaxed text-ink-100 placeholder:text-ink-400 focus:border-ink-600 focus:outline-none"
          />
          <p className="mt-2 text-[11px] text-ink-400">Saved automatically in this browser.</p>
        </div>
      )}
    </section>
  );
}
