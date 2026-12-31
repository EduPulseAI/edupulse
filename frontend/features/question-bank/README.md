# question-bank

For editors: finds questions in the question bank and writes their answer options.

There are two API clients in `src/lib/config/client.ts`:

- `quiz` is quiz-service, at `QUIZ_API_URL`. Every action below uses it. quiz-service searches the bank for the editor and stores the options. It needs `options:write`.
- `api`, the default export, is the question bank itself, at `QUESTION_BANK_API_URL`. No action uses it yet, so the setting is optional.

| Hook | Action | Endpoint |
|---|---|---|
| `useSearchQuestions` | `searchQuestions` | `GET /api/quiz/admin/questions` |
| `useGetOptions` | `getOptions` | `GET /api/quiz/admin/questions/{id}/versions/{version}/options` |
| `useWriteOptions` | `writeOptions` | `PUT /api/quiz/admin/questions/{id}/versions/{version}/options` |

Client components import the hooks from `@edupulse/question-bank`; server code imports the actions from `@edupulse/question-bank/server`. Errors come back in the hook's `error`.

## Tests

`npx nx test question-bank`
