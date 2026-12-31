'use client';

import { useQuery } from '@tanstack/react-query';
import { ApiError } from '@next-feature/client';
import { startSessionAction } from '../lib/actions/session.action';
import type { StartSessionRequest } from '../lib/types/session';

/**
 * Starts a session when the component mounts, or resumes the unfinished one.
 * A query although it is a POST, so that React mounting twice in development
 * sends one request. It runs once per visit and is never reused by the next
 * one: by then the session is on another question.
 */
export function useStartSession(options: StartSessionRequest) {
  return useQuery({
    queryKey: ['sessions/start', options],
    queryFn: async () => {
      const response = await startSessionAction(options);

      if (!response.success) {
        throw ApiError.of(response.error);
      }

      return response.data;
    },
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
    throwOnError: false, // shown where it happened, not on the error page
  });
}
