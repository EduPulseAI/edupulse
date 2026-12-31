import { z } from 'zod';

/**
 * [get-next-question]
 * next-feature@0.2.4
 * December 30th 2026, 7:46:26 pm
 */

export const getNextQuestionSchema = z.object({
  sessionId: z.string().uuid(),
  /** How much harder (up to 2) or easier (down to -2) than the current question */
  adjustment: z.number().int().min(-2).max(2).optional(),
});
export type GetNextQuestionRequest = z.infer<typeof getNextQuestionSchema>;
/** Null when every question of a prep session has been rated */
export type GetNextQuestionResponse = QuizQuestion | null;

/**
 * [quiz-question]
 * next-feature@0.2.4
 * December 30th 2026, 7:46:26 pm
 */
export interface QuizQuestion {
  id: string;
  version: number;
  text: string;
  tags: string[];
  /** 1 to 5, or null when nobody has ranked it: show "Unranked" */
  intensity: number | null;
  /** Empty for a prep question */
  choices: { choiceId: string; value: string }[];
}
