import { readdirSync, statSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { logger } from '../../shared/logger'
import { matchesPrefix } from '../../shared/prefix'
import { CONFIG_EXTENSION } from './constants'

export const findConfigs = (paths: string[], prefixes?: string[]): string[] => {
  const files = new Set<string>()

  const addFile = (file: string) => {
    if (matchesPrefix(basename(file, CONFIG_EXTENSION), prefixes)) files.add(file)
    else logger.debug(`Skipped ${JSON.stringify(file)} (prefix).`)
  }

  const scan = (directory: string) => {
    logger.debug(`Scanning ${JSON.stringify(directory)}`)
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name)
      if (entry.isDirectory()) scan(path)
      else if (entry.isFile() && entry.name.endsWith(CONFIG_EXTENSION)) addFile(path)
    }
  }

  for (const input of paths) {
    if (!input) throw new Error('An import path cannot be empty.')
    const path = resolve(input)
    const stat = statSync(path)
    if (stat.isDirectory()) scan(path)
    else if (stat.isFile() && path.endsWith(CONFIG_EXTENSION)) addFile(path)
    else throw new Error(`Expected a directory or .conf file, got ${JSON.stringify(input)}.`)
  }

  return [...files].sort()
}
