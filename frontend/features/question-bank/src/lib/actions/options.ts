import 'server-only';

import { withApi } from '@next-feature/client/server';
import { quiz } from '../config/client';
import {
  getOptionsSchema,
  type GetOptionsRequest,
  type GetOptionsResponse,
  writeOptionsSchema,
  type WriteOptionsRequest,
  type WriteOptionsResponse,
} from '../types/options';

const path = ({ questionId, version }: GetOptionsRequest) =>
  `/api/quiz/admin/questions/${questionId}/versions/${version}/options`;

/**
 * [get-options]
 * next-feature@0.2.4
 * December 30th 2026, 10:56:26 pm
 */
export const getOptions = withApi(async (options: GetOptionsRequest) => {
  const parsed = getOptionsSchema.safeParse(options);

  if (!parsed.success) {
    throw parsed.error;
  }

  const response = await quiz.get<GetOptionsResponse>(path(parsed.data));
  return response;
}, {});

/**
 * [write-options]
 * next-feature@0.2.4
 * December 30th 2026, 10:56:31 pm
 */
export const writeOptions = withApi(async (options: WriteOptionsRequest) => {
  const parsed = writeOptionsSchema.safeParse(options);

  if (!parsed.success) {
    throw parsed.error;
  }

  const { questionId, version, ...body } = parsed.data;
  const response = await quiz.put<WriteOptionsResponse>(
    path({ questionId, version }),
    body,
  );
  return response;
}, {});
