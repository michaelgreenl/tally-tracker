# Releasing

Work happens on `dev`. `main` is the live version.

- A push to `dev` or `main` runs CI. On `main`, CI also deploys the web app to GitHub Pages.
- Render deploys the server from the branch set in its dashboard. Keep that branch set to `main`, and keep Auto-Deploy set to **After CI Checks Pass**. A failed CI run then stops the deploy. The `render:start` script applies database migrations before the server starts.
- Users keep their installed App Store builds after a server deploy. Keep each server change compatible with those builds.

## iOS release steps

1. **Set the build number.** On `dev`, increase `ios.buildNumber` in `packages/app/client/app.json`. Each upload needs a new build number. For a new App Store version, also increase `version`. Commit the change.
2. **Deploy the server.** Run `bun audit` and compare the result with [dependency security](dependency-security.md). Push `dev`, and wait until CI passes. Then merge `dev` into `main`, and push `main`.
3. **Check the live app.** Make sure that the Render deploy is complete. Open the App Store build of Tally, sign in, and change a counter.
4. **Archive.** On `main`, run `bun archive:ios` in `packages/app/client`.
5. **Upload.** In Xcode, open **Window > Organizer**. Select the new archive, then use **Distribute App** to upload it to App Store Connect.
6. **Test.** Install the build from TestFlight. Check sign-in, counters, sharing, History, purchases, reminders, and the [widget device checks](ios-widgets.md#verification).
7. **Submit.** In App Store Connect, select the build and submit it for App Review.
8. **Push the tag.** For example, run `git push origin ios/1.0.1-5`.

The web app sends the `X-App-Version` header, and the server must allow it. After a push to `main`, the web app can fail for a few minutes if GitHub Pages is live before Render is. Wait for the Render deploy.

For a server-only release, do only steps 2 and 3. If TestFlight shows a problem, fix it on `dev`. Then start again at step 1.

## Required updates

The app sends its version with each request. The server saves the version of each signed-in device.

To make an old version show the update screen, set `MIN_APP_VERSION` on Render, for example `1.2.0`. The screen has one button, which opens the App Store.

- Set it only after the new version is live in the App Store in each country.
- Before you set it, count the devices of each version. Run the command below in the Render Shell of the server.
- Never set it higher than a build that is in App Review. The reviewer would see only the update screen.
- Versions 1.1.0 and older have no update screen. The setting does not change them.

```bash
cd packages/app/server && node -e 'const {Client}=require("pg");const c=new Client({connectionString:process.env.POSTGRES_URL});c.connect().then(()=>c.query("SELECT COALESCE(app_version, $$older than 1.2.0$$) AS version, COUNT(DISTINCT session_id) AS devices FROM refresh_tokens WHERE rotated_at IS NULL AND expires_at > NOW() GROUP BY 1 ORDER BY 1")).then(r=>console.table(r.rows)).finally(()=>c.end())'
```

## Archive script

`bun archive:ios` does these steps:

1. It stops if the working tree has changes, if `origin/main` does not have the commit, or if a tag already uses the build number.
2. It stops if the Release build has Sign in with Apple off, or has no Google client IDs or no iOS RevenueCat key.
3. It runs the widget checks of `bun test:widgets`. If a check fails, it stops.
4. It regenerates `ios/` with `expo prebuild --clean` in production mode, so prebuild and the Release bundle read the same env files.
5. It archives a Release build within the CPU limits in [AGENTS.md](../AGENTS.md).
6. It saves `Tally <version> (<build>).xcarchive` in `~/Library/Developer/Xcode/Archives/<date>/`. Xcode's Organizer lists archives from that folder.
7. It adds a local annotated tag, `ios/<version>-<build>`, to the archived commit.

Reminders use `expo-notifications`. Its config plugin adds the Push Notifications entitlement, `aps-environment`, although Tally sends no push notifications. The signing profile must include that capability. The archive uses automatic signing with `-allowProvisioningUpdates`, which lets Xcode update the profile. If signing fails, enable Push Notifications for `com.tallytracker.app` in the Apple Developer account.

The Release build reads the API URL from `.env.production`. It also needs the local `.env` and `.env.production.local` files, which git ignores. In `.env`, set `EXPO_PUBLIC_APPLE_SIGN_IN_ENABLED=true` and the public iOS RevenueCat key, which starts with `appl_`. When `.env.sentry-build-plugin` has a Sentry token, the build uploads source maps and debug symbols to Sentry.

Tally uses only HTTPS and the system Keychain, which are exempt encryption. `app.json` declares this with `usesNonExemptEncryption: false`, so App Store Connect does not ask the export compliance question for each build.

Keep each archive that you upload. Its debug symbols match crash reports from that build. Do not add archives to git.
