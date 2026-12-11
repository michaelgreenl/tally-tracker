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
- `basic-ftp` (`^6.2.1`): `get-uri` in the Puppeteer tree of the ERD generator asks for 5.x.
- `mysql2` (`^3.24.4`), `@hono/node-server` (`^1.19.17`), and `valibot` (`^1.5.0`): the Prisma CLI pins 3.15.3, 1.19.11, and 1.2.0.

## Open tool advisories

`extract-zip@2.0.1` remains through the Puppeteer browser installer of the ERD generator. That installer extracts vendor browser archives. No app or API path uses it to extract user files. This limits exposure; it does not remove the build-machine risk.

The two `extract-zip` high-severity advisories have no published patch:

- [GHSA-jmr9-qjv8-65gv](https://github.com/advisories/GHSA-jmr9-qjv8-65gv).
- [GHSA-7pqw-9j4j-h8q3](https://github.com/advisories/GHSA-7pqw-9j4j-h8q3).

Three more advisories have no fix inside the ranges that their parent tools declare:

- `zod` 3.x through Expo's CLI and Puppeteer's `chromium-bidi`. The fix is in `zod` 4.6.6, a new major version for both tools. [GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5).
- `deepmerge@4.3.1`, low severity, through Expo's config loader. No fixed release exists. [GHSA-gcqx-w48m-w2h4](https://github.com/advisories/GHSA-gcqx-w48m-w2h4).
- `katex@0.16.47`, low severity, through Mermaid in the ERD generator. The fix is in 0.18.2, and Mermaid accepts only 0.16. [GHSA-238p-pmpm-9mq7](https://github.com/advisories/GHSA-238p-pmpm-9mq7).

Use official download sources. Do not point this installer at untrusted archives or mirrors. Use isolated CI runners without production secrets. Update the parent tools when they remove or fix this dependency.

The weekly dependency workflow keeps the full audit visible. No advisory is suppressed. A passing application test suite does not make the dependency audit clean.
