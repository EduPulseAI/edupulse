import 'server-only';

import { ApiClient } from '@next-feature/client/server';
import { QUESTION_BANK_API_URL, QUIZ_API_URL } from './env';
import { getAccessToken } from '@feature/auth/server';

/**
 * API clients for this project, one named export per client. Add another with
 *   nx g next-feature:client-config <name> -p question-bank
 * The first client is also the default export, which actions import.
 */

/**
 * [api]
 * next-feature@0.2.4
 * December 30th 2026, 10:56:17 pm
 *
 * The question bank itself. No action uses it yet, so QUESTION_BANK_API_URL may
 * be left unset. The bank does not accept Auth0 tokens, so this sends none.
 */
export const api = new ApiClient({
  baseURL: QUESTION_BANK_API_URL,
  userAgent: 'question-bank',
});

/**
 * [quiz]
 * next-feature@0.2.4
 * December 30th 2026, 11:09:33 pm
 *
 * quiz-service, which searches the bank for editors and stores the options.
 * Every action uses it.
 */
export const quiz = new ApiClient({
  baseURL: QUIZ_API_URL,
  userAgent: 'question-bank',
  // The signed-in user's token, already refreshed. It needs options:write.
  onAuthenticated: async (config) => {
    const token = await getAccessToken();
    if (token) config.headers.Authorization = `Bearer ${token}`;
  },
});

// Something else on that address can answer 200 without being quiz-service.
// Fail here, naming the setting, rather than on the first missing field.
quiz.axios.interceptors.response.use((response) => {
  if (response.status !== 204 && typeof response.data !== 'object') {
    throw new Error(
      `${QUIZ_API_URL} did not answer like quiz-service. Check QUIZ_API_URL.`,
    );
  }
  return response;
});

export default api;
