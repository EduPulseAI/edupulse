'use server';

import { getNextQuestion } from './question';
import { type GetNextQuestionRequest } from '../types/question';

/**
 * [get-next-question]
 * next-feature@0.2.4
 * December 30th 2026, 7:46:26 pm
 */
export async function getNextQuestionAction(options: GetNextQuestionRequest) {
  return getNextQuestion(options);
}
