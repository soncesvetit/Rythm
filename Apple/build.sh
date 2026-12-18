#!/bin/sh
set -eu
cd "$(dirname "$0")"
out="${OUT:-$PWD/.build}"
app="$out/Ritm.app"
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources/dist"
cp Info.plist "$app/Contents/"
plutil -insert CFBundleIconFile -string Ritm.icns "$app/Contents/Info.plist"
plutil -replace CFBundleIdentifier -string local.ritm.planner "$app/Contents/Info.plist"
plutil -insert LSMinimumSystemVersion -string 14.0 "$app/Contents/Info.plist"
cp Packaging/Ritm.icns "$app/Contents/Resources/"
cp ../ritm/dist/index.html ../ritm/dist/app.js "$app/Contents/Resources/dist/"
compile() {
  swiftc -module-cache-path "${MODULE_CACHE:-$out/modules}" -target "$1-apple-macosx14.0" Sources/*.swift -o "$2"
}
binary="$app/Contents/MacOS/Ritm"
if [ "${UNIVERSAL:-0}" = 1 ]; then
  compile arm64 "$out/Ritm-arm64"
  compile x86_64 "$out/Ritm-x86_64"
  lipo -create "$out/Ritm-arm64" "$out/Ritm-x86_64" -output "$binary"
else
  compile "$(uname -m)" "$binary"
fi
codesign --force --sign - "$app"
codesign --verify "$app"
echo "$app"
