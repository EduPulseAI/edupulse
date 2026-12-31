import { z } from 'zod';

/**
 * [submit-answer]
 * next-feature@0.2.4
 * December 30th 2026, 7:46:30 pm
 */
export const submitAnswerSchema = z.object({
  sessionId: z.string().uuid(),
  /** The `choiceId` picked */
  answerId: z.string().uuid(),
});
export type SubmitAnswerRequest = z.infer<typeof submitAnswerSchema>;
export type SubmitAnswerResponse = {
  isCorrect: boolean;
  correctAnswerId: string;
  correctAnswer: string;
  explanation: string | null;
  attemptNumber: number;
  eventId: string;
};
