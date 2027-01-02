import type { PhoneView } from '../src/phone'
import { tableSizes } from '../src/tableSize'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { io, type Socket } from 'socket.io-client'
import * as games from './game'
import { expect, it, onTestFinished, vi } from 'vitest'
import { attachRoomServer } from './socket'
import type { LobbyEvents, RoomEvents, RoomView, SeatChange } from '../src/room'

async function openTableServer(count = 3) {
  const server = createServer()
  const rooms = attachRoomServer(server)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('Expected a local port')
  const connect = (): Socket<LobbyEvents, RoomEvents> =>
    io('http://127.0.0.1:' + address.port, { forceNew: true })
  const clients = Array.from({ length: count }, connect)
  onTestFinished(async () => {
    clients.forEach(client => client.disconnect())
    await rooms.close()
  })
  return clients
}

it('creates distinct rooms over Socket.IO and handles a repeated request once', async () => {
  const [a, b] = await openTableServer()
  const request = { hostName: 'Andy', capacity: 3 } as const
  const first = await a.timeout(2000).emitWithAck('createRoom', request)
  const second = await b.timeout(2000).emitWithAck('createRoom', request)
  expect(first).toMatchObject({
    room: { ...request, code: expect.stringMatching(/^[A-Z]{4}$/), occupied: 1 },
  })
  expect(second).toHaveProperty('room.code')
  expect(second).not.toEqual(first)
  expect(await a.timeout(2000).emitWithAck('createRoom', request)).toEqual(first)
})

it('allows only the host to free a seat and shrink a full table', async () => {
  const [host, a, b, c, extra] = await openTableServer(5)
  const result = await host.timeout(2000).emitWithAck('createRoom', { hostName: 'Andy', capacity: 4 })
  if ('error' in result) throw new Error(result.error)
  const { code } = result.room
  const join = (client: typeof a, name: string) =>
    client.timeout(2000).emitWithAck('joinRoom', { code, name })
  await join(a, 'Lin')
  await join(b, 'Mei')
  const full = await join(c, 'Sam')
  if ('error' in full) throw new Error(full.error)
  expect(full.room.occupied).toBe(4)
  expect(await join(extra, 'Alex')).toEqual({ error: 'This room is full.' })

  const resize = { type: 'resize', capacity: 3 } as const
  const remove = { type: 'remove', playerId: full.room.players[3].id } as const
  const manage = (client: typeof a, change: SeatChange) =>
    client.timeout(2000).emitWithAck('manageSeats', change)
  expect(await manage(host, resize)).toHaveProperty('error')
  expect(await manage(a, { type: 'resize', capacity: 6 })).toHaveProperty('error')
  expect(await manage(a, remove)).toHaveProperty('error')
  expect(await manage(host, { ...remove, playerId: full.room.players[0].id })).toHaveProperty('error')

  const removed = new Promise<void>(resolve => c.once('removed', resolve))
  const updates: RoomView[] = []
  c.on('rosterChanged', room => updates.push(room))
  expect(await manage(host, remove)).toMatchObject({ room: { occupied: 3, capacity: 4 } })
  await removed
  expect(await manage(host, resize)).toMatchObject({ room: { occupied: 3, capacity: 3 } })
  expect(await join(c, 'Sam')).toHaveProperty('error')
  expect(updates).toEqual([])
  await manage(host, { type: 'resize', capacity: 4 })
  expect(await join(c, 'Sam')).toMatchObject({ room: { occupied: 4 } })
  expect(await manage(host, remove)).toHaveProperty('error')
  expect(await join(extra, 'Alex')).toHaveProperty('error')
})

type Client = Socket<LobbyEvents, RoomEvents>
const nextRoster = (client: Client) =>
  new Promise<RoomView>(resolve => client.once('rosterChanged', resolve))

async function fillTable() {
  const [host, guest, third, other, fresh] = await openTableServer(5)
  const a = await host.timeout(2000).emitWithAck('createRoom', { hostName: 'Andy', capacity: 3 })
  if ('error' in a) throw new Error(a.error)
  const code = a.room.code
  const b = await guest.timeout(2000).emitWithAck('joinRoom', { code, name: 'Lin' })
  const c = await third.timeout(2000).emitWithAck('joinRoom', { code, name: 'Mei' })
  if ('error' in b || 'error' in c) throw new Error('Join failed')
  // Acknowledge a round trip on the host after both roster updates.
  const snapshot = await host.timeout(2000).emitWithAck('createRoom', { hostName: 'Andy', capacity: 3 })
  if ('error' in snapshot) throw new Error(snapshot.error)
  return { host, guest, third, other, fresh, code, a, b, c, snapshot }
}

