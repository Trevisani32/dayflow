#!/usr/bin/env bash
set -euo pipefail

(( $# >= 1 )) || { printf '%s\n' 'uso: hash-dos-arquivos.sh <pasta> [<pasta>...]' >&2; exit 2; }
for pasta in "$@"; do
  [[ -d "$pasta" ]] || { printf 'pasta inexistente: %s\n' "$pasta" >&2; exit 2; }
  (cd "$pasta" && find . -type f ! -name '*.md' -print0 | LC_ALL=C sort -z | xargs -0 sha256sum)
done | sha256sum | cut -d' ' -f1
