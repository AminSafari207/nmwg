import { logger } from '../../shared/logger'
import { nmcli } from '../../shared/network-manager/nmcli'
import { selectConnections } from '../../shared/network-manager/selectConnections'
import type { SelectionOptions } from '../../shared/network-manager/types'

export const setAutoconnect = (state: string, names: string[], options: SelectionOptions) => {
  if (state !== 'enable' && state !== 'disable') throw new Error('Expected enable or disable.')
  const enabled = state === 'enable'
  const targets = selectConnections(names, options)
  if (!targets.length) console.log('No matching WireGuard connections.')

  for (const { name, uuid, autoconnect } of targets) {
    try {
      if (enabled !== autoconnect) {
        nmcli('connection', 'modify', 'uuid', uuid, 'connection.autoconnect', enabled ? 'yes' : 'no')
      }
      console.log(`Autoconnect ${state}d for ${JSON.stringify(name)} (${uuid})`)
    } catch (error) {
      logger.error(`${JSON.stringify(name)} (${uuid}): ${error}`)
    }
  }
}
