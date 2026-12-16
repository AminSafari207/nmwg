import { chmod, readFile } from 'node:fs/promises'
import { build } from 'esbuild'

const outfile = 'dist/nmwg.js'
const license = await readFile('node_modules/commander/LICENSE', 'utf8')

const helper = await build({
  entryPoints: ['src/features/import/libnm.ts'],
  bundle: true,
  format: 'iife',
  minify: true,
  write: false,
})

await build({
  entryPoints: ['src/index.ts'],
  bundle: true,
  platform: 'node',
  minify: true,
  legalComments: 'none',
  define: { LIBNM_IMPORT: JSON.stringify(helper.outputFiles[0]!.text) },
  target: 'node22',
  footer: { js: `/*! Commander.js\n${license}*/` },
  outfile,
})

await chmod(outfile, 0o755)
