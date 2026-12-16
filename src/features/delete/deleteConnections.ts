import { logger } from '../../shared/logger'
import { getConnections } from '../../shared/network-manager/getConnections'
import { nmcli } from '../../shared/network-manager/nmcli'
import { matchesPrefix, validatePrefixes } from '../../shared/prefix'
import type { DeleteOptions } from './types'

export const deleteConnections = (names: string[], { all, prefix }: DeleteOptions) => {
  validatePrefixes(prefix)
  if (!all && !names.length && !prefix?.length) {
    throw new Error('Specify connection names, --prefix or --all.')
  }

  const connections = getConnections()
  const requested = new Set(all ? [] : names)
  const targets = connections.filter(({ name }) =>
    (!requested.size || requested.has(name)) && matchesPrefix(name, prefix)
  )

  for (const name of requested) {
    if (!connections.some(connection => connection.name === name)) {
      logger.error(`WireGuard connection ${JSON.stringify(name)} not found.`)
    }
  }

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
