import 'server-only';

import { ApiClient } from '@next-feature/client/server';
import { getAccessToken } from '@feature/auth/server';
import { QUIZ_API_URL } from './env';

/**
 * API clients for this project, one named export per client. Add another with
 *   nx g next-feature:client-config <name> -p quiz
 * The first client is also the default export, which actions import.
 */

/**
 * [api]
 * next-feature@0.2.4
 * December 30th 2026, 7:45:53 pm
 */
export const api = new ApiClient({
  baseURL: QUIZ_API_URL,
  userAgent: 'quiz',
  // The signed-in user's token, already refreshed. quiz-service takes the
  // student from it, so no request carries a student ID.
  onAuthenticated: async (config) => {
    const token = await getAccessToken();
    if (token) config.headers.Authorization = `Bearer ${token}`;
  },
});

// Something else on that address can answer 200 without being quiz-service.
// Fail here, naming the setting, rather than on the first missing field.
api.axios.interceptors.response.use((response) => {
  if (response.status !== 204 && typeof response.data !== 'object') {
    throw new Error(
      `${QUIZ_API_URL} did not answer like quiz-service. Check QUIZ_API_URL.`,
    );
  }
  return response;
});

export default api;
