'use client';

import { useQuery } from '@tanstack/react-query';
import { ApiError } from '@next-feature/client';
import { getTopicsAction } from '../lib/actions/topic.action';
import type { GetTopicsRequest } from '../lib/types/topic';

export function useGetTopics(options?: GetTopicsRequest) {
  return useQuery({
    throwOnError: false, // shown where it happened, not on the error page
    queryKey: ['topics', options],
    queryFn: async () => {
      const response = await getTopicsAction(options);

      if (!response.success) {
        throw ApiError.of(response.error);
      }

      return response.data;
    },
  });
}
