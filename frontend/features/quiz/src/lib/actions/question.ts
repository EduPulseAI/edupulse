import 'server-only';

import { withApi } from '@next-feature/client/server';
import api from '../config/client';
import {
  getNextQuestionSchema,
  type GetNextQuestionRequest,
  type GetNextQuestionResponse,
  type QuizQuestion,
} from '../types/question';

/**
 * [get-next-question]
 * next-feature@0.2.4
 * December 30th 2026, 7:46:26 pm
 */
export const getNextQuestion = withApi(
  async (
    options: GetNextQuestionRequest,
  ): Promise<GetNextQuestionResponse> => {
    const parsed = getNextQuestionSchema.safeParse(options);

    if (!parsed.success) {
      throw parsed.error;
    }

    const endpoint = '/api/quiz/questions/next';
    const response = await api.get<QuizQuestion | ''>(endpoint, {
      params: parsed.data,
    });
    return response || null; // 204 has an empty body
  },
  {},
);
