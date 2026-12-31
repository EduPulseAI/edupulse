'use client';

import { useMutation } from '@tanstack/react-query';
import { ApiError } from '@next-feature/client';
import { getNextQuestionAction } from '../lib/actions/question.action';
import type { GetNextQuestionRequest } from '../lib/types/question';

/**
 * A mutation although the endpoint is a GET: every call moves the session to
 * another question, so it must never be refetched on focus or remount.
 */
export function useGetNextQuestion() {
  return useMutation({
    throwOnError: false, // shown where it happened, not on the error page
    mutationFn: async (options: GetNextQuestionRequest) => {
      const response = await getNextQuestionAction(options);

      if (!response.success) {
        throw ApiError.of(response.error);
      }

      return response.data;
    },
  });
}
