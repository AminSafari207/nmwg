import { getConnections } from '../../shared/network-manager/getConnections'
import { logger } from '../../shared/logger'
import type { ListOptions } from './types'

export const listConnections = ({ active }: ListOptions) => {
  const connections = getConnections(active)
  logger.debug(`Found ${connections.length} WireGuard connection(s).`)

  if (connections.length) console.log('UUID                                  AUTO  NAME')
  for (const { name, uuid, autoconnect } of connections) {
    const label = /[\x00-\x1f\x7f]/.test(name) ? JSON.stringify(name) : name
    console.log(`${uuid}  ${autoconnect ? 'yes' : 'no '}   ${label}`)
  }
}
