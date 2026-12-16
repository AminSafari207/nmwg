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
  symlinkSync('nmcli.ts', join(cwd, 'gjs'))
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
  assert.doesNotMatch(run('-h').stdout, /help \[command\]/)
  assert.equal(run('help').status, 1)
  assert.match(run('delete', '--help').stdout, /--prefix/)
  assert.equal(run('-v').stdout.trim(), JSON.parse(readFileSync('package.json', 'utf8')).version)
})

test('list filters by type and keeps verbose output on stderr', t => {
  const { run } = setup(t)
  const rows = run('list').stdout.trim().split('\n')
  assert.equal(rows.length, 5)
  assert.match(rows[1]!, /111111111110 +no +de-one/)
  assert.match(rows[4]!, /111111111114 +no +de-one/)
  const result = run('list', '-a', '--verbose')
  assert.match(result.stdout, /111111111111 +yes +nl:two/)
  assert.match(result.stderr, /--active/)
})

test('recursive import deduplicates paths and supports repeated prefixes', t => {
  const { run, calls, cwd } = setup(t)
  const result = run('import', 'configs', 'configs/de-a.conf', 'home.conf', '-p', 'de-', '-p', 'nl-')
  assert.equal(result.status, 0, result.stderr)
  assert.deepEqual(calls('import').map(args => args[2]), [
    join(cwd, 'configs/de-a.conf'), join(cwd, 'configs/sub/nl-b.conf'),
  ])
  assert.deepEqual(calls('import').map(args => args.at(-1)), ['no', 'no'])
  assert.equal(calls('modify').length, 0)
})

test('one failed import does not expose secrets or stop the next file', t => {
  const { run, calls } = setup(t)
  const result = run('--verbose', 'import', 'bad.conf', 'home.conf', '--autoconnect')
  assert.equal(result.status, 1)
  assert.doesNotMatch(result.stderr, /private material/)
  assert.equal(calls('import')[1]?.at(-1), 'yes')
})

test('invalid path aborts discovery before import', t => {
  const { run, calls } = setup(t)
  assert.equal(run('import', 'home.conf', 'missing').status, 1)
  assert.equal(calls('import').length, 0)
})

test('unknown import response never triggers a guessed modification', t => {
  const { run, calls } = setup(t, { BROKEN: '1' })
  assert.match(run('import', 'home.conf').stderr, /Import unconfirmed/)
  assert.equal(calls('modify').length, 0)
})

test('autoconnect failure reports the affected UUID', t => {
  const { run } = setup(t, { FAIL_MODIFY: '1' })
  const result = run('autoconnect', 'enable', 'home')
  assert.equal(result.status, 1)
  assert.match(result.stderr, /111111111113/)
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

test('delete by full UUID selects only one duplicate', t => {
  const { run, calls } = setup(t)
  const uuid = '11111111-1111-1111-1111-111111111114'
  assert.equal(run('delete', '--id', uuid).status, 0)
  assert.equal(run('delete', uuid).status, 0)
  assert.deepEqual(calls('delete').map(args => args[3]), [uuid, uuid])
})

test('reject mixed selectors, malformed IDs and non-WireGuard UUIDs', t => {
  const { run, calls } = setup(t)
  const wifi = '11111111-1111-1111-1111-111111111112'
  for (const args of [['--id', wifi], ['--id', 'bad'], ['--id', wifi, '--all']]) {
    assert.equal(run('delete', ...args).status, 1)
  }
  assert.equal(calls('delete').length, 0)
})

test('autoconnect changes only selected profiles and skips unchanged values', t => {
  const { run, calls } = setup(t)
  const uuid = '11111111-1111-1111-1111-111111111111'
  assert.equal(run('autoconnect', 'disable', '--id', uuid).status, 0)
  assert.equal(run('autoconnect', 'enable', '-p', 'nl', 'de').status, 0)
  assert.equal(run('autoconnect', 'invalid', '--all').status, 1)
  assert.equal(run('autoconnect', 'disable').status, 1)
  assert.deepEqual(calls('modify').map(args => [args[3]?.at(-1), ...args.slice(4)]), [
    ['1', 'connection.autoconnect', 'no'],
    ['0', 'connection.autoconnect', 'yes'],
    ['4', 'connection.autoconnect', 'yes'],
  ])
})
