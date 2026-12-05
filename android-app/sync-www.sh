#!/usr/bin/env bash
# Kopiuje aktualną aplikację (../index.html) do www/ i synchronizuje projekt Android.
set -e
cd "$(dirname "$0")"
mkdir -p www
cp ../index.html www/index.html
npx cap sync android
