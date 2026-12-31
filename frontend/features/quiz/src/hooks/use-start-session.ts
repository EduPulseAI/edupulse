'use client';

import { useMutation } from '@tanstack/react-query';
import { ApiError } from '@next-feature/client';
import { startSessionAction } from '../lib/actions/session.action';
import type { StartSessionRequest } from '../lib/types/session';

export function useStartSession() {
  return useMutation({
    mutationFn: async (options: StartSessionRequest) => {
      const response = await startSessionAction(options);

      if (!response.success) {
        throw ApiError.of(response.error);
      }

      return response.data;
    },
  });
}
