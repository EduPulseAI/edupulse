'use server';

import { rateQuestion } from './rating';
import { type RateQuestionRequest } from '../types/rating';

/**
 * [rate-question]
 * next-feature@0.2.4
 * December 30th 2026, 7:46:36 pm
 */
export async function rateQuestionAction(options: RateQuestionRequest) {
  return rateQuestion(options);
}
