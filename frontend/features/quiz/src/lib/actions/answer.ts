import 'server-only';

import { withApi } from '@next-feature/client/server';
import api from '../config/client';
import {
  submitAnswerSchema,
  type SubmitAnswerRequest,
  type SubmitAnswerResponse,
} from '../types/answer';

/**
 * [submit-answer]
 * next-feature@0.2.4
 * December 30th 2026, 7:46:30 pm
 */
export const submitAnswer = withApi(async (options: SubmitAnswerRequest) => {
  const parsed = submitAnswerSchema.safeParse(options);

  if (!parsed.success) {
    throw parsed.error;
  }

  const endpoint = '/api/quiz/answer/submit';
  const response = await api.post<SubmitAnswerResponse>(endpoint, parsed.data);
  return response;
}, {});
