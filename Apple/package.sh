#!/bin/sh
set -eu
cd "$(dirname "$0")"
base="$PWD/.build"
mkdir -p "$base"
work=$(mktemp -d "$base/package.XXXXXX")
image="$base/Ritm-0.1-universal.dmg"
volume="$work/mount"
mkdir -p "$volume" "$work/Ritm.iconset"
export PYTHONPATH="$base/dmg-tools"
if ! python3 -c 'import ds_store, mac_alias' 2>/dev/null; then
  python3 -m pip install --target "$PYTHONPATH" ds-store==1.3.1 mac-alias==2.2.2
fi
swiftc -module-cache-path "$base/modules" Packaging/Artwork.swift -o "$work/draw"
"$work/draw" "$work"
tiffutil -cathidpicheck "$work/Cover.png" "$work/Cover@2x.png" -out "$work/Cover.tiff"
MODULE_CACHE="$base/modules" OUT="$work" UNIVERSAL=1 ./build.sh
hdiutil create -size 40m -volname "Ритм" -fs HFS+ "$work/staging.dmg"
hdiutil attach -nobrowse -noautoopen -mountpoint "$volume" "$work/staging.dmg"
trap 'hdiutil detach "$volume"' EXIT
ditto "$work/Ritm.app" "$volume/Ritm.app"
ln -s /Applications "$volume/Applications"
mkdir "$volume/.background"
cp "$work/Cover.tiff" "$volume/.background/"
cp Packaging/Ritm.icns "$volume/.VolumeIcon.icns"
SetFile -a C "$volume"
python3 Packaging/layout.py "$volume"
hdiutil detach "$volume"
trap - EXIT
hdiutil convert "$work/staging.dmg" -format UDZO -imagekey zlib-level=9 -o "$work/final.dmg"
hdiutil verify "$work/final.dmg"
mv "$work/final.dmg" "$image"
echo "$image"
