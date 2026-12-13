#!/bin/sh
set -eu
# The archive and its tag must match a commit.
if [ -n "$(git status --porcelain)" ]; then
    echo 'Commit or stash your changes before you archive.' >&2
    exit 1
fi
# Releases come from main. Step 2 of docs/releasing.md pushes main, which updates origin/main.
if ! git merge-base --is-ancestor HEAD origin/main; then
    echo 'Archive a commit that is on main.' >&2
    exit 1
fi
version=$(node -p "require('./app.json').expo.version")
build=$(node -p "require('./app.json').expo.ios.buildNumber")
tag="ios/$version-$build"
if git rev-parse -q --verify "refs/tags/$tag" >/dev/null; then
    echo "$tag was already archived. Increase ios.buildNumber in app.json." >&2
    exit 1
fi
# Xcode's Organizer lists archives from this folder.
archive="$HOME/Library/Developer/Xcode/Archives/$(date +%F)/Tally $version ($build).xcarchive"

# The Release bundle reads the env files in production mode. Stop if it would ship without a sign-in method or
# without purchases.
NODE_ENV=production node -e '
require("@expo/env").load(process.cwd(), { silent: true });
const { env } = process;
const missing = [
    ["EXPO_PUBLIC_APPLE_SIGN_IN_ENABLED=true", env.EXPO_PUBLIC_APPLE_SIGN_IN_ENABLED === "true"],
    ["EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID", env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID],
    ["EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID", env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID],
    ["EXPO_PUBLIC_REVENUECAT_IOS_API_KEY", env.EXPO_PUBLIC_REVENUECAT_IOS_API_KEY?.startsWith("appl_")],
].flatMap(([name, set]) => (set ? [] : [name]));
if (missing.length) {
    console.error(`Set these values in .env or .env.production.local: ${missing.join(", ")}`);
    process.exit(1);
}
'
# Widget code runs while Tally is closed. Stop if its checks fail.
sh scripts/test-widgets.sh
# Production mode makes prebuild read the same env files as the Release bundle.
NODE_ENV=production expo prebuild --platform ios --clean
xcodebuild archive -workspace ios/Tally.xcworkspace -scheme Tally -configuration Release \
    -destination 'generic/platform=iOS' -archivePath "$archive" -allowProvisioningUpdates \
    -jobs 2 ONLY_ACTIVE_ARCH=YES SWIFT_USE_PARALLEL_WHOLE_MODULE_OPTIMIZATION=NO \
    OTHER_SWIFT_FLAGS='$(inherited) -j1 -num-threads 1'
git tag -a "$tag" -m "Tally $version ($build)"
echo "Saved $archive"
echo "Tagged $tag. Upload the archive from Xcode's Organizer. Push the tag after you submit the build."
