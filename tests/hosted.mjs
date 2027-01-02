// Run against a deployed service or a local production server. Use a disposable
// lobby so we can check reconnection without joining anyone else's game.
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { io } from 'socket.io-client'

if (!process.argv[2]) throw new Error('Usage: npm run test:hosted -- https://YOUR-SERVICE.onrender.com')
const { origin } = new URL(process.argv[2])
const start = Date.now()
const response = await fetch(origin + '/health', { signal: AbortSignal.timeout(120000) })
assert.equal(response.status, 200)
assert.deepEqual(await response.json(), { ok: true })
console.log('Health check passed in ' + (Date.now() - start) + ' ms.')

const options = { autoConnect: false, reconnection: false, forceNew: true }
const host = io(origin, options)
const guest = io(origin, { ...options, transports: ['polling'] })
const event = (emitter, name) => once(emitter, name, { signal: AbortSignal.timeout(15000) })
const send = (socket, ...args) => socket.timeout(10000).emitWithAck(...args)
let code
try {
  host.connect()
  const engine = host.io.engine
  const upgraded = event(engine, 'upgrade')
  await Promise.all([event(host, 'connect'), upgraded])
  assert.equal(engine.transport.name, 'websocket')
  guest.connect()
  await event(guest, 'connect')
  const created = await send(host, 'createRoom', { hostName: 'Host', capacity: 3 })
  assert.ok(created.room, created.error)
  code = created.room.code
  const joined = await send(guest, 'joinRoom', { code, name: 'Guest' })
  assert.ok(joined.seat, joined.error)
  assert.equal(guest.io.engine.transport.name, 'polling')
  const offline = event(host, 'rosterChanged')
  guest.disconnect()
  const [room] = await offline
  assert.equal(room.players.find(p => p.id === joined.seat.playerId)?.connected, false)
  guest.connect()
  await event(guest, 'connect')
  const resumed = await send(guest, 'resumeSeat', joined.seat.token)
  assert.equal(resumed.seat?.playerId, joined.seat.playerId)
  assert.equal(resumed.room.code, code)
  console.log('Passed WebSocket upgrade, polling-only guest and seat recovery.')
} finally {
  try {
    if (code) assert.deepEqual(await send(host, 'cancelLobby', code), {})
  } finally {
    guest.disconnect()
    host.disconnect()
  }
}
