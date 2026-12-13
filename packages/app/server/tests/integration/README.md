# PostgreSQL integration tests

This lane runs real Express routes, repositories, transactions, and committed Prisma migrations against the dedicated `tally_tracker_test` database. It replaces only the outside services: Apple, Google, email, and the RevenueCat HTTP API. Two lock-race tests also replace the user lock. The billing tests replace Socket.IO with an emitter that sends nothing, and the Apple, Google, and login-limit tests run with no Socket.IO server.

From the repository root, run:

```bash
bun run test:db:start
bun --filter=@tally/core run generate:client
bun run test:db:migrate
POSTGRES_URL=postgresql://tally_test_user:tally_test_password@127.0.0.1:5433/tally_tracker_test bun --filter=@tally/core run migrate:check
VITEST_MAX_WORKERS=1 bun run test:integration
bun run test:db:stop
```

Run the stop command even if a prior step fails. The test database uses the distinct `tally-tracker-test` Compose project and `postgres-test` service on `127.0.0.1:5433` by default. Set `TALLY_TEST_DB_PORT` on each command if that port is unavailable. Its data directory is tmpfs and does not reuse the development volume.

Before collecting tests or importing Prisma and the app, `vitest.integration.config.ts` requires `NODE_ENV=test`, `TALLY_TEST_DB_RESET=1`, a PostgreSQL URL on `localhost` or `127.0.0.1`, the exact database path `/tally_tracker_test`, and no query parameters or URL fragment. Setup clears only application tables before each test and leaves `_prisma_migrations` intact.
