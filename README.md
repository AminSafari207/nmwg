# nmwg

Manage WireGuard connections using NetworkManager.

I usually have multiple WireGuard configs in different directories. I want to import a group of them, decide which ones should connect automatically and remove them later using the same naming convention.

`nmwg` handles file selection and batch operations. NetworkManager handles the connections.

## Install or update

From the repository root, run the following as your regular user.

```bash
./install.sh
nmwg --version
```

The installer builds from the current checkout, runs the tests and verifies the executable against NetworkManager before replacing `~/.local/bin/nmwg`. It prints a PATH instruction if necessary. Set `NMWG_BIN_DIR` to an absolute directory to install elsewhere.

To update an existing checkout with a tracking branch, run

```bash
git pull --ff-only
./install.sh
```

A fresh clone works the same way. The installer leaves your Git branch alone and skips replacement when the executable is identical.

### Requirements

- Linux with NetworkManager running and `nmcli` on PATH
- Node.js 22.13 or newer and npm
- GJS and the NetworkManager introspection bindings for WireGuard import
- Permission to manage NetworkManager connections

On Fedora the runtime packages include `NetworkManager`, `NetworkManager-libnm` and `gjs`. On Debian and Ubuntu look for `network-manager`, `gir1.2-nm-1.0` and `gjs`. Install Node.js and npm separately if needed.

For a local build run `npm ci && npm run build`. The output is one minified executable at `dist/nmwg.js`. Commander and the GJS helper are bundled. The executable runs without the checkout or node_modules.

## Uninstall

Run the uninstall script from the repository root.

```bash
./uninstall.sh
```

This removes only `~/.local/bin/nmwg`. Your WireGuard profiles, config files and local checkout stay intact.

If you installed into a custom directory, use the same absolute path for `NMWG_BIN_DIR`.

```bash
NMWG_BIN_DIR="$HOME/bin" ./uninstall.sh
```

## Import

```bash
nmwg import ./home.conf
nmwg import ./work ./personal ./backup.conf
nmwg import ./work ./personal -p de- nl-
nmwg import ./home.conf ./office.conf --autoconnect
```

Directories are searched recursively for regular `.conf` files. Use directories containing WireGuard configs. Other applications use the same extension and NetworkManager will try to parse each matching file.

Put files and directories before `-p`. The prefixes filter filenames across all inputs. For example, `-p de- nl-` selects both `de-01.conf` and `nl-01.conf`. It leaves the names unchanged. You can also repeat the option.

Autoconnect is disabled by default. I don't want every imported tunnel to compete for a connection at startup. Use separate commands for groups that need different settings.

Import saves the profile without activating it. Even with `--autoconnect`, NetworkManager blocks the initial automatic connection and stores the preference for later. To activate it manually, use `nmcli connection up uuid "$uuid"` with the UUID shown after import.

Importing the same file again can create another profile. Check `nmwg list` before retrying an unconfirmed import.

## List

```bash
nmwg list
nmwg list --active
nmwg list -a
```

The UUID identifies a specific saved profile. AUTO shows its autoconnect preference. Use `--active` to see which tunnels are running.

```text
UUID                                  AUTO  NAME
6ef0b044-b76f-47ce-91e6-39b12de73970  no    home
5574d0f9-90f4-4eb6-a3f1-fc896941baac  yes   home
```

## Autoconnect

```bash
nmwg autoconnect enable home
nmwg autoconnect disable --id 6ef0b044-b76f-47ce-91e6-39b12de73970
nmwg autoconnect enable -p de- nl-
nmwg autoconnect disable --all
```

This changes the saved preference. Enabling it can let NetworkManager connect an eligible profile. Disabling it leaves an active tunnel running.

## Selecting profiles

Both `autoconnect` and `delete` accept exact names or full UUIDs. A name selects every WireGuard profile with that name. Use `-i` or `--id` with one or more full UUIDs to select specific profiles. Use this option on its own. A positional UUID is always interpreted as a UUID.

## Delete

**Deletion takes effect immediately and can disconnect an active tunnel.** Check `nmwg list` first. The original config files stay on disk.

```bash
nmwg delete --id 6ef0b044-b76f-47ce-91e6-39b12de73970
nmwg delete home office
nmwg delete -p de- nl-
nmwg delete --all
```

Names match exactly. Multiple WireGuard profiles with the same name are all selected. Each deletion uses its UUID so other connection types with the same name are left alone.

- `--all` or `-a` ignores supplied names.
- `--prefix` or `-p` always narrows the selection, including with `--all`. Prefix matching is case-sensitive.
- `nmwg delete` without a selector fails.

## Other options

```bash
nmwg --verbose list
nmwg import --help
nmwg delete -h
nmwg -v
```

Progress and errors go to stderr. Verbose output includes file paths and UUIDs. Check it before sharing logs.

See [Command flow and development](docs/development.md) for implementation details, error handling and tests.
