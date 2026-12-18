#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
xcodebuild -version
out="$PWD/.build/ios"
mkdir -p "$out"
device=$(xcrun simctl list devices available -j | python3 -c '
import json,sys
phones=[d for k,v in json.load(sys.stdin)["devices"].items() if ".iOS-" in k for d in v if d["name"].startswith("iPhone")]
if not phones: sys.exit("Install an iOS simulator runtime in Xcode")
print(next((d for d in phones if d["state"]=="Booted"), phones[-1])["udid"])')
echo "Simulator $device"
xcrun simctl bootstatus "$device" -b
build=(xcodebuild -project Ritm.xcodeproj -scheme Ritm -derivedDataPath "$out" -quiet)
"${build[@]}" -configuration Release -destination 'generic/platform=iOS' CODE_SIGNING_ALLOWED=NO build
"${build[@]}" -configuration Debug -destination "platform=iOS Simulator,id=$device" build
app="$out/Build/Products/Debug-iphonesimulator/Ritm.app"
test -s "$app/dist/app.js"
test -s "$app/dist/index.html"
xcrun simctl install "$device" "$app"
xcrun simctl launch "$device" local.ritm.planner
sleep 4
xcrun simctl terminate "$device" local.ritm.planner
"${build[@]}" -configuration Debug -destination "platform=iOS Simulator,id=$device" -parallel-testing-enabled NO test
