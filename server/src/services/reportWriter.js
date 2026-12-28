// Writes the post-interview report on the backend (runs inside a BullMQ worker).
import { z } from 'zod';
import { log } from '../utils/logger.js';
import { COMMUNICATION, EVIDENCE, finaliseReport, heuristicReport, metricsOf, REPORT_SYSTEM, reportPrompt } from './interviewerScript.js';
import { generateJson, isTransient, llmEnabled, logLlmError as logApiError } from './llm.js';

const scoreField = (what) => z.number().int().describe(`${what}, integer 0-10`);
// The same fields in the same order as REPORT_SCHEMA, which the hosted site uses.
export const ReportSchema = z.object({
  communicationEvidence: z.array(z.string()).describe(EVIDENCE),
  scores: z.object({
    communication: scoreField(COMMUNICATION),
    correctness: scoreField('Does the final code solve the problem'),
    complexity: scoreField('Algorithmic efficiency relative to the target'),
    codeQuality: scoreField('Readability, naming, structure, edge cases'),
    problemSolving: scoreField('Approach, decomposition, response to hints and interruptions'),
  }),
  verdict: z.enum(['strong_hire', 'hire', 'lean_hire', 'lean_no_hire', 'no_hire']),
  summary: z.string().describe('Three to five sentences an engineering manager could read on its own.'),
  timeComplexity: z.string(),
  spaceComplexity: z.string(),
  optimalComplexity: z.string().describe('Best achievable time and space for this problem.'),
  strengths: z.array(z.string()),
  improvements: z.array(z.string()),
  codeReview: z.array(z.object({ lines: z.string().describe('e.g. "12-15"'), comment: z.string() })),
  nextSteps: z.array(z.string()).describe('Concrete practice recommendations.'),
});

export async function generateReport({ interview, problem, attempt = 1, maxAttempts = 1 }) {
  const metrics = metricsOf(interview, problem);
  let report = null;

  if (llmEnabled) {
    try {
      const written = await generateJson({
        schema: ReportSchema,
        task: 'report',
        maxOutputTokens: 16384,
        timeoutMs: 30_000, // for each model
        system: REPORT_SYSTEM,
        prompt: reportPrompt(interview, problem, metrics),
      });
      report = { ...written, generatedBy: 'llm' };
    } catch (err) {
      logApiError('report', err);
      // Rate limits and outages are worth another try (BullMQ retries with backoff). Anything
      // else, such as a rejected key or an unusable answer, falls back to the heuristic report.
      if (isTransient(err) && attempt < maxAttempts) throw err;
      log.warn('[ai:report] using the heuristic report instead');
    }
  }

  return finaliseReport(report ?? heuristicReport(interview, problem, metrics), metrics);
}
