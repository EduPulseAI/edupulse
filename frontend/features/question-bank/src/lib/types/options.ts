import { z } from 'zod';

/** Options belong to one version of a bank question */
const questionVersion = {
  questionId: z.string().uuid(),
  version: z.number().int().positive(),
};

/**
 * [get-options]
 * next-feature@0.2.4
 * December 30th 2026, 10:56:26 pm
 */

export const getOptionsSchema = z.object(questionVersion);
export type GetOptionsRequest = z.infer<typeof getOptionsSchema>;
export type GetOptionsResponse = OptionSet;

/**
 * [option-set]
 * next-feature@0.2.4
 * December 30th 2026, 10:56:26 pm
 */
export interface OptionSet {
  questionId: string;
  questionVersion: number;
  options: { id: string; text: string }[];
  correctOptionId: string;
  explanation: string | null;
  source: 'MANUAL' | 'AI';
  /** quiz-service's ID for the editor */
  createdBy: string;
  createdAt: string;
}

/**
 * [write-options]
 * next-feature@0.2.4
 * December 30th 2026, 10:56:31 pm
 */
export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 6;

/** The rules quiz-service applies, so the form can say what is wrong first */
export const writeOptionsSchema = z.object({
  ...questionVersion,
  options: z
    .array(
      z.object({
        text: z
          .string()
          .trim()
          .min(1, 'Fill in every option')
          .max(1000, 'An option has 1,000 characters or fewer'),
        correct: z.boolean(),
      }),
    )
    .min(MIN_OPTIONS)
    .max(MAX_OPTIONS)
    .refine((options) => options.filter((option) => option.correct).length === 1, 'Mark one option as correct')
    .refine((options) => new Set(options.map((option) => option.text)).size === options.length, 'Options must differ'),
  explanation: z.string().trim().max(4000, 'The explanation has 4,000 characters or fewer').optional(),
});
export type WriteOptionsRequest = z.infer<typeof writeOptionsSchema>;
export type WriteOptionsResponse = OptionSet;
