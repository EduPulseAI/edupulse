import { z } from 'zod';
import type { QuizQuestion } from './question';

/**
 * [start-session]
 * next-feature@0.2.4
 * December 30th 2026, 7:46:21 pm
 */
export const startSessionSchema = z.union([
  /** The candidate's own interview prep, rated instead of answered */
  z.object({ mode: z.literal('PREP') }),
  z.object({ mode: z.literal('MCQ').optional(), topicId: z.string().uuid() }),
]);
export type StartSessionRequest = z.infer<typeof startSessionSchema>;
export type StartSessionResponse = {
  sessionId: string;
  /** Epoch ms */
  startedAt: number;
  /** The first question, or the open one when an unfinished session is resumed */
  question: QuizQuestion;
};

/**
 * [complete-session]
 * next-feature@0.2.4
 * December 30th 2026, 8:40:56 pm
 */
export const completeSessionSchema = z.object({ sessionId: z.string().uuid() });
export type CompleteSessionRequest = z.infer<typeof completeSessionSchema>;
export type CompleteSessionResponse = { eventId: string };
