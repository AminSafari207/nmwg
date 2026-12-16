#!/usr/bin/env -S node --experimental-strip-types
import { appendFileSync } from 'node:fs'

const args = process.argv.slice(6)
appendFileSync('calls', JSON.stringify(args) + '\n')

const uuid = '11111111-1111-1111-1111-11111111111'
const names = ['de-one', 'nl:two', 'de-one', 'home', 'de-one']
const types = ['wireguard', 'wireguard', 'wifi', 'wireguard', 'wireguard']

if (args[0] === '-t') {
  if (process.env.BROKEN) console.log('unexpected data')
  else types.forEach((type, i) => {
    if (!args.includes('--active') || i === 1) console.log(`${uuid}${i}:${type}`)
  })
} else if (args.includes('connection.id')) {
  console.log(names[Number(args.at(-1)?.slice(-1))])
} else if (args[1] === 'import') {
  if (args.at(-1)?.endsWith('bad.conf')) {
    console.error('private material')
    process.exit(1)
  }
  console.log(process.env.BROKEN ? 'unknown' : `Connection 'home' (${uuid}3) successfully added.`)
} else if (args[1] === 'modify') {
  if (process.env.FAIL_MODIFY) process.exit(1)
} else if (args[1] !== 'delete') {
  process.exit(2)
}
