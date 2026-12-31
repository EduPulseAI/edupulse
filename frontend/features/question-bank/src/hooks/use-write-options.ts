'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@next-feature/client';
import { writeOptionsAction } from '../lib/actions/options.action';
import type { WriteOptionsRequest } from '../lib/types/options';

export function useWriteOptions() {
  const queryClient = useQueryClient();
  return useMutation({
    throwOnError: false, // shown where it happened, not on the error page
    mutationFn: async (options: WriteOptionsRequest) => {
      const response = await writeOptionsAction(options);

      if (!response.success) {
        throw ApiError.of(response.error);
      }

      return response.data;
    },
    // The search says which questions have options
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['bank-questions'] }),
  });
}
