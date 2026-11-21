// The visitor's past interviews, kept in their browser for the "My interviews" page.
const KEY = 'whiteboard:history';
const MAX = 100;

export function readHistory() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function save(list) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX)));
  } catch {
    /* storage blocked: history is best-effort */
  }
}

/** Called when an interview is created. */
export function recordInterview({ id, problem, language, minutes }) {
  const entry = {
    id,
    slug: problem.slug,
    title: problem.title,
    difficulty: problem.difficulty,
    topic: problem.type === 'system-design' ? 'System design' : problem.topic,
    language,
    minutes,
    startedAt: new Date().toISOString(),
    status: 'active',
  };
  save([entry, ...readHistory().filter((e) => e.id !== id)]);
}

/** Called when a report is shown, so the list can show scores without asking the server. */
export function recordResult(id, report) {
  const list = readHistory();
  const entry = list.find((e) => e.id === id);
  if (!entry) return;
  Object.assign(entry, { status: 'completed', overall: report.overall, verdict: report.verdict, scores: report.scores });
  save(list);
}

export function removeFromHistory(id) {
  save(readHistory().filter((e) => e.id !== id));
}
