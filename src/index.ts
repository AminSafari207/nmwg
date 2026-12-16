#!/usr/bin/env node
import { Command } from 'commander'
import { version } from '../package.json'
import { deleteConnections } from './features/delete/deleteConnections'
import { importConfigs } from './features/import/importConfigs'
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

program.command('import')
  .description('Import .conf files and search directories recursively.')
  .argument('<paths...>', 'files or directories to import')
  .option('-p, --prefix <prefixes...>', 'match any filename prefix across all inputs')
  .option('--autoconnect', 'enable autoconnect for this batch (default off)')
  .addHelpText('after', '\nExample\n  nmwg import ./configs ./home.conf -p de- nl- --autoconnect')
  .action(importConfigs)

program.command('delete')
  .description('Delete saved WireGuard profiles, including active matches.')
  .argument('[names...]', 'exact connection names')
  .option('-a, --all', 'ignore names and select every WireGuard profile')
  .option('-p, --prefix <prefixes...>', 'restrict selection to matching prefixes, even with --all')
  .addHelpText('after', '\nExamples\n  nmwg delete home office\n  nmwg delete -p de- nl-')
  .action(deleteConnections)

program.command('list')
  .description('Print one WireGuard connection name per line.')
  .option('-a, --active', 'show only active connections')
  .action(listConnections)

try {
  program.parse()
} catch (error) {
  logger.error(error)
}
