// Compiled separately for GJS and embedded in the Node executable.
declare function print(value: string): void
declare const ARGV: [string, string]
declare const imports: {
  gi: {
    versions: { NM: string }
    NM: {
      conn_wireguard_import(path: string): {
        get_setting_connection(): { autoconnect: boolean }
        get_uuid(): string
        to_dbus(flags: number): { deepUnpack(): unknown }
      }
      ConnectionSerializationFlags: { ALL: number }
      SettingsAddConnection2Flags: { TO_DISK: number, BLOCK_AUTOCONNECT: number }
    }
    GLib: { Variant: new (signature: string, values: unknown[]) => unknown }
    Gio: {
      BusType: { SYSTEM: number }
      DBusCallFlags: { NONE: number }
      bus_get_sync(bus: number, cancellable: null): { call_sync(...args: unknown[]): unknown }
    }
  }
}

imports.gi.versions.NM = '1.0'
const { NM, GLib, Gio } = imports.gi
const [file, value] = ARGV
const profile = NM.conn_wireguard_import(file)
profile.get_setting_connection().autoconnect = value === 'yes'

const settings = profile.to_dbus(NM.ConnectionSerializationFlags.ALL)
const flags = NM.SettingsAddConnection2Flags
if (!flags.BLOCK_AUTOCONNECT) throw new Error('Unsupported NetworkManager version.')

const parameters = new GLib.Variant('(a{sa{sv}}ua{sv})', [
  settings.deepUnpack(), flags.TO_DISK | flags.BLOCK_AUTOCONNECT, {},
])

Gio.bus_get_sync(Gio.BusType.SYSTEM, null).call_sync(
  'org.freedesktop.NetworkManager',
  '/org/freedesktop/NetworkManager/Settings',
  'org.freedesktop.NetworkManager.Settings',
  'AddConnection2', parameters, null, Gio.DBusCallFlags.NONE, 30000, null
)
print(profile.get_uuid())
