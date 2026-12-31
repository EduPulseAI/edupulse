# quiz

Quiz and prep sessions, served by quiz-service at `QUIZ_API_URL`. Every call carries the signed-in user's token, and quiz-service takes the student from it.

| Hook | Action | Endpoint |
|---|---|---|
| `useGetTopics` | `getTopics` | `GET /api/quiz/topics` |
| `useStartSession` | `startSession` | `POST /api/quiz/sessions/start` |
| `useGetNextQuestion` | `getNextQuestion` | `GET /api/quiz/questions/next` |
| `useSubmitAnswer` | `submitAnswer` | `POST /api/quiz/answer/submit` |
| `useRateQuestion` | `rateQuestion` | `POST /api/quiz/prep/ratings` |

Client components import the hooks from `@edupulse/quiz`; server code imports the actions from `@edupulse/quiz/server`.

`useGetNextQuestion` is a mutation, because each call moves the session to another question.

## Tests

`npx nx test quiz`
