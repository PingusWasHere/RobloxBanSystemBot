# Contributing

Contributions are welcome when they preserve the project's security model, auditability, and use of official Discord and Roblox APIs.

## Development setup

```bash
npm install
npm run validate-startup
npm test
npm run lint
npm run format:check
```

## Before opening a pull request

1. Keep changes focused.
2. Add or update tests for behavior changes.
3. Use parameterized queries for PostgreSQL access and repository methods for every storage provider.
4. Never log tokens, API keys, secrets, cookies, or authorization headers.
5. Do not add client-accessible moderation RemoteEvents.
6. Verify Roblox routes against official documentation.
7. Run all validation commands.
8. Update `CHANGELOG.md` for user-facing changes.

## Pull request description

Include:

- the problem being solved;
- the implementation approach;
- security or compatibility considerations;
- tests performed;
- configuration or migration changes.

## Code style

- Modern JavaScript ES modules.
- No TypeScript.
- Prettier formatting.
- ESLint must pass.
- Comments only where behavior is not self-explanatory.
- User-facing text must be written in English.

## Commit examples

```text
feat: add moderation case export
fix: verify unban state before revoking case
docs: expand Roblox bridge installation guide
test: cover Messaging Service rate limits
```

---

`PINGUS // Contributions should make moderation safer, clearer, or more reliable.`
