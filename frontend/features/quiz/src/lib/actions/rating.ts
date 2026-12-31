import 'server-only';

import { withApi } from '@next-feature/client/server';
import api from '../config/client';
import {
  rateQuestionSchema,
  type RateQuestionRequest,
  type RateQuestionResponse,
} from '../types/rating';

/**
 * [rate-question]
 * next-feature@0.2.4
 * December 30th 2026, 7:46:36 pm
 */
export const rateQuestion = withApi(async (options: RateQuestionRequest) => {
  const parsed = rateQuestionSchema.safeParse(options);

  if (!parsed.success) {
    throw parsed.error;
  }

  const endpoint = '/api/quiz/prep/ratings';
  await api.post<RateQuestionResponse>(endpoint, parsed.data);
}, {});
