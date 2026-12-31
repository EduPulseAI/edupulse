'use server';

import { getTopics } from './topic';
import { type GetTopicsRequest } from '../types/topic';

/**
 * [get-topics]
 * next-feature@0.2.4
 * December 30th 2026, 7:46:17 pm
 */
export async function getTopicsAction(options?: GetTopicsRequest) {
  return getTopics(options);
}
