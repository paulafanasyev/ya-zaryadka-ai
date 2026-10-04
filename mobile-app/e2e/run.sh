#!/usr/bin/env bash
# Android smoke/E2E test: install APK, exercise core UI, start the camera workout,
# then verify the real camera/CV engine through logcat instead of long UI hierarchy polling.
set -uo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
OUT="$ROOT/mobile-app/e2e/out"
mkdir -p "$OUT"
APK=$(ls "$ROOT"/dist/*.apk | head -1)
echo "APK: $APK"

adb wait-for-device
for i in {1..30}; do
  STATE="$(adb get-state 2>/dev/null || true)"
  [ "$STATE" = "device" ] && break
  sleep 2
done
if [ "$(adb get-state 2>/dev/null || true)" != "device" ]; then
  echo "::error::ADB device did not reach online state."
  adb devices -l || true
  exit 1
fi

adb shell getprop ro.build.version.release || true
adb install -r -g "$APK" || exit 1
adb logcat -c || true
adb logcat -v time > "$OUT/logcat.txt" 2>&1 &
LOGPID=$!

export MAESTRO_CLI_NO_ANALYTICS=1
cd "$OUT"
maestro test --format junit --output "$OUT/report.xml" --debug-output "$OUT/debug" "$ROOT/mobile-app/e2e/flows/main.yaml"
RC=$?

# The flow intentionally ends immediately after starting the workout. Keep the app
# alive long enough for Camera2 + MediaPipe initialization to be observable.
sleep 15

STATE="$(adb get-state 2>/dev/null || true)"
if [ "$STATE" = "device" ]; then
  adb exec-out screencap -p > "$OUT/final.png" || true
else
  echo "::error::ADB device went offline during/after the workout flow."
  adb devices -l || true
  RC=1
fi

kill "$LOGPID" 2>/dev/null || true
wait "$LOGPID" 2>/dev/null || true

grep -E "YZCV|ReactNativeJS|CameraService|Camera2Client|chromium|FATAL|AndroidRuntime" "$OUT/logcat.txt" > "$OUT/cv-log.txt" || true
echo "----- CV log (tail) -----"
tail -n 120 "$OUT/cv-log.txt" || true

if grep -q "YZCV ready source=local" "$OUT/logcat.txt"; then
  echo "CV engine started from bundled offline assets."
else
  echo "::error::No 'YZCV ready source=local' in logcat."
  RC=1
fi

if grep -q "Camera .*Opened\|CameraDevice.StateCallback onOpened\|First frame done" "$OUT/logcat.txt"; then
  echo "Camera opened and produced a frame."
else
  echo "::error::Camera did not produce a confirmed opened/first-frame event."
  RC=1
fi

if grep -q "FATAL EXCEPTION" "$OUT/logcat.txt"; then
  echo "::error::App crash (FATAL EXCEPTION) found in logcat."
  RC=1
fi

exit "$RC"
