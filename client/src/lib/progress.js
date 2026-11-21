// What this visitor has attempted and solved, kept in their browser. Drives the ✓ marks in the
// problem library and the per-sheet progress bars.
import { useEffect, useState } from 'react';

const KEY = 'whiteboard:progress';
const listeners = new Set();

function read() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}') || {};
  } catch {
    return {};
  }
}

let state = read();

function write(next) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage full or blocked: progress still works for this visit */
  }
  listeners.forEach((listener) => listener(state));
}

/** Record that a problem was opened in an interview. Never downgrades a solved problem. */
export function markAttempted(problem) {
  if (!problem?.slug || state[problem.slug]?.status === 'solved') return;
  write({ ...state, [problem.slug]: { ...state[problem.slug], status: 'attempted', sheets: problem.sheets || [], at: Date.now() } });
}

/** Record that every test passed (or, for problems without tests, that the interview was finished). */
export function markSolved(problem) {
  if (!problem?.slug || state[problem.slug]?.status === 'solved') return;
  write({ ...state, [problem.slug]: { ...state[problem.slug], status: 'solved', sheets: problem.sheets || [], at: Date.now() } });
}

export function useProgress() {
  const [current, setCurrent] = useState(state);
  useEffect(() => {
    listeners.add(setCurrent);
    // Another tab may have changed it.
    const onStorage = (event) => {
      if (event.key === KEY) {
        state = read();
        setCurrent(state);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => {
      listeners.delete(setCurrent);
      window.removeEventListener('storage', onStorage);
    };
  }, []);
  return current;
}

/** Solved count overall and per sheet. */
export function summarise(progress) {
  const entries = Object.values(progress);
  const solved = entries.filter((e) => e.status === 'solved');
  const bySheet = {};
  for (const entry of solved) for (const sheet of entry.sheets || []) bySheet[sheet] = (bySheet[sheet] || 0) + 1;
  return { solved: solved.length, attempted: entries.filter((e) => e.status === 'attempted').length, bySheet };
}

/** Tick or untick a problem by hand from the sheet, like a checklist. */
export function toggleSolved(problem) {
  if (!problem?.slug) return;
  const entry = state[problem.slug];
  const next = { ...state };
  if (entry?.status === 'solved') {
    if (entry.revision) next[problem.slug] = { ...entry, status: 'attempted' };
    else delete next[problem.slug];
  } else {
    next[problem.slug] = { ...entry, status: 'solved', sheets: problem.sheets || [], at: Date.now() };
  }
  write(next);
}

/** Star a problem to come back to it later. */
export function toggleRevision(problem) {
  if (!problem?.slug) return;
  const entry = state[problem.slug];
  const next = { ...state };
  if (entry?.revision) {
    const { revision, ...rest } = entry;
    if (rest.status) next[problem.slug] = rest;
    else delete next[problem.slug];
  } else {
    next[problem.slug] = { ...entry, sheets: problem.sheets || [], revision: true };
  }
  write(next);
}
