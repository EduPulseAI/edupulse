'use server';

import { startSession, completeSession } from './session';
import {
  type StartSessionRequest,
  type CompleteSessionRequest,
} from '../types/session';

/**
 * [start-session]
 * next-feature@0.2.4
 * December 30th 2026, 7:46:21 pm
 */
export async function startSessionAction(options: StartSessionRequest) {
  return startSession(options);
}

/**
 * [complete-session]
 * next-feature@0.2.4
 * December 30th 2026, 8:40:56 pm
 */
export async function completeSessionAction(options: CompleteSessionRequest) {
  return completeSession(options);
}