it('reserves the same seat in a full table, even against a matching name', async () => {
  const { host, guest, fresh, code, b, snapshot } = await fillTable()
  const offline = nextRoster(host)
  guest.disconnect()
  const room = await offline
  expect(room.occupied).toBe(3)
  expect(room.players[1]).toEqual({ ...snapshot.room.players[1], connected: false })
  for (const name of ['Lin', 'New player']) {
    expect(await fresh.timeout(2000).emitWithAck('joinRoom', { code, name })).toHaveProperty('error')
  }
  for (const token of [code, b.seat.playerId, 'invalid']) {
    expect(await fresh.timeout(2000).emitWithAck('resumeSeat', token)).toHaveProperty('error')
  }
  const online = nextRoster(host)
  const resumed = await fresh.timeout(2000).emitWithAck('resumeSeat', b.seat.token)
  expect(resumed).toEqual({ room: snapshot.room, seat: b.seat })
  expect(await online).toEqual(snapshot.room)
  expect(await fresh.timeout(2000).emitWithAck('manageSeats', { type: 'resize', capacity: 5 }))
    .toHaveProperty('error')
})

it('restores the host in place after the last phone disconnects', async () => {
  const { host, guest, third, fresh, a, b, other, code } = await fillTable()
  const update = nextRoster(guest)
  host.disconnect()
  expect((await update).players[0].connected).toBe(false)
  const thirdUpdate = nextRoster(third)
  guest.disconnect()
  await thirdUpdate
  third.disconnect()
  const result = await fresh.timeout(2000).emitWithAck('joinRoom', {
    code, name: ' andy ', token: a.seat.token,
  })
  expect(result).toMatchObject({ seat: a.seat, room: { code, occupied: 3 } })
  expect(await fresh.timeout(2000).emitWithAck('manageSeats', { type: 'resize', capacity: 5 }))
    .toMatchObject({ room: { capacity: 5 } })
  expect(await other.timeout(2000).emitWithAck('resumeSeat', b.seat.token))
    .toMatchObject({ seat: b.seat, room: { capacity: 5, occupied: 3 } })
})

it('revokes an offline guest and keeps a replacement with the same name separate', async () => {
  const { host, guest, fresh, other, b, code } = await fillTable()
  const offline = nextRoster(host)
  guest.disconnect()
  await offline
  expect(await host.timeout(2000).emitWithAck('manageSeats', {
    type: 'remove', playerId: b.seat.playerId,
  })).toMatchObject({ room: { occupied: 2 } })
  const replacement = await other.timeout(2000).emitWithAck('joinRoom', { code, name: 'Lin' })
  if ('error' in replacement) throw new Error(replacement.error)
  expect(replacement.seat.playerId).not.toBe(b.seat.playerId)
  expect(await fresh.timeout(2000).emitWithAck('resumeSeat', b.seat.token)).toHaveProperty('error')
})

it('retires the old connection before binding a new one, even during a rapid refresh', async () => {
  const { host, guest, fresh, a, snapshot } = await fillTable()
  const replaced = new Promise<void>(resolve => host.once('replaced', resolve))
  const result = await fresh.timeout(2000).emitWithAck('resumeSeat', a.seat.token)
  await replaced
  expect(result).toEqual(snapshot)
  const resize = { type: 'resize', capacity: 4 } as const
  expect(await host.timeout(2000).emitWithAck('manageSeats', resize)).toHaveProperty('error')
  host.disconnect()
  const update = nextRoster(guest)
  await fresh.timeout(2000).emitWithAck('manageSeats', resize)
  expect(await update).toMatchObject({ players: snapshot.room.players, capacity: 4 })
})

it('keeps tokens private and roster changes inside their table', async () => {
  const { a, b, c, snapshot, guest, host, other } = await fillTable()
  const unrelated: RoomView[] = []
  other.on('rosterChanged', room => unrelated.push(room))
  const request = { hostName: 'Sam', capacity: 3 } as const
  await other.timeout(2000).emitWithAck('createRoom', request)
  const update = nextRoster(host)
  guest.disconnect()
  const offline = await update
  const tokens = [a.seat.token, b.seat.token, c.seat.token]
  expect(new Set(tokens).size).toBe(3)
  for (const token of tokens) {
    expect(JSON.stringify([offline, snapshot.room])).not.toContain(token)
  }
  expect(JSON.stringify(b)).not.toContain(a.seat.token)
  expect(JSON.stringify(c)).not.toContain(b.seat.token)
  await other.timeout(2000).emitWithAck('createRoom', request)
  expect(unrelated).toEqual([])
})

const start = (client: Client) => client.timeout(2000).emitWithAck('startGame')

