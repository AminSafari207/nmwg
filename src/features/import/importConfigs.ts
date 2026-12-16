import { logger } from '../../shared/logger'
import { IMPORT_RESULT, WIREGUARD } from '../../shared/network-manager/constants'
import { nmcli } from '../../shared/network-manager/nmcli'
import { validatePrefixes } from '../../shared/prefix'
import { findConfigs } from './findConfigs'
import type { ImportOptions } from './types'

const importConfig = (file: string, autoconnect: boolean) => {
  const output = nmcli('connection', 'import', 'type', WIREGUARD, 'file', file)
  const uuid = IMPORT_RESULT.exec(output)?.[1]
  if (!uuid) throw new Error('Imported but could not read the UUID. Check autoconnect manually.')

  const value = autoconnect ? 'yes' : 'no'
  try {
    nmcli('connection', 'modify', 'uuid', uuid, 'connection.autoconnect', value)
  } catch (error) {
    throw new Error(`Imported ${uuid}, but autoconnect is unconfirmed. ${error}`)
  }

  console.log(`Imported ${JSON.stringify(file)} (${uuid}, autoconnect ${value})`)
}

export const importConfigs = (paths: string[], { prefix, autoconnect = false }: ImportOptions) => {
  validatePrefixes(prefix)
  const files = findConfigs(paths, prefix)
  if (!files.length) throw new Error('No matching .conf files found.')

  logger.debug(`Importing ${files.length} file(s).`)
  for (const file of files) {
    try {
      importConfig(file, autoconnect)
    } catch (error) {
      logger.error(`${JSON.stringify(file)}: ${error}`)
    }
  }
}
