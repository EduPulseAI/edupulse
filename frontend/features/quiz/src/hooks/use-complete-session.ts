'use client';

import { useMutation } from '@tanstack/react-query';
import { ApiError } from '@next-feature/client';
import { completeSessionAction } from '../lib/actions/session.action';
import type { CompleteSessionRequest } from '../lib/types/session';

export function useCompleteSession() {
  return useMutation({
    throwOnError: false, // shown where it happened, not on the error page
    mutationFn: async (options: CompleteSessionRequest) => {
      const response = await completeSessionAction(options);

      if (!response.success) {
        throw ApiError.of(response.error);
      }

      return response.data;
    },
  });
}
