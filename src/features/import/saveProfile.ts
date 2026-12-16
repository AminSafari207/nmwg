import { spawnSync } from 'node:child_process'
import { logger } from '../../shared/logger'
import { FULL_UUID, TIMEOUT_SECONDS } from '../../shared/network-manager/constants'

declare const LIBNM_IMPORT: string

export const saveProfile = (file: string, autoconnect: boolean) => {
  const value = autoconnect ? 'yes' : 'no'
  logger.debug(`Saving ${JSON.stringify(file)} with activation blocked and autoconnect ${value}.`)
  const result = spawnSync('gjs', ['-c', LIBNM_IMPORT, file, value], {
    encoding: 'utf8',
    timeout: (TIMEOUT_SECONDS + 5) * 1000,
    stdio: ['ignore', 'pipe', 'pipe'],
  })

  if (result.error && 'code' in result.error && result.error.code === 'ENOENT') {
    throw new Error('Install GJS and the NetworkManager introspection bindings.')
  }
  // libnm diagnostics may contain sensitive configuration values.
  if (result.status !== 0 || !FULL_UUID.test(result.stdout?.trim())) {
    throw new Error('Import unconfirmed. Check the config, NetworkManager permissions and nmwg list before retrying.')
  }
  console.log(`Imported ${JSON.stringify(file)} (${result.stdout.trim()}, autoconnect ${value})`)
}
