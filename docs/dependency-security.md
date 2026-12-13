# Dependency security

Run `bun audit` before release. Advisory results can change without a lockfile change.

## Security updates

The lockfile includes fixes for the runtime socket parser, engine, WebSocket library, request parser, and URL decoder. It also updates affected build and test dependencies.

These three overrides cross an upstream dependency range. Each one needs a check of the code that uses it:

- `decode-uri-component@0.5.1` fixes recursive decoding and repeated scans of malformed URLs. Expo Router still uses CommonJS `query-string@7.1.3`. Its one-line patch reads the new decoder's default export. Remove this patch and override when Expo Router selects a fixed, compatible dependency chain. The route-parameter test covers this module boundary. [Recursion advisory](https://github.com/SamVerschueren/decode-uri-component/security/advisories/GHSA-vcc3-ghjq-m6fr), [repeated-scan advisory](https://github.com/SamVerschueren/decode-uri-component/security/advisories/GHSA-qr28-fpjm-wq7f).
- `deepmerge-ts@8.0.2` fixes recursive-object handling. Prisma uses its `deepmerge` export for configuration. Remove the override when Prisma selects version 8 or later. Check Prisma generation and schema validation after updates.
- `image-size@2.0.4` fixes image-parser loops in the older Metro dependency tree. That caller supplies a buffer, which the new API supports. It does not use the removed file-path API. Remove the override when React Native selects a fixed dependency. Check asset parsing and platform exports after updates.

These overrides also cross the range that a parent package declares. Check them after an update of a parent. Remove an override when each parent accepts its version, or when no package uses it.

- `ws` (`^8.23.0`): React Native, Metro, and Cypress ask for 7.x. The Socket.IO client and the server's Socket.IO adapter ask for `~8.18.3`.
- `minimatch` (`^9.0.9`): ESLint and its plugins ask for 3.x. Expo, `glob`, and typescript-eslint ask for 10.x.
- `brace-expansion` (`^5.0.12`): `minimatch` 9 asks for 2.x.
- `picomatch` (`^4.0.5`): `micromatch`, `anymatch`, `readdirp`, and `jest-util` ask for 2.x.
- `uuid` (`^13.0.2`): `xcode` asks for 7.x, and `@bacons/xcode` asks for 8.x. Version 13 is ESM only, and `xcode` loads it with `require` during `expo prebuild`. This works only in a Node version that can `require` an ES module, for example 22.12 or later.
- `esbuild` (`^0.28.1`): `tsup` asks for 0.27.
- `@xmldom/xmldom` (`^0.8.15`): `@expo/plist` asks for 0.7.
- `mysql2` (`^3.24.4`), `@hono/node-server` (`^1.19.17`), and `valibot` (`^1.5.0`): the Prisma CLI pins 3.15.3, 1.19.11, and 1.2.0.

## Open tool advisories

On 2026-12-13, `bun audit` reports 12 advisories in 6 packages. Each package is a build or development tool, or a parser that gets no input from a user. No advisory has a fix inside the range that its parent declares:

- `effect@3.20.0`, high severity. `@prisma/config` pins this version, and the fix is in 3.22.1. [GHSA-7589-6fvf-x4pw](https://github.com/advisories/GHSA-7589-6fvf-x4pw).
- `zod` 3.x, high severity, through Expo's CLI. The fix is in `zod` 4.6.6, a new major version for the CLI. The app, the API, and core use 4.6.6. [GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5).
- `@hono/node-server@1.19.17`, moderate severity, through the local dev server of the Prisma CLI. The fix is in 2.1.3, and the Prisma CLI pins 1.19.11. [GHSA-rmxm-3fg6-px4f](https://github.com/advisories/GHSA-rmxm-3fg6-px4f), [GHSA-jpvv-r467-5p4w](https://github.com/advisories/GHSA-jpvv-r467-5p4w).
- `css-what@6.2.2`, moderate severity, through `react-native-svg` and `css-select`, which accepts only 6.x. The fix is in 8.1.0. Tally gives it no selector from a user. [GHSA-4x64-245j-54h4](https://github.com/advisories/GHSA-4x64-245j-54h4), [GHSA-2xp8-p559-r942](https://github.com/advisories/GHSA-2xp8-p559-r942), [GHSA-9j36-46c5-8qff](https://github.com/advisories/GHSA-9j36-46c5-8qff).
- `glob` 10.x and 13.x, moderate severity, through `@bacons/apple-targets` and Expo's tools. The fix is after 14.0.5. [GHSA-3g3m-2fjr-6pw4](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4), [GHSA-qxr8-q827-836c](https://github.com/advisories/GHSA-qxr8-q827-836c), [GHSA-c6wh-w8c3-cv3g](https://github.com/advisories/GHSA-c6wh-w8c3-cv3g).
- `minimatch@9.0.9`, moderate severity. The override above holds 9.x, and the fix is in 11.0.8. [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249), [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4).

Use isolated CI runners without production secrets. Update a parent tool when it accepts a fixed version.

The weekly dependency workflow keeps the full audit visible. No advisory is suppressed. A passing application test suite does not make the dependency audit clean.
