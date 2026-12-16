#!/usr/bin/env bash
set -euo pipefail

fail() {
  printf 'nmwg: %s\n' "$*" >&2
  exit 1
}

for tool in node npm nmcli gjs mktemp cp mkdir install cmp mv rm uname dirname; do
  command -v "$tool" >/dev/null || fail "Missing required command: $tool"
done

[[ $(uname -s) == Linux ]] || fail 'Linux is required.'
node -e 'const [major, minor] = process.versions.node.split(".").map(Number)
process.exit(major > 22 || (major === 22 && minor >= 13) ? 0 : 1)' || fail 'Node.js 22.13 or newer is required.'
npm --version >/dev/null || fail 'npm is unavailable.'
nmcli --wait 5 -t -f UUID connection show >/dev/null || fail 'Cannot reach NetworkManager.'
gjs -c 'imports.gi.versions.NM = "1.0"
const { NM } = imports.gi
if (!NM.conn_wireguard_import || !NM.SettingsAddConnection2Flags.BLOCK_AUTOCONNECT)
  throw new Error("Missing WireGuard support")' || fail 'Install the NetworkManager introspection bindings for GJS.'

bin_dir=${NMWG_BIN_DIR:-"$HOME/.local/bin"}
[[ $bin_dir = /* ]] || fail 'NMWG_BIN_DIR must be an absolute path.'
mkdir -p -- "$bin_dir"
target="$bin_dir/nmwg"
[[ -w $bin_dir && -x $bin_dir ]] || fail "Cannot write to $bin_dir"
[[ ! -L $target && ( ! -e $target || -f $target ) ]] || fail "Refusing to replace a symlink or special file at $target"

cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
for path in package.json package-lock.json tsconfig.json src scripts tests; do
  [[ -r $path ]] || fail "Missing project file or directory: $path"
done

work=$(mktemp -d)
candidate=''
cleanup() {
  if [[ -n $candidate ]]; then rm -f -- "$candidate"; fi
  rm -rf -- "$work"
}
trap cleanup EXIT
trap 'exit 1' INT TERM HUP

# Keep the checkout and any existing installation intact while building.
cp -R package.json package-lock.json tsconfig.json src scripts tests "$work/"
cd -- "$work"
expected=$(node -p 'require("./package.json").version')
printf 'Building and testing nmwg %s\n' "$expected"
npm ci --include=dev --ignore-scripts --no-audit --no-fund
npm test

candidate=$(mktemp "$bin_dir/.nmwg.XXXXXXXX")
install -m 755 dist/nmwg.js "$candidate"
cmp -s dist/nmwg.js "$candidate" || fail 'Executable copy failed verification.'
[[ $("$candidate" --version) == "$expected" ]] || fail 'Executable version mismatch.'
"$candidate" list >/dev/null || fail 'Unable to list WireGuard profiles.'

if [[ -x $target ]] && cmp -s "$target" "$candidate"; then
  printf 'nmwg %s is already up to date at %s\n' "$expected" "$target"
else
  mv -fT -- "$candidate" "$target"
  candidate=''
  printf 'Installed nmwg %s at %s\n' "$expected" "$target"
fi

if [[ $(command -v nmwg || true) != "$target" ]]; then
  printf 'To use this copy, add the following to your shell configuration\nexport PATH=%q:"$PATH"\n' "$bin_dir"
fi
