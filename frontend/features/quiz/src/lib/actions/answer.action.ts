'use server';

import { submitAnswer } from './answer';
import { type SubmitAnswerRequest } from '../types/answer';

/**
 * [submit-answer]
 * next-feature@0.2.4
 * December 30th 2026, 7:46:30 pm
 */
export async function submitAnswerAction(options: SubmitAnswerRequest) {
  return submitAnswer(options);
}
