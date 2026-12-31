import 'server-only';

import { withApi } from '@next-feature/client/server';
import api from '../config/client';
import {
  startSessionSchema,
  type StartSessionRequest,
  type StartSessionResponse,
  completeSessionSchema,
  type CompleteSessionRequest,
  type CompleteSessionResponse,
} from '../types/session';

/**
 * [start-session]
 * next-feature@0.2.4
 * December 30th 2026, 7:46:21 pm
 */
export const startSession = withApi(async (options: StartSessionRequest) => {
  const parsed = startSessionSchema.safeParse(options);

  if (!parsed.success) {
    throw parsed.error;
  }

  const endpoint = '/api/quiz/sessions/start';
  const response = await api.post<StartSessionResponse>(endpoint, parsed.data);
  return response;
}, {});

/**
 * [complete-session]
 * next-feature@0.2.4
 * December 30th 2026, 8:40:56 pm
 */
export const completeSession = withApi(
  async (options: CompleteSessionRequest) => {
    const parsed = completeSessionSchema.safeParse(options);

    if (!parsed.success) {
      throw parsed.error;
    }

    const endpoint = '/api/quiz/sessions/event';
    const response = await api.post<CompleteSessionResponse>(endpoint, {
      ...parsed.data,
      eventType: 'COMPLETED',
    });
    return response;
  },
  {},
);
