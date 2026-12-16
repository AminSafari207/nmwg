import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'

const setup = (t: TestContext, env: Record<string, string> = {}) => {
  const cwd = mkdtempSync(join(tmpdir(), 'nmwg-'))
  t.after(() => rmSync(cwd, { force: true, recursive: true }))

  // Only the fixture and Node can be resolved by the child process.
  symlinkSync(process.execPath, join(cwd, 'node'))
  copyFileSync('tests/nmcli.ts', join(cwd, 'nmcli.ts'))
  chmodSync(join(cwd, 'nmcli.ts'), 0o755)
  symlinkSync('nmcli.ts', join(cwd, 'nmcli'))
  copyFileSync('dist/nmwg.js', join(cwd, 'nmwg'))
  mkdirSync(join(cwd, 'configs/sub'), { recursive: true })
  for (const file of ['configs/de-a.conf', 'configs/sub/nl-b.conf', 'configs/de-ignore.txt', 'home.conf', 'bad.conf']) {
    writeFileSync(join(cwd, file), '')
  }
  symlinkSync('..', join(cwd, 'configs/sub/loop'))

  const run = (...args: string[]) => spawnSync('./nmwg', args, {
    cwd, encoding: 'utf8', env: { ...env, PATH: cwd },
  })
  const calls = (action: string): string[][] => {
    const file = join(cwd, 'calls')
    if (!existsSync(file)) return []
    return readFileSync(file, 'utf8').trim().split('\n')
      .map(line => JSON.parse(line) as string[])
      .filter(args => args[1] === action)
  }

  return { run, calls, cwd }
}

test('standalone help and version', t => {
  const { run } = setup(t)
  assert.match(run('-h').stdout, /import/)
  assert.match(run('delete', '--help').stdout, /--prefix/)
  assert.equal(run('-v').stdout.trim(), JSON.parse(readFileSync('package.json', 'utf8')).version)
})

test('list filters by type and keeps verbose output on stderr', t => {
  const { run } = setup(t)
  assert.equal(run('list').stdout, 'de-one\nnl:two\nhome\nde-one\n')
  const result = run('list', '-a', '--verbose')
  assert.equal(result.stdout, 'nl:two\n')
  assert.match(result.stderr, /--active/)
})

test('recursive import deduplicates paths and supports repeated prefixes', t => {
  const { run, calls, cwd } = setup(t)
  const result = run('import', 'configs', 'configs/de-a.conf', 'home.conf', '-p', 'de-', '-p', 'nl-')
  assert.equal(result.status, 0, result.stderr)
  assert.deepEqual(calls('import').map(args => args.at(-1)), [
    join(cwd, 'configs/de-a.conf'), join(cwd, 'configs/sub/nl-b.conf'),
  ])
  assert.deepEqual(calls('modify').map(args => args.slice(-2)), [
    ['connection.autoconnect', 'no'], ['connection.autoconnect', 'no'],
  ])
})

test('one failed import does not expose secrets or stop the next file', t => {
  const { run, calls } = setup(t)
  const result = run('--verbose', 'import', 'bad.conf', 'home.conf', '--autoconnect')
  assert.equal(result.status, 1)
  assert.doesNotMatch(result.stderr, /private material/)
  assert.equal(calls('modify')[0]?.at(-1), 'yes')
})

test('invalid path aborts discovery before import', t => {
  const { run, calls } = setup(t)
  assert.equal(run('import', 'home.conf', 'missing').status, 1)
  assert.equal(calls('import').length, 0)
})

test('unknown import response never triggers a guessed modification', t => {
  const { run, calls } = setup(t, { BROKEN: '1' })
  assert.match(run('import', 'home.conf').stderr, /could not read the UUID/)
  assert.equal(calls('modify').length, 0)
})

test('partial import failure reports the saved UUID', t => {
  const { run } = setup(t, { FAIL_MODIFY: '1' })
  const result = run('import', 'home.conf')
  assert.equal(result.status, 1)
  assert.match(result.stderr, /111111111113, but autoconnect is unconfirmed/)
})

for (const [args, expected] of [
  [['de-one'], '04'],
  [['-p', 'nl', 'de'], '014'],
  [['home', 'de-one', '-p', 'de'], '04'],
  [['home', '-a'], '0134'],
  [['--all', '--prefix', 'nl'], '1'],
] as const) {
  test(`delete ${args.join(' ')} targets only matching WireGuard UUIDs`, t => {
    const { run, calls } = setup(t)
    const result = run('delete', ...args)
    assert.equal(result.status, 0, result.stderr)
    assert.equal(calls('delete').map(args => {
      assert.equal(args[2], 'uuid')
      return args[3]?.slice(-1)
    }).join(''), expected)
  })
}

test('reject unsafe or invalid delete requests', t => {
  const { run, calls } = setup(t, { BROKEN: '1' })
  for (const args of [[], ['-p', ''], ['--all'], ['--unknown']]) {
    assert.equal(run('delete', ...args).status, 1)
  }
  assert.equal(calls('delete').length, 0)
})
