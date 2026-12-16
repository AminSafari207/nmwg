# nmwg

Manage WireGuard connections using NetworkManager.

I usually have multiple WireGuard configs in different directories. I want to import a group of them, decide which ones should connect automatically and remove them later using the same naming convention.

`nmwg` handles file selection and batch operations. NetworkManager handles the connections.

## Installation

Requires Linux, Node.js 22.13 or later and a running NetworkManager with WireGuard support. Make sure `nmcli` is available on your PATH and your account can manage connections.

```bash
npm ci
npm run build
install -Dm755 dist/nmwg.js "$HOME/.local/bin/nmwg"
nmwg --version
```

Add `$HOME/.local/bin` to your PATH if needed. Commander.js is bundled in the executable. You can also run `./dist/nmwg.js` directly.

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

**Import and autoconnect are two separate nmcli operations.** A profile can become active before the setting is applied. Disabling autoconnect leaves an already active tunnel running. If the second operation fails, check the UUID in the error before importing again.

```bash
nmcli connection modify uuid "$uuid" connection.autoconnect no
```

Replace `$uuid` with the reported UUID. Reimporting a file can create another profile.

## List

```bash
nmwg list
nmwg list --active
nmwg list -a
```

Prints one WireGuard connection name per line. An empty list produces no output.

## Delete

**Deletion takes effect immediately and can disconnect an active tunnel.** Check `nmwg list` first. The original config files stay on disk.

```bash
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
