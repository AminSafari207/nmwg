import { logger } from '../../shared/logger'
import { validatePrefixes } from '../../shared/prefix'
import { findConfigs } from './findConfigs'
import { saveProfile } from './saveProfile'
import type { ImportOptions } from './types'


export const importConfigs = (paths: string[], { prefix, autoconnect = false }: ImportOptions) => {
  validatePrefixes(prefix)
  const files = findConfigs(paths, prefix)
  if (!files.length) throw new Error('No matching .conf files found.')

  logger.debug(`Importing ${files.length} file(s).`)
  for (const file of files) {
    try {
      saveProfile(file, autoconnect)
    } catch (error) {
      logger.error(`${JSON.stringify(file)}: ${error}`)
    }
  }
}
