'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ApiError } from '@next-feature/client';
import { searchQuestionsAction } from '../lib/actions/question.action';
import type { SearchQuestionsRequest } from '../lib/types/question';

export function useSearchQuestions(options: SearchQuestionsRequest) {
  return useQuery({
    throwOnError: false, // shown where it happened, not on the error page
    placeholderData: keepPreviousData, // no flicker between pages
    queryKey: ['bank-questions', options],
    queryFn: async () => {
      const response = await searchQuestionsAction(options);

      if (!response.success) {
        throw ApiError.of(response.error);
      }

      return response.data;
    },
  });
}
