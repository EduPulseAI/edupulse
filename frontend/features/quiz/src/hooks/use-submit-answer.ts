'use client';

import { useMutation } from '@tanstack/react-query';
import { ApiError } from '@next-feature/client';
import { submitAnswerAction } from '../lib/actions/answer.action';
import type { SubmitAnswerRequest } from '../lib/types/answer';

export function useSubmitAnswer() {
  return useMutation({
    throwOnError: false, // shown where it happened, not on the error page
    mutationFn: async (options: SubmitAnswerRequest) => {
      const response = await submitAnswerAction(options);

      if (!response.success) {
        throw ApiError.of(response.error);
      }

      return response.data;
    },
  });
}
