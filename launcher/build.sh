#!/usr/bin/env bash
set -euo pipefail
out=${1:?Supply an absolute path for a new lab APK}
[[ "$out" == /* && ! -e "$out" && ! -L "$out" ]] || { echo 'Choose a new absolute output path' >&2; exit 1; }
cd "$(dirname "$0")"
sdk=${ANDROID_HOME:?Set ANDROID_HOME}
tools="$sdk/build-tools/36.0.0"
lib="$sdk/platforms/android-36/android.jar"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir "$tmp/classes" "$tmp/dex" "$tmp/assets"
cp -R res "$tmp/res"
python3 -B pack.py "$tmp/assets/home.html" "$tmp/res"
"$tools/aapt2" compile --dir "$tmp/res" -o "$tmp/res.zip"
"$tools/aapt2" link -I "$lib" --manifest AndroidManifest.xml -A "$tmp/assets" "$tmp/res.zip" -o "$tmp/app.apk"
javac --release 8 -encoding UTF-8 -cp "$lib" -d "$tmp/classes" src/Home.java src/LocalModels.java src/Reminders.java src/Forecast.java src/Inbox.java src/Telemetry.java src/Server.java src/Gadgets.java
jar cf "$tmp/classes.jar" -C "$tmp/classes" .
"$tools/d8" --min-api 29 --lib "$lib" --output "$tmp/dex" "$tmp/classes.jar"
(cd "$tmp/dex" && zip -q "$tmp/app.apk" classes.dex)
"$tools/zipalign" -f 4 "$tmp/app.apk" "$tmp/aligned.apk"
java --add-exports java.base/sun.security.tools.keytool=ALL-UNNAMED \
  --add-exports java.base/sun.security.x509=ALL-UNNAMED \
  -cp "$tools/lib/apksigner.jar" SignLab.java "$tmp/aligned.apk" "$tmp/signed.apk"
"$tools/apksigner" verify --verbose "$tmp/signed.apk"
"$tools/zipalign" -c 4 "$tmp/signed.apk"
cp -n "$tmp/signed.apk" "$out"
cmp "$tmp/signed.apk" "$out"