it('rejects an unseated caller, a short table, a guest and an offline table', async () => {
  const { host, guest, fresh, other, b } = await fillTable()
  expect(await start(fresh)).toHaveProperty('error')
  await other.timeout(2000).emitWithAck('createRoom', { hostName: 'Andy', capacity: 3 })
  expect(await start(other)).toHaveProperty('error')
  expect(await start(guest)).toHaveProperty('error')
  const offline = nextRoster(host)
  guest.disconnect()
  expect((await offline).gameId).toBeUndefined()
  expect(await start(host)).toHaveProperty('error')
  const rejoined = await fresh.timeout(2000).emitWithAck('resumeSeat', b.seat.token)
  if ('error' in rejoined) throw new Error(rejoined.error)
  expect(rejoined.room.gameId).toBeUndefined()
  expect(await start(host)).toHaveProperty('room.gameId', expect.any(String))
})

it('double Start publishes a single game and locks the roster without revoking seats', async () => {
  const { host, guest, third, other, fresh, code, a, b, snapshot } = await fillTable()
  const updates: RoomView[] = []
  third.on('rosterChanged', room => updates.push(room))
  const announced = nextRoster(third)
  const [first, retry] = await Promise.all([start(host), start(host)])
  if ('error' in first) throw new Error(first.error)
  const { room } = first
  expect(room).toEqual({ ...snapshot.room, gameId: expect.any(String) })
  expect(retry).toEqual(first)
  expect(await announced).toEqual(room)
  expect(await host.timeout(2000).emitWithAck('manageSeats', { type: 'resize', capacity: 4 }))
    .toHaveProperty('error')
  expect(await host.timeout(2000).emitWithAck('manageSeats', { type: 'remove', playerId: b.seat.playerId }))
    .toHaveProperty('error')
  expect(await other.timeout(2000).emitWithAck('joinRoom', { code, name: 'New' }))
    .toEqual({ error: 'This game has already started.' })
  // A reply on the observer's socket follows all earlier start broadcasts.
  expect(await start(third)).toHaveProperty('error')
  expect(updates).toEqual([room])

  const offline = nextRoster(host)
  guest.disconnect()
  const disconnected = await offline
  expect(disconnected.players[1].connected).toBe(false)
  expect(await start(host)).toEqual({ room: disconnected })
  expect(await other.timeout(2000).emitWithAck('joinRoom', { code, name: 'Lin', token: b.seat.token }))
    .toEqual({ room, seat: b.seat })
  expect(await fresh.timeout(2000).emitWithAck('resumeSeat', a.seat.token)).toEqual({ room, seat: a.seat })
  expect(await start(host)).toHaveProperty('error')
  expect(await start(fresh)).toEqual(first)
})

it.each(tableSizes)('sends only the bound hand on each of %i connections, including the host', async capacity => {
  const [outsider, ...clients] = await openTableServer(capacity + 1)
  const [host] = clients
  const created = await host.timeout(2000).emitWithAck('createRoom', { hostName: 'A', capacity })
  if ('error' in created) throw new Error(created.error)
  const { code } = created.room
  const receipts = [created.seat]
  for (const [i, guest] of clients.slice(1).entries()) {
    const result = await guest.timeout(2000).emitWithAck('joinRoom', { code, name: 'Guest ' + i })
    if ('error' in result) throw new Error(result.error)
    receipts.push(result.seat)
  }
  const messages = clients.map(() => [] as unknown[])
  const views: PhoneView[][] = clients.map(() => [])
  const unrelated: PhoneView[] = []
  outsider.on('phoneView', data => unrelated.push(data))
  clients.forEach((client, i) => {
    client.onAny((event, ...args) => messages[i].push([event, ...args]))
    client.on('phoneView', data => views[i].push(data))
  })
  const result = await start(host)
  if ('error' in result) throw new Error(result.error)
  // Acknowledgements follow the push events on each connection.
  const replies = await Promise.all(clients.map((c, i) =>
    c.timeout(2000).emitWithAck('resumeSeat', receipts[i].token)))
  expect(await start(outsider)).toHaveProperty('error')
  expect(unrelated).toEqual([])
  const players = receipts.map(s => s.playerId)
  const cards = new Set<string>()
  for (const [i, pair] of views.entries()) {
    const [first, resumed] = pair
    expect(pair).toHaveLength(2)
    expect(first).toEqual(resumed)
    expect(first.playerId).toBe(players[i])
    expect(first.gameId).toBe(result.room.gameId)
    expect(first.round).toBe(1)
    expect(first.phase).toBe('Discard')
    expect(first.hand).toHaveLength(6)
    first.hand.forEach(card => cards.add(card.id))
    expect(first.balances).toEqual(players.map(id => ({ id, silver: 50 })))
    expect(first.officials).toEqual(views[0][0].officials)
    expect(first.officials.map(o => o.role)).toEqual(capacity === 6 ? ['Magistrate', 'Sub-Magistrate'] : ['Magistrate'])
    expect(replies[i]).toEqual({ room: result.room, seat: receipts[i] })
    const official = first.officials.some(o => o.id === first.playerId)
    if (official) {
      expect(first.inspectorId).toBeUndefined()
      expect(first.merchantIds).toHaveLength(capacity === 6 ? 2 : capacity - 1)
    } else {
      expect(first.merchantIds).toEqual([])
      const inspectors = views.filter(([v]) => v.merchantIds.includes(first.playerId))
      expect(inspectors).toHaveLength(1)
      expect(first.inspectorId).toBe(inspectors[0][0].playerId)
    }
  }
  expect(cards.size).toBe(6 * capacity)
  for (const [i, [own]] of views.entries()) {
    const wire = JSON.stringify([messages[i], replies[i], result])
    for (const id of cards) {
      expect(wire.includes(id)).toBe(own.hand.some(c => c.id === id))
    }
    for (const privateKey of ['drawPile', 'discardPile', 'opening', 'schedule', 'selectedHand']) {
      expect(wire).not.toContain('"' + privateKey + '"')
    }
  }
})

