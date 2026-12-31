import { z } from 'zod';

/**
 * [search-questions]
 * next-feature@0.2.4
 * December 30th 2026, 10:56:21 pm
 */
export const searchQuestionsSchema = z.object({
  /** Words to look for in the text and tags */
  q: z.string().trim().max(200, 'Search for 200 characters or fewer').optional(),
  /** Questions with all of these */
  tags: z
    .array(z.string().trim().min(1).max(100, 'A tag has 100 characters or fewer'))
    .max(20, 'Search for 20 tags or fewer')
    .optional(),
  /** From 0 */
  page: z.number().int().min(0).optional(),
  /** 20 when left out */
  size: z.number().int().min(1).max(100).optional(),
});
export type SearchQuestionsRequest = z.infer<typeof searchQuestionsSchema>;
export type SearchQuestionsResponse = {
  items: BankQuestion[];
  page: number;
  size: number;
  total: number;
};

/**
 * [bank-question]
 * next-feature@0.2.4
 * December 30th 2026, 10:56:21 pm
 */
export interface BankQuestion {
  id: string;
  version: number;
  text: string;
  tags: string[];
  /** Whether this version has options. Those of an earlier version do not count. */
  hasOptions: boolean;
}
