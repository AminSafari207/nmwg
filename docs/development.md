# Command flow and development

## Project structure

| Location | Responsibility |
| --- | --- |
| `src/index.ts` | Register Commander commands, arguments and global options. |
| `src/features/import` | Discover files, import profiles and set autoconnect. |
| `src/features/list` | Format saved or active connection names. |
| `src/features/delete` | Resolve selectors and remove matching profiles. |
| `src/shared/network-manager` | Execute nmcli, parse responses and expose WireGuard profiles. |
| `src/shared` | Share logging and prefix matching between commands. |
| `scripts/build.mts` | Bundle the executable with Commander and its license. |
| `tests` | Exercise the built executable with an isolated nmcli fixture. |

Keep option types and constants with the feature that owns them. Move behavior to shared code when another feature needs it.

## Import

1. Resolve each path and finish discovery before calling NetworkManager. An invalid input stops the batch here.
2. Walk directories without following nested symlinks. Explicit paths follow the supplied link. Compare prefixes with the filename excluding `.conf`. Deduplicate absolute paths and sort them for predictable output.
3. Run `nmcli connection import type wireguard file <path>`. NetworkManager validates the file. The CLI never needs to read a private key.
4. Extract the UUID from the success message. Run `nmcli connection modify uuid <uuid> connection.autoconnect no` or use `yes` for the whole batch.
5. On an unexpected success message, leave the imported profile in place. Guessing by name could modify an older profile. Inspect `nmcli -f NAME,UUID,TYPE,AUTOCONNECT connection show` before retrying.

Discovery only removes duplicates within one invocation. Different paths with identical content can still create multiple connections.

## List and delete

```text
connection show [--active]
  -> read UUID and type
  -> keep unique WireGuard UUIDs
  -> read connection.id by UUID
  -> list names or apply delete selectors
  -> delete each selected UUID
```

Reading each name separately costs one extra process per WireGuard profile. It keeps colons, backslashes and line breaks in names out of the row parser. List escapes control characters. Delete uses the original name.

Delete starts with all WireGuard profiles when given only prefixes or when `--all` is present. Otherwise it starts with exact name matches. Prefixes are applied last. A malformed inventory stops deletion before any changes.

## Execution and errors

Commands run sequentially. `spawnSync` passes an argument array directly to nmcli. The C locale and disabled colors keep success messages predictable. The nmcli wait limit is 30 seconds with a 35-second process timeout. After a timeout, inspect saved profiles before retrying.

Exit code 0 indicates success, including an empty list or a prefix deletion matching nothing. Invalid arguments, missing requested names, empty import selections and failed operations return a nonzero status. Individual operation failures leave successful changes in place and the batch continues. Import failures omit raw nmcli diagnostics because configuration values may appear there.

## Adding a command

1. Create a folder under `src/features`. Define command options in `types.ts` and put behavior in a named function.
2. Register the command in `src/index.ts`. Reuse `getConnections` for profile selection and `nmcli` for execution.
3. Extend `tests/nmcli.ts` with any new responses. Add a success case and a failure case in `tests/cli.test.mts`. Assert the actual arguments passed to nmcli.
4. Update the README examples and run `npm test`.

`npm run check` checks types. `npm test` rebuilds and runs the copied executable under a temporary PATH containing only Node and the test fixture. It never requires access to the system NetworkManager. For a read-only smoke test, compare `./dist/nmwg.js list -a` with `nmcli -f NAME,TYPE connection show --active`.
