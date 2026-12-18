#!/bin/sh
set -eu
cd "$(dirname "$0")"
out="${OUT:-$PWD/.build}"
mkdir -p "$out"
swiftc -module-cache-path "$out/modules" -target "$(uname -m)-apple-macosx14.0" Sources/Planner.swift Sources/Exchange.swift Sources/Web.swift Tests/Run.swift Tests/Loopback.swift -o "$out/tests"
"$out/tests" "$out/adapter.js"
