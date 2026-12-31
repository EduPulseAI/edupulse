'use client';

import { useMutation } from '@tanstack/react-query';
import { ApiError } from '@next-feature/client';
import { rateQuestionAction } from '../lib/actions/rating.action';
import type { RateQuestionRequest } from '../lib/types/rating';

export function useRateQuestion() {
  return useMutation({
    throwOnError: false, // shown where it happened, not on the error page
    mutationFn: async (options: RateQuestionRequest) => {
      const response = await rateQuestionAction(options);

      if (!response.success) {
        throw ApiError.of(response.error);
      }

      return response.data;
    },
  });
}