it('restores the same hand to the replacement socket and retires the old one', async () => {
  const { host, guest, fresh, other, b } = await fillTable()
  const received: PhoneView[] = []
  guest.on('phoneView', data => received.push(data))
  const first = new Promise<PhoneView>(resolve => guest.once('phoneView', resolve))
  await start(host)
  const hand = await first
  const restored = new Promise<PhoneView>(resolve => fresh.once('phoneView', resolve))
  await fresh.timeout(2000).emitWithAck('resumeSeat', b.seat.token)
  expect(await restored).toEqual(hand)
  const replaced = new Promise<PhoneView>(resolve => other.once('phoneView', resolve))
  await other.timeout(2000).emitWithAck('resumeSeat', b.seat.token)
  expect(await replaced).toEqual(hand)
  expect(await start(guest)).toHaveProperty('error')
  expect(received).toEqual([hand])
})

it('keeps both redraws private and answers a repeated final confirmation with the same hand', async () => {
  const { host, guest, third } = await fillTable()
  const clients = [host, guest, third]
  const views: PhoneView[][] = clients.map(() => [])
  const opened = clients.map((client, i) => {
    client.on('phoneView', view => views[i].push(view))
    return new Promise<PhoneView>(resolve => client.once('phoneView', resolve))
  })
  await start(host)
  const initial = await Promise.all(opened)
  const [first, last] = [0, 1, 2].filter(i => !initial[i].merchantIds.length)
  const send = (i: number) => clients[i].timeout(2000).emitWithAck('confirmDiscard', {
    gameId: initial[i].gameId, round: 1, cardIds: [initial[i].hand[0].id],
  })
  const resolved = clients.map(client => new Promise<PhoneView>(resolve => {
    client.on('phoneView', view => { if (!view.waiting) resolve(view) })
  }))
  expect(await send(first)).toEqual({})
  expect(await Promise.all([send(last), send(last)])).toEqual([{}, {}])
  const final = await Promise.all(resolved)
  expect(views[last].at(-1)).toEqual(final[last])
  const official = clients[initial.findIndex(v => v.merchantIds.length)]
  const round = { gameId: initial[first].gameId, round: 1 }
  expect(final.every(v => v.redrawing)).toBe(true)
  clients[first].emit('redrawLanded', round)
  expect(await clients[first].timeout(2000).emitWithAck('advanceDeclarations', {
    ...round, type: 'declare', cardIds: [final[first].hand[0].id], good: 'tea',
  })).toHaveProperty('error')
  const unlocked = new Promise<PhoneView>(resolve => official.once('phoneView', resolve))
  clients[last].emit('redrawLanded', round)
  expect(await unlocked).toMatchObject({ phase: 'Declaration', redrawing: false })
  for (const i of [first, last]) {
    expect(final[i].hand.slice(1)).toEqual(initial[i].hand.slice(1))
    const replacement = final[i].hand[0].id
    expect(replacement).not.toEqual(initial[i].hand[0].id)
    expect(final[i].ownDiscard).toEqual([{ slot: 0, good: initial[i].hand[0].good }])
    for (const [j, received] of views.entries()) {
      if (j !== i) expect(JSON.stringify(received)).not.toContain(replacement)
    }
  }
})

