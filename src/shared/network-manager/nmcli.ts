import { spawnSync } from 'node:child_process'
import { logger } from '../logger'
import { TIMEOUT_SECONDS } from './constants'

export const nmcli = (...args: string[]): string => {
  logger.debug(`nmcli ${args.map(arg => JSON.stringify(arg)).join(' ')}`)

  const result = spawnSync('nmcli', ['--colors', 'no', '--wait', String(TIMEOUT_SECONDS), ...args], {
    encoding: 'utf8',
    env: { ...process.env, LC_ALL: 'C' },
    timeout: (TIMEOUT_SECONDS + 5) * 1000,
    stdio: ['ignore', 'pipe', 'pipe'],
  })

  if (result.error) {
    if ('code' in result.error && result.error.code === 'ENOENT') throw new Error('Install NetworkManager and put nmcli on PATH.')
    throw result.error
  }

  if (result.status !== 0) {
    // Import diagnostics can include values from the configuration file.
    const reason = args.includes('import')
      ? 'Check the file, interface name and NetworkManager permissions.'
      : result.stderr.trim()
    throw new Error(`nmcli failed (${result.status ?? result.signal}). ${reason}`)
  }

  return result.stdout.replace(/\n$/, '')
}
