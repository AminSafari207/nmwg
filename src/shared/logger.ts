export const logger = {
  verbose: false,
  debug(message: string) {
    if (this.verbose) console.error(`[nmwg] ${message}`)
  },
  error(error: unknown) {
    console.error(`nmwg: ${error instanceof Error ? error.message : String(error)}`)
    process.exitCode = 1
  },
}
