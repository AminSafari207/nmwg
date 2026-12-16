import { chmod, readFile } from 'node:fs/promises'
import { build } from 'esbuild'

const outfile = 'dist/nmwg.js'
const license = await readFile('node_modules/commander/LICENSE', 'utf8')

await build({
  entryPoints: ['src/index.ts'],
  bundle: true,
  platform: 'node',
  target: 'node22',
  footer: { js: `/*! Commander.js\n${license}*/` },
  outfile,
})

await chmod(outfile, 0o755)
