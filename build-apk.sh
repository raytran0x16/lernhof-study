#!/usr/bin/env bash
# Builds the signed release APK: tests, web bundle, Capacitor sync, Gradle. Prints where it is.
set -euo pipefail
cd "$(dirname "$0")"
export JAVA_HOME="${JAVA_HOME:-$HOME/Android/jdk}"
export PATH="$HOME/Android/jdk/bin:$PATH"
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Android/Sdk}"
pnpm -s test
pnpm -s build
pnpm exec cap sync android
(cd android && ./gradlew --quiet assembleRelease)
version=$(node -p "require('./package.json').version")
out="lernhof-study-$version.apk"
cp android/app/build/outputs/apk/release/app-release.apk "$out"
"$ANDROID_HOME/build-tools/36.0.0/apksigner" verify --print-certs "$out" | head -3
echo "APK: $PWD/$out ($(du -h "$out" | cut -f1))"
