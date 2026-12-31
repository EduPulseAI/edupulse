import 'server-only';

import { withApi } from '@next-feature/client/server';
import { quiz } from '../config/client';
import {
  searchQuestionsSchema,
  type SearchQuestionsRequest,
  type SearchQuestionsResponse,
} from '../types/question';

/**
 * [search-questions]
 * next-feature@0.2.4
 * December 30th 2026, 10:56:21 pm
 */
export const searchQuestions = withApi(
  async (options: SearchQuestionsRequest) => {
    const parsed = searchQuestionsSchema.safeParse(options);

    if (!parsed.success) {
      throw parsed.error;
    }

    const { tags, ...params } = parsed.data;
    const response = await quiz.get<SearchQuestionsResponse>(
      '/api/quiz/admin/questions',
      { params: { ...params, tags: tags?.length ? tags.join(',') : undefined } },
    );
    return response;
  },
  {},
);
