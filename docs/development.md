# Command flow and development

## Project structure

| Location | Responsibility |
| --- | --- |
| `src/index.ts` | Register Commander commands, arguments and global options. |
| `src/features/import` | Discover files, import profiles and set autoconnect. |
| `src/features/list` | Format saved or active connection names. |
| `src/features/delete` | Delete matching profiles by UUID. |
| `src/features/autoconnect` | Apply changes to the saved autoconnect preference. |
| `src/shared/network-manager` | Execute nmcli, parse responses and expose WireGuard profiles. |
| `src/shared` | Share logging and prefix matching between commands. |
| `scripts/build.mts` | Bundle the executable with Commander and its license. |
| `tests` | Exercise the built executable with an isolated nmcli fixture. |

Keep option types and constants with the feature that owns them. Move behavior to shared code when another feature needs it.

## Import

1. Resolve each path and finish discovery before calling NetworkManager. An invalid input stops the batch here.
2. Walk directories without following nested symlinks. Explicit paths follow the supplied link. Compare prefixes with the filename excluding `.conf`. Deduplicate absolute paths and sort them for predictable output.
3. Pass the file path and desired preference to the embedded GJS helper. libnm parses the file and generates the UUID. The Node process receives only the UUID on success.
4. Set `connection.autoconnect` before serializing the profile. Submit a single [AddConnection2 request](https://networkmanager.dev/docs/api/latest/gdbus-org.freedesktop.NetworkManager.Settings.html) with `TO_DISK | BLOCK_AUTOCONNECT`. These flags persist the profile and block immediate activation independently of the stored preference.
5. If the call fails or times out, report the file and continue. Inspect the saved profiles before retrying. There is no fallback to `nmcli connection import` because changing autoconnect after creation leaves a window for activation.

Discovery only removes duplicates within one invocation. Different paths with identical content can still create multiple connections.

## List, delete and autoconnect

```text
connection show [--active]
  -> read UUID, type and autoconnect
  -> keep unique WireGuard UUIDs
  -> read connection.id by UUID
  -> print rows or apply shared selectors
  -> delete or modify each selected UUID
```

Reading each name separately costs one extra process per WireGuard profile. It keeps colons, backslashes and line breaks in names out of the row parser. List escapes control characters. Delete uses the original name.

Both mutation commands use `selectConnections`. Explicit `--id` rejects mixed selectors and requires full UUIDs. A positional UUID takes precedence over a name. Autoconnect skips profiles already in the requested state.

Selection starts with all WireGuard profiles when given only prefixes or when `--all` is present. Otherwise it starts with exact name matches. Prefixes are applied last. A malformed inventory stops deletion before any changes.

## Execution and errors

Commands run sequentially. `spawnSync` passes an argument array directly to nmcli. The C locale and disabled colors keep success messages predictable. The nmcli wait limit is 30 seconds with a 35-second process timeout. After a timeout, inspect saved profiles before retrying.

Exit code 0 indicates success, including an empty list or a prefix selection matching nothing. Invalid arguments, missing requested profiles, empty import selections and failed operations return a nonzero status. Individual operation failures leave successful changes in place and the batch continues. Import failures omit raw diagnostics because configuration values may appear there.

## Build and installation

The build compiles the GJS helper in memory and embeds it in the Node bundle. esbuild minifies both stages and retains the Commander license. Minification reduces file size and leaves the TypeScript source as the place to debug.

`install.sh` uses a temporary copy of the build inputs and installs locked dependencies with lifecycle scripts disabled. It verifies the copy, version and read-only list command before renaming the candidate in the destination directory. A failed check leaves the previous executable in place. The same procedure handles updates without running Git or changing shell startup files.

## Adding a command

1. Create a folder under `src/features`. Define command options in `types.ts` and put behavior in a named function.
2. Register the command in `src/index.ts`. Reuse `getConnections` for profile selection and `nmcli` for execution.
3. Extend `tests/nmcli.ts` with any new responses. Add a success case and a failure case in `tests/cli.test.mts`. Assert the actual arguments passed to nmcli.
4. Update the README examples and run `npm test`.

`npm run check` checks types. `npm test` rebuilds and runs the copied executable under a temporary PATH containing only Node and the test fixture. The import regression test runs the embedded helper through GJS with a generated config and intercepts the D-Bus request. It checks both preference values, the activation block, key presence and peer count. Tests require no live NetworkManager. For a read-only smoke test, compare `./dist/nmwg.js list -a` with `nmcli -f UUID,AUTOCONNECT,NAME,TYPE connection show --active`.
