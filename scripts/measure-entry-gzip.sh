#!/usr/bin/env bash
# ************************************************************************** #
#                                                                            #
#                                                        :::      ::::::::   #
#   measure-entry-gzip.sh                              :+:      :+:    :+:   #
#                                                    +:+ +:+         +:+     #
#   By: dlesieur <dlesieur@student.42.fr>          +#+  +:+       +#+        #
#                                                +#+#+#+#+#+   +#+           #
#   Created: 2026/12/05 00:00:00 by dlesieur          #+#    #+#             #
#   Updated: 2026/12/05 00:00:00 by dlesieur         ###   ########.fr       #
#                                                                            #
# ************************************************************************** #
#
# measure-entry-gzip.sh [BUILD_DIR] [NEEDLE...] — the PM14 method, kept in the repo (LC1).
# Prints the entry chunk (the index-*.js that BUILD_DIR/index.html loads as its module
# script), its raw and gzip -9 sizes, the gzip sum of every JS chunk, and for each NEEDLE
# how many times it appears in the entry. A NEEDLE written chunk:NAME instead prints the gzip
# -9 size of BUILD_DIR/assets/NAME-*.js (e.g. chunk:SignedInApp, the signed-in boot chunk
# that holds the top bar since the app was split). Build first:
#   bash scripts/docker-run.sh build-offline && bash scripts/measure-entry-gzip.sh build
# Compare two commits by building each and diffing the "entry_gzip" lines.
# Caveat: the entry is only the module script index.html names; a chunk it imports
# statically (modulepreload) also loads at boot but is not counted, so moving code into
# such a chunk reads as a saving here. The modulepreload list is printed so that shows.
set -euo pipefail
dir=${1:-build}
shift || true
html="$dir/index.html"
[ -f "$html" ] || { echo "measure-entry-gzip: no $html (build first)" >&2; exit 1; }
entry=$(grep -o '<script type="module"[^>]*src="[^"]*"' "$html" | grep -o 'src="[^"]*"' | head -1 | sed 's/^src="\/\{0,1\}//; s/"$//')
if [ -z "$entry" ] || [ ! -f "$dir/$entry" ]; then
  echo "measure-entry-gzip: no module script in $html" >&2
  exit 1
fi
gz() { gzip -9 -c "$1" | wc -c; }
echo "entry=$entry"
echo "entry_raw=$(wc -c < "$dir/$entry")"
echo "entry_gzip=$(gz "$dir/$entry")"
total=0
count=0
while IFS= read -r -d '' chunk; do
  total=$((total + $(gz "$chunk")))
  count=$((count + 1))
done < <(find "$dir/assets" -name '*.js' -print0)
echo "js_chunks=$count"
echo "js_gzip_sum=$total"
echo "modulepreload=$(grep -o 'rel="modulepreload"[^>]*href="[^"]*"' "$html" | grep -o 'href="[^"]*"' | sed 's/^href="//; s/"$//' | tr '\n' ' ')"
for needle in "$@"; do
  case $needle in
    chunk:*)
      name=${needle#chunk:}
      for f in "$dir/assets/$name"-*.js; do
        [ -f "$f" ] && echo "chunk_gzip[$name]=$(gz "$f") ${f##*/}"
      done
      continue ;;
  esac
  echo "in_entry[$needle]=$(grep -o -F -- "$needle" "$dir/$entry" | wc -l)"
done
