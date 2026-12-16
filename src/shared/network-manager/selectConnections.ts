import { logger } from '../logger'
import { matchesPrefix, validatePrefixes } from '../prefix'
import { FULL_UUID } from './constants'
import { getConnections } from './getConnections'
import type { Connection, SelectionOptions } from './types'

export const selectConnections = (names: string[], { all, prefix, id }: SelectionOptions): Connection[] => {
  validatePrefixes(prefix)
  if (id && (names.length || all || prefix)) throw new Error('Use --id separately from names, --all and --prefix.')
  if (id?.some(value => !FULL_UUID.test(value))) throw new Error('Expected a full UUID from nmwg list.')
  if (!all && !names.length && !prefix?.length && !id?.length) {
    throw new Error('Specify names, --id, --prefix or --all.')
  }

  const connections = getConnections()
  const requested = new Set(all ? [] : id ?? names)
  const selected = new Set<string>()

  for (const value of requested) {
    const matches = connections.filter(({ name, uuid }) =>
      FULL_UUID.test(value) ? uuid === value.toLowerCase() : name === value
    )
    if (!matches.length) logger.error(`WireGuard connection ${JSON.stringify(value)} not found.`)
    for (const { uuid } of matches) selected.add(uuid)
  }

  return connections.filter(({ uuid, name }) =>
    (!requested.size || selected.has(uuid)) && matchesPrefix(name, prefix)
  )
}
