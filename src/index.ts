#!/usr/bin/env node
import { Command } from 'commander'
import { version } from '../package.json'
import { listConnections } from './features/list/listConnections'
import { logger } from './shared/logger'

const program = new Command()
  .name('nmwg')
  .description('Manage WireGuard connections using NetworkManager.')
  .version(version, '-v, --version')
  .option('--verbose', 'show progress and nmcli arguments on stderr')
  .showHelpAfterError()
  .hook('preAction', () => {
    logger.verbose = Boolean(program.opts().verbose)
  })

program.command('list')
  .description('Print one WireGuard connection name per line.')
  .option('-a, --active', 'show only active connections')
  .action(listConnections)

try {
  program.parse()
} catch (error) {
  logger.error(error)
}
