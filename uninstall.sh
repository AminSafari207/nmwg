#!/usr/bin/env bash
set -euo pipefail

fail() {
  printf 'nmwg: %s\n' "$*" >&2
  exit 1
}

bin_dir=${NMWG_BIN_DIR:-"$HOME/.local/bin"}
[[ $bin_dir = /* ]] || fail 'NMWG_BIN_DIR must be an absolute path.'
target="$bin_dir/nmwg"

[[ ! -L $target && ( ! -e $target || -f $target ) ]] || fail "Refusing to remove a symlink or special file at $target"

if [[ ! -e $target ]]; then
  printf 'nmwg is not installed at %s\n' "$target"
  exit 0
fi

rm -- "$target"
printf 'Removed nmwg from %s\n' "$target"
