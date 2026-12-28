#!/bin/zsh
# Finder can open a terminal without Homebrew's bin directory on PATH.
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin"
cd -- "${0:A:h}" || exit 1
if ! command -v node >/dev/null; then
  print -u2 'Install Node.js 22.13 or newer to play with accounts. Revline.html also opens directly for guest play.'
elif node tools/start-game.mjs "$@"; then
  exit 0
fi
if [[ -t 0 ]]; then
  read -r '?Press Return to close.'
fi
exit 1
