import { BUILT_IN_NOTE, MIN_COMMUNICATION_WORDS } from '../../../server/src/services/interviewerScript.js';

export const SCORE_LABELS = {
  correctness: 'Correctness',
  complexity: 'Efficiency',
  communication: 'Communication',
  codeQuality: 'Code quality',
  problemSolving: 'Problem solving',
};

/** The dimensions that have a score. Communication can be missing. */
export const scoredKeys = (scores) => Object.keys(SCORE_LABELS).filter((k) => typeof scores?.[k] === 'number');

/** Shown next to the verdict when communication has no score. */
export const verdictNote = (scores) => (typeof scores?.communication === 'number' ? '' : 'Based on your code only');

/** Shown on built-in reports. */
export const builtInNote = `${BUILT_IN_NOTE[0].toUpperCase()}${BUILT_IN_NOTE.slice(1)}.`;

/** Why communication has no score: a short label for its row, and a sentence that explains it. */
export function missingReason({ generatedBy, metrics }) {
  // The built-in checks never judge communication, however much was said.
  return generatedBy === 'heuristic' && metrics?.candidateWords >= MIN_COMMUNICATION_WORDS
    ? { label: 'Not judged without AI', why: 'Communication has no score because no AI was available, and the built-in checks cannot judge how clearly you explained yourself. The overall score uses the other four.' }
    : { label: 'Not enough evidence', why: `Communication has no score because you said fewer than ${MIN_COMMUNICATION_WORDS} words, which is too little to judge. The overall score uses the other four.` };
}
