import { CONNECTION_ROW, WIREGUARD } from './constants'
import { nmcli } from './nmcli'
import type { Connection } from './types'

export const getConnections = (active = false): Connection[] => {
  const output = nmcli('-t', '-f', 'UUID,TYPE,AUTOCONNECT', 'connection', 'show', ...(active ? ['--active'] : []))
  const connections = new Map<string, Connection>()

  // Read names separately. A profile name may contain delimiters or newlines.
  for (const row of output.split('\n')) {
    if (!row) continue
    const match = CONNECTION_ROW.exec(row)
    if (!match?.[1]) throw new Error('Unexpected connection data from nmcli.')

    const uuid = match[1]
    if (match[2] !== WIREGUARD || connections.has(uuid)) continue

    const name = nmcli('--escape', 'no', '-g', 'connection.id', 'connection', 'show', 'uuid', uuid)
    if (!name) throw new Error(`Missing connection name for ${uuid}.`)
    connections.set(uuid, { name, uuid, autoconnect: match[3] === 'yes' })
  }

  return [...connections.values()]
}
