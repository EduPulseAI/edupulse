'use client';

import { useQuery } from '@tanstack/react-query';
import { ApiError } from '@next-feature/client';
import { getOptionsAction } from '../lib/actions/options.action';
import type { GetOptionsRequest } from '../lib/types/options';

/** Pass `enabled: false` for a question without options: quiz-service answers 404 */
export function useGetOptions(
  options: GetOptionsRequest,
  { enabled = true }: { enabled?: boolean } = {},
) {
  return useQuery({
    enabled,
    throwOnError: false, // shown where it happened, not on the error page
    // Read again each time an editor opens the question, and not while they type
    gcTime: 0,
    staleTime: Infinity,
    queryKey: ['options', options],
    queryFn: async () => {
      const response = await getOptionsAction(options);

      if (!response.success) {
        throw ApiError.of(response.error);
      }

      return response.data;
    },
  });
}
