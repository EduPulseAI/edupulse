'use server';

import { searchQuestions } from './question';
import { type SearchQuestionsRequest } from '../types/question';

/**
 * [search-questions]
 * next-feature@0.2.4
 * December 30th 2026, 10:56:21 pm
 */
export async function searchQuestionsAction(options: SearchQuestionsRequest) {
  return searchQuestions(options);
}
