import { logger } from '../../shared/logger'
import { selectConnections } from '../../shared/network-manager/selectConnections'
import { nmcli } from '../../shared/network-manager/nmcli'
import type { SelectionOptions } from '../../shared/network-manager/types'

export const deleteConnections = (names: string[], options: SelectionOptions) => {
  const targets = selectConnections(names, options)
  if (!targets.length) {
    console.log('No matching WireGuard connections.')
    return
  }

  logger.debug(`Deleting ${targets.length} WireGuard connection(s).`)
  for (const { uuid, name } of targets) {
    try {
      nmcli('connection', 'delete', 'uuid', uuid)
      console.log(`Deleted ${JSON.stringify(name)} (${uuid})`)
    } catch (error) {
      logger.error(`${JSON.stringify(name)} (${uuid}): ${error}`)
    }
  }
}
