# quiz

Quiz and prep sessions, served by quiz-service at `QUIZ_API_URL`. Every call carries the signed-in user's token, and quiz-service takes the student from it.

| Hook | Action | Endpoint |
|---|---|---|
| `useGetTopics` | `getTopics` | `GET /api/quiz/topics` |
| `useStartSession` | `startSession` | `POST /api/quiz/sessions/start` |
| `useCompleteSession` | `completeSession` | `POST /api/quiz/sessions/event` |
| `useGetNextQuestion` | `getNextQuestion` | `GET /api/quiz/questions/next` |
| `useSubmitAnswer` | `submitAnswer` | `POST /api/quiz/answer/submit` |
| `useRateQuestion` | `rateQuestion` | `POST /api/quiz/prep/ratings` |

Client components import the hooks from `@edupulse/quiz`; server code imports the actions from `@edupulse/quiz/server`.

`useStartSession` runs on mount, once per visit. `useGetNextQuestion` is a mutation, because each call moves the session to another question.

Errors come back in the hook's `error` instead of going to the error page. A finished prep session has to be completed, or the next visit resumes it.

## Tests

`npx nx test quiz`