it('accepts one of two racing crates, resends the decision on retry and restores it on a new socket', async () => {
  const { host, guest, third, a, b, c, fresh, other } = await fillTable()
  const clients = [host, guest, third]
  const nextPhone = (client: Client) => new Promise<PhoneView>(resolve => client.once('phoneView', resolve))
  const opening = clients.map(nextPhone)
  await start(host)
  const views = await Promise.all(opening)
  const official = views.findIndex(v => v.merchantIds.length > 0)
  const merchants = [0, 1, 2].filter(i => i !== official)
  const base = { gameId: views[0].gameId, round: 1 }
  for (const i of merchants) {
    expect(await clients[i].timeout(2000).emitWithAck('confirmDiscard', { ...base, cardIds: [] })).toEqual({})
  }
  for (const i of merchants) {
    expect(await clients[i].timeout(2000).emitWithAck('advanceDeclarations', {
      ...base, type: 'declare', good: 'tea', cardIds: [views[i].hand[0].id],
    })).toEqual({})
  }
  const request = (i: number) => ({
    ...base, type: 'decide' as const, merchantId: views[i].playerId,
    inspectorId: views[official].playerId, decision: 'inspect' as const,
  })
  const send = (client: Client, i: number) => client.timeout(2000).emitWithAck('decideInspection', request(i))
  expect(await send(other, merchants[0])).toHaveProperty('error')
  expect(await send(clients[official], merchants[0])).toHaveProperty('error')
  const outcomes = await Promise.all(merchants.map(i => send(clients[i], i)))
  expect(outcomes.filter(r => !r.error)).toHaveLength(1)
  const winner = merchants[outcomes.findIndex(r => !r.error)]
  const loser = merchants[outcomes.findIndex(r => r.error)]
  const retry = nextPhone(clients[winner])
  expect(await send(clients[winner], winner)).toEqual({})
  const accepted = await retry
  expect(accepted.inspection).toMatchObject({
    state: 'revealed', cards: [views[winner].hand[0].good],
    result: { kind: views[winner].hand[0].good === 'tea' ? 'compensation' : 'fine' },
  })
  expect(accepted.claims).toBeUndefined()
  const restored = nextPhone(fresh)
  await fresh.timeout(2000).emitWithAck('resumeSeat', [a, b, c][winner].seat.token)
  expect(await restored).toEqual(accepted)
  expect(await send(clients[winner], winner)).toHaveProperty('error')
  expect(await send(clients[loser], loser)).toHaveProperty('error')
  const waiting = nextPhone(other)
  await other.timeout(2000).emitWithAck('resumeSeat', [a, b, c][loser].seat.token)
  expect((await waiting).inspection).toEqual({ state: 'busy' })

  // Two Next requests in flight, followed by resuming on a third connection.
  const settle = { ...request(winner), type: 'settle' } as const
  const pay = (client: Client) => client.timeout(2000).emitWithAck('settleInspection', settle)
  expect(await pay(other)).toHaveProperty('error')
  const paid = nextPhone(fresh)
  expect(await Promise.all([pay(fresh), pay(fresh)])).toEqual([{}, {}])
  const handoff = await paid
  expect(handoff.inspection).toEqual({ state: 'returning' })
  if (accepted.inspection?.state !== 'revealed') throw new Error('Expected an inspection')
  const { amount, kind } = accepted.inspection.result
  const delta = kind === 'fine' ? -amount : amount
  expect(handoff.balances).toEqual(accepted.balances.map(({ id }) => ({
    id, silver: 50 + (id === settle.merchantId ? delta : id === settle.inspectorId ? -delta : 0),
  })))
  const resume = nextPhone(clients[winner])
  await clients[winner].timeout(2000).emitWithAck('resumeSeat', [a, b, c][winner].seat.token)
  expect(await resume).toEqual(handoff)
  expect(await pay(fresh)).toHaveProperty('error')
  const repeated = nextPhone(clients[winner])
  expect(await pay(clients[winner])).toEqual({})
  expect(await repeated).toEqual(handoff)
})

