import 'server-only';

import { withApi } from '@next-feature/client/server';
import api from '../config/client';
import { type GetTopicsRequest, type GetTopicsResponse } from '../types/topic';

/**
 * [get-topics]
 * next-feature@0.2.4
 * December 30th 2026, 7:46:17 pm
 */
export const getTopics = withApi(async (options?: GetTopicsRequest) => {
  const response = await api.get<GetTopicsResponse>('/api/quiz/topics', {
    params: options,
  });
  return response;
}, {});
