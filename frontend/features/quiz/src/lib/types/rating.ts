import { z } from 'zod';

/**
 * [rate-question]
 * next-feature@0.2.4
 * December 30th 2026, 7:46:36 pm
 */
export const rateQuestionSchema = z.object({
  sessionId: z.string().uuid(),
  /** The question shown: refused when the session has moved on */
  questionId: z.string().uuid(),
  /** 1 (could not answer) to 5 (confident) */
  rating: z.number().int().min(1).max(5),
});
export type RateQuestionRequest = z.infer<typeof rateQuestionSchema>;
export type RateQuestionResponse = void;