it('restores an unpaid fine and settles it once from the debtor’s new socket', async () => {
  const { host, guest, third, fresh, a, b, c } = await fillTable()
  const clients = [host, guest, third]
  const nextPhone = (client: Client) => new Promise<PhoneView>(resolve => client.once('phoneView', resolve))
  // Seed a late-game balance in this test only. Live games still open with 50.
  const create = games.createGame
  const spy = vi.spyOn(games, 'createGame').mockImplementationOnce(room => {
    const game = create(room, 42, 11)
    const { merchants } = game.schedule[0].assignments[0]
    const payer = game.players.find(p => p.id === merchants[0])!
    payer.silver = 1
    game.players.find(p => p.id === merchants[1])!.silver += 49
    const silk = game.drawPile.findIndex(c => c.good === 'silk')
    payer.warehouse.faceUp.push(game.drawPile.splice(silk, 1)[0])
    games.verifyGame(game)
    return game
  })
  onTestFinished(() => { spy.mockRestore() })
  const opening = clients.map(nextPhone)
  await start(host)
  const views = await Promise.all(opening)
  const payer = views.findIndex(p => p.balances.find(b => b.id === p.playerId)?.silver === 1)
  const official = views.findIndex(p => p.merchantIds.length)
  const merchants = [0, 1, 2].filter(i => i !== official)
  const round = { gameId: views[0].gameId, round: 1 }
  for (const i of merchants) await clients[i].timeout(2000).emitWithAck('confirmDiscard', { ...round, cardIds: [] })
  for (const i of merchants) {
    const card = views[i].hand[0]
    await clients[i].timeout(2000).emitWithAck('advanceDeclarations', {
      ...round, type: 'declare', good: card.good === 'tea' ? 'silk' : 'tea', cardIds: [card.id],
    })
  }
  const crate = { ...round, merchantId: views[payer].playerId, inspectorId: views[official].playerId }
  await clients[payer].timeout(2000).emitWithAck('decideInspection', { ...crate, type: 'decide', decision: 'inspect' })
  const pending = nextPhone(clients[payer])
  expect(await clients[payer].timeout(2000).emitWithAck('settleInspection', { ...crate, type: 'settle' })).toEqual({})
  const debt = await pending
  expect(debt.inspection).toMatchObject({ state: 'payment', silver: 1 })
  const restored = nextPhone(fresh)
  await fresh.timeout(2000).emitWithAck('resumeSeat', [a, b, c][payer].seat.token)
  expect(await restored).toEqual(debt)
  const pay = (client: Client) => client.timeout(2000).emitWithAck('confirmPayment', {
    ...crate, type: 'pay', goods: ['silk'],
  })
  expect(await pay(clients[payer])).toHaveProperty('error')
  expect(await pay(clients[official])).toHaveProperty('error')
  const delivered = nextPhone(clients[official])
  expect(await Promise.all([pay(fresh), pay(fresh)])).toEqual([{}, {}])
  const recipient = await delivered
  expect(recipient.warehouses[official].faceUp).toEqual(['silk'])
  expect(recipient.balances[official].silver).toBe(51)
  expect(recipient.claims?.find(c => c.playerId === crate.merchantId)?.complete).toBe(true)
  const summary = nextPhone(fresh)
  expect(await pay(fresh)).toEqual({})
  const final = await summary
  expect(final.inspection).toMatchObject({ state: 'returned', remaining: 1 })
  expect(final.warehouses[official].faceUp).toEqual(['silk'])
  expect(final.warehouses[payer].faceUp).toEqual([])
  expect(final.balances).toEqual(debt.balances)
})

it('restores an accepted bribe and handles simultaneous confirmations once from the resumed seat', async () => {
  const { host, guest, third, fresh, a, b, c } = await fillTable()
  const clients = [host, guest, third]
  const next = (client: Client) => new Promise<PhoneView>(resolve => client.once('phoneView', resolve))
  const opening = clients.map(next)
  await start(host)
  const seats = await Promise.all(opening)
  const official = seats.findIndex(p => p.merchantIds.length)
  const merchants = [0, 1, 2].filter(i => i !== official)
  const [payer, sibling] = merchants
  const round = { gameId: seats[0].gameId, round: 1 }
  for (const i of merchants) await clients[i].timeout(2000).emitWithAck('confirmDiscard', { ...round, cardIds: [] })
  for (const i of merchants) {
    await clients[i].timeout(2000).emitWithAck('advanceDeclarations', {
      ...round, type: 'declare', good: 'tea', cardIds: [seats[i].hand[0].id],
    })
  }
  const crate = { ...round, merchantId: seats[payer].playerId, inspectorId: seats[official].playerId }
  await clients[payer].timeout(2000).emitWithAck('decideInspection', { ...crate, type: 'decide', decision: 'bribe' })
  const restored = next(fresh)
  await fresh.timeout(2000).emitWithAck('resumeSeat', [a, b, c][payer].seat.token)
  expect((await restored).inspection).toEqual({ state: 'bribe' })
  const pay = (client: Client) => client.timeout(2000).emitWithAck('settleBribe', {
    ...crate, type: 'bribe', amount: '50', goods: [seats[payer].hand[0].good], noPayment: false,
  })
  for (const client of clients) expect(await pay(client)).toHaveProperty('error')
  const received = next(clients[official])
  const released = next(clients[sibling])
  expect(await Promise.all([pay(fresh), pay(fresh)])).toEqual([{}, {}])
  const result = await received
  expect((await released).inspection).toEqual({ state: 'available' })
  expect(result.balances[official].silver).toBe(100)
  expect(result.balances[payer].silver).toBe(0)
  const stock = result.warehouses[official]
  expect([...stock.faceUp, ...stock.ownHidden!]).toEqual([seats[payer].hand[0].good])
  const summary = next(clients[payer])
  await clients[payer].timeout(2000).emitWithAck('resumeSeat', [a, b, c][payer].seat.token)
  const after = await summary
  expect(after.inspection).toMatchObject({ state: 'returned', remaining: 1,
    merchants: [{ playerId: crate.merchantId, net: { silver: -50, goods: [] } }] })
  expect(after.balances).toEqual(result.balances)
})

