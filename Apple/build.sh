#!/bin/sh
set -eu
cd "$(dirname "$0")"
out="${OUT:-$PWD/.build}"
app="$out/Ritm.app"
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources/dist"
cp Info.plist "$app/Contents/"
cp ../ritm/dist/index.html ../ritm/dist/app.js "$app/Contents/Resources/dist/"
swiftc -module-cache-path "$out/modules" -target "$(uname -m)-apple-macosx14.0" Sources/*.swift -o "$app/Contents/MacOS/Ritm"
codesign --force --sign - "$app"
codesign --verify "$app"
echo "$app"