it('lets a guest release only their own waiting seat and keeps the room open', async () => {
  const { host, guest, third, other, fresh, code, b } = await fillTable()
  const leave = (client: Client, target = code) => client.timeout(2000).emitWithAck('leaveLobby', target)
  expect(await leave(host)).toHaveProperty('error')
  expect(await leave(guest, 'stale')).toHaveProperty('error')
  const updates = [nextRoster(host), nextRoster(third)]
  expect(await leave(guest)).toEqual({})
  for (const roster of await Promise.all(updates)) {
    expect(roster).toMatchObject({ code, occupied: 2 })
    expect(roster.players.some(p => p.id === b.seat.playerId)).toBe(false)
  }
  expect(await leave(guest)).toHaveProperty('error')
  expect(await fresh.timeout(2000).emitWithAck('resumeSeat', b.seat.token)).toHaveProperty('error')
  expect(await start(host)).toHaveProperty('error')
  expect(await other.timeout(2000).emitWithAck('joinRoom', { code, name: 'New' })).toHaveProperty('room')
  expect(await start(host)).toHaveProperty('room')
  expect(await leave(third)).toHaveProperty('error')
})

it('restricts lobby cancellation to its host and revokes the code and all seats', async () => {
  const { host, guest, third, other, fresh, code, a, b, c } = await fillTable()
  const cancel = (client: Client, target = code) => client.timeout(2000).emitWithAck('cancelLobby', target)
  expect(await cancel(guest)).toHaveProperty('error')
  expect(await cancel(host, 'stale')).toHaveProperty('error')
  const offline = nextRoster(host)
  third.disconnect()
  await offline
  const closed = [host, guest].map(client => new Promise<void>(resolve => client.once('lobbyCancelled', resolve)))
  expect(await cancel(host)).toEqual({})
  await Promise.all(closed)
  for (const { seat } of [a, b, c]) {
    expect(await fresh.timeout(2000).emitWithAck('resumeSeat', seat.token)).toHaveProperty('error')
  }
  expect(await other.timeout(2000).emitWithAck('joinRoom', { code, name: 'New' })).toHaveProperty('error', 'Room not found. Check the code.')
  expect(await host.timeout(2000).emitWithAck('createRoom', { hostName: 'Andy', capacity: 3 })).toHaveProperty('room')
})

it('limits cancellation to the host, closes the code and revokes offline seats too', async () => {
  const { host, guest, third, other, fresh, code, a, b, c } = await fillTable()
  const started = await start(host)
  if ('error' in started) throw new Error(started.error)
  const id = started.room.gameId!
  expect(await host.timeout(2000).emitWithAck('cancelLobby', code)).toHaveProperty('error')
  const end = (client: Client, gameId = id) => client.timeout(2000).emitWithAck('tableAction', gameId, 'end')
  expect(await end(guest)).toHaveProperty('error')
  expect(await end(host, 'old')).toHaveProperty('error')
  expect(await guest.timeout(2000).emitWithAck('tableAction', id, 'again')).toHaveProperty('error')
  expect(await host.timeout(2000).emitWithAck('tableAction', id, 'menu')).toHaveProperty('error')
  const offline = nextRoster(host)
  third.disconnect()
  await offline
  const ended = new Promise<void>(resolve => guest.once('ended', resolve))
  expect(await end(host)).toEqual({ left: true })
  await ended
  for (const { seat } of [a,b,c]) {
    expect(await fresh.timeout(2000).emitWithAck('resumeSeat', seat.token)).toHaveProperty('error')
  }
  expect(await other.timeout(2000).emitWithAck('joinRoom', { code, name: 'New' })).toHaveProperty('error')
  expect(await guest.timeout(2000).emitWithAck('createRoom', { hostName: 'Lin', capacity: 4 })).toHaveProperty('room')
})

it('lets reviewers leave or opt into a shared fresh lobby without resetting another phone', async () => {
  const { host, guest, third, a, b, c, code, fresh } = await fillTable()
  const { prepareLastCrate } = await import('./roundSample')
  const create = games.createGame
  const spy = vi.spyOn(games, 'createGame').mockImplementationOnce(room => {
    const game = create(room, 42, 11)
    prepareLastCrate(game, true)
    return game
  })
  onTestFinished(() => spy.mockRestore())
  const clients = [host, guest, third]
  const views = clients.map(client => new Promise<PhoneView>(resolve => client.once('phoneView', resolve)))
  await start(host)
  const opening = await Promise.all(views)
  const i = opening.findIndex(v => v.inspection?.state === 'available')
  const { gameId, playerId, round, inspectorId } = opening[i]
  const crate = { gameId, merchantId: playerId, round, inspectorId: inspectorId! }
  await clients[i].timeout(2000).emitWithAck('decideInspection', { ...crate, type: 'decide', decision: 'pass' })
  const final = new Promise<PhoneView>(resolve => third.on('phoneView', view => {
    if (view.scores) resolve(view)
  }))
  await clients[i].timeout(2000).emitWithAck('confirmReturn', { ...crate, type: 'return' })
  expect((await final).scores).toHaveLength(3)
  const again = (client: Client) => client.timeout(2000).emitWithAck('tableAction', gameId, 'again')
  expect(await again(guest)).toEqual({ waiting: true })
  const first = await again(host)
  if (!('room' in first)) throw new Error('Expected new lobby')
  expect(first.room.code).not.toBe(code)
  expect(first.room.hostName).toBe(a.room.hostName)
  expect(first.seat.isHost).toBe(true)
  expect(await again(host)).toHaveProperty('error')
  expect(await again(guest)).toMatchObject({ room: { code: first.room.code, occupied: 2 }, seat: { isHost: false } })
  expect(await third.timeout(2000).emitWithAck('tableAction', gameId, 'menu')).toEqual({ left: true })
  for (const { seat } of [a,b,c]) {
    expect(await fresh.timeout(2000).emitWithAck('resumeSeat', seat.token)).toHaveProperty('error')
  }
  await third.timeout(2000).emitWithAck('joinRoom', { name: 'Mei', code: first.room.code })
  const views2 = clients.map(client => new Promise<PhoneView>(resolve => client.once('phoneView', resolve)))
  await start(host)
  for (const phone of await Promise.all(views2)) {
    expect(phone.gameId).not.toBe(gameId)
    expect(phone).toMatchObject({ phase: 'Discard', round: 1 })
    expect(phone.scores).toBeUndefined()
    expect(phone.balances.map(p => p.silver)).toEqual([50,50,50])
    expect(phone.warehouses.every(w => !w.hiddenCount && !w.faceUp.length)).toBe(true)
  }
})

it('announces Gunboats on each seat’s own advance and remembers individual acknowledgments', async () => {
  const { host, guest, third, fresh, b } = await fillTable()
  const { prepareLastCrate } = await import('./roundSample')
  const create = games.createGame
  const spy = vi.spyOn(games, 'createGame').mockImplementationOnce(room => {
    const game = create(room, 42, 11)
    const merchant = game.players[prepareLastCrate(game, false)]
    merchant.warehouse.faceUp.push(...game.drawPile.splice(0, game.drawPile.length - 1))
    return game
  })
  onTestFinished(() => spy.mockRestore())
  const clients = [host, guest, third]
  const next = (client: Client) => new Promise<PhoneView>(resolve => client.once('phoneView', resolve))
  const opening = clients.map(next)
  await start(host)
  const views = await Promise.all(opening)
  const i = views.findIndex(v => v.inspection?.state === 'available')
  const { gameId, round, playerId, inspectorId } = views[i]
  const crate = { gameId, round, merchantId: playerId, inspectorId: inspectorId! }
  const handoffs = clients.map(next)
  await clients[i].timeout(2000).emitWithAck('decideInspection', { ...crate, type: 'decide', decision: 'pass' })
  await Promise.all(handoffs)
  const complete = clients.map(next)
  await clients[i].timeout(2000).emitWithAck('confirmReturn', { ...crate, type: 'return' })
  await Promise.all(complete)
  const notices = clients.map(next)
  await host.timeout(2000).emitWithAck('advanceRound', { gameId, round })
  const phones = await Promise.all(notices)
  expect(phones.map(v => v.round)).toEqual([2, 1, 1])
  expect(phones.map(v => !!v.gunboatNotice)).toEqual([true, false, false])
  const ack = { type: 'notice' as const, gameId }
  expect(await guest.timeout(2000).emitWithAck('acknowledgeNotice', ack)).toHaveProperty('error')
  const acknowledged = clients.map(next)
  await host.timeout(2000).emitWithAck('acknowledgeNotice', ack)
  expect((await Promise.all(acknowledged)).map(v => !!v.gunboatNotice)).toEqual([false, false, false])
  const restored = next(fresh)
  await fresh.timeout(2000).emitWithAck('resumeSeat', b.seat.token)
  expect(await restored).toMatchObject({ round: 1, roundEnd: 'next' })
  const advanced = next(fresh)
  await fresh.timeout(2000).emitWithAck('advanceRound', { gameId, round })
  const current = await advanced
  expect(current.gunboatNotice).toBe(true)
  const seen = next(fresh)
  await fresh.timeout(2000).emitWithAck('acknowledgeNotice', ack)
  expect((await seen).gunboatNotice).toBeUndefined()
  expect(current.gunboats).toBe(true)
  expect(current.hand).toHaveLength(6)
})
