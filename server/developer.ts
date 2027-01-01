import { inspectWarehouse, confirmPayment, confirmReturn, decideInspection, settleBribe, settleInspection } from './inspection.ts'
import { advanceDeclarations } from './declaration.ts'
import { confirmDiscard, redrawLanded } from './discard.ts'
import { prepareLastCrate } from './roundSample.ts'
import { acknowledgeNotice } from './supply.ts'
import { advanceRound } from './advance.ts'
import { phoneView } from './phone.ts'
import type { GoodId } from '../src/goods'
import { activeCards, verifyGame, type Game } from './game.ts'
import { buildDeck, inspectDeck } from './deck.ts'
import type { Server } from 'socket.io'
import type { DeveloperAction, DeveloperEvents, DeveloperView, InspectionSample } from '../src/developer'
import { playtestSeeds } from '../src/playtest.ts'
import { isTableSize, type TableSize } from '../src/tableSize.ts'
import { createRoomStore } from './rooms.ts'

const names = ['Andy', 'Lin', 'Mei', 'Sam', 'Lily', 'Alex']

// Use actual undealt cards so previews exercise the same privacy and conservation
// checks as a live game. Reset restores the untouched seeded deal.
function stockSamples(game: Game) {
  if (game.players.some(p => p.warehouse.faceUp.length || p.warehouse.faceDown.length)) return
  const stock = (seat: number, side: 'faceUp' | 'faceDown', counts: Partial<Record<GoodId, number>>) => {
    for (const [good, count] of Object.entries(counts)) {
      for (let i = 0; i < count; i++) {
        const index = game.drawPile.findIndex(card => card.good === good)
        if (index < 0) throw new Error('Missing sample card: ' + good)
        game.players[seat].warehouse[side].push(game.drawPile.splice(index, 1)[0])
      }
    }
  }
  stock(0, 'faceUp', { tea: 12, camphor: 4, porcelain: game.roster.capacity === 3 ? 0 : 2, silk: 3 })
  stock(0, 'faceDown', { tea: 1, salt: 3, opium: 2, guns: 1, 'christian-literature': 1 })
  stock(1, 'faceUp', { tea: 3, silk: 2 })
  stock(1, 'faceDown', { camphor: 1, opium: 2 })
}

// Swap real undealt cards into the first three slots after the exchange.
// Every sample declares Tea, so the same label exercises all three outcomes.
type Sample = {
  crate: GoodId[]
  account?: { silver: number; legal: GoodId[]; hidden: GoodId[]; official?: boolean }
}
const samples: Record<Exclude<InspectionSample, 'dealt'>, Sample> = {
  bribe: { crate: ['tea', 'tea', 'salt'], account: { silver: 50, legal: ['silk'], hidden: [] } },
  honest: { crate: ['tea', 'tea', 'tea'] },
  salt: { crate: ['tea', 'tea', 'salt'] },
  none: { crate: ['silk', 'salt', 'opium'] },
  cleared: { crate: ['tea', 'tea', 'salt'], account: { silver: 0, legal: [], hidden: [] } },
  mixed: { crate: ['salt', 'salt', 'salt'], account: { silver: 2, legal: ['silk'], hidden: ['salt'] } },
  short: { crate: ['salt', 'salt', 'salt'], account: { silver: 2, legal: ['silk'], hidden: [] } },
  empty: { crate: ['salt', 'salt', 'salt'], account: { silver: 0, legal: [], hidden: [] } },
  official: { crate: ['tea', 'tea', 'tea'], account: { silver: 1, legal: ['camphor'], hidden: ['salt'], official: true } },
}

function prepareAccount(game: Game, merchant: Game['players'][number], account: NonNullable<Sample['account']>) {
  const assignment = game.schedule[0].assignments.find(a => a.merchants.includes(merchant.id))!
  const official = game.players.find(p => p.id === assignment.magistrate)!
  const payer = account.official ? official : merchant
  // Park the missing coins with an uninvolved seat, keeping the recipient at 50.
  game.players.find(p => p !== merchant && p !== official)!.silver += payer.silver - account.silver
  payer.silver = account.silver
  function take(good: GoodId) {
    const index = game.drawPile.findIndex(c => c.good === good)
    if (index < 0) throw new Error('Missing account sample card: ' + good)
    return game.drawPile.splice(index, 1)[0]
  }
  payer.warehouse.faceUp.push(...account.legal.map(take))
  payer.warehouse.faceDown.push(...account.hidden.map(take))
}

function setup(capacity: TableSize, fullGame = false) {
  const seeds = fullGame ? playtestSeeds(capacity) : { scheduleSeed: 42, deckSeed: 11 }
  const { scheduleSeed, deckSeed } = seeds
  let index = 0
  const rooms = createRoomStore(() => 'DEV00' + capacity, () => 'seat-' + ++index, () => seeds)
  const result = rooms.create({ hostName: names[0], capacity })
  if ('error' in result) throw new Error(result.error)
  const { room } = result
  for (const name of names.slice(1, capacity)) {
    const joined = rooms.join({ code: room.code, name })
    if ('error' in joined) throw new Error(joined.error)
  }
  let retries = 0
  const preview = inspectDeck(buildDeck(capacity))
  const view: DeveloperView = {
    room, seat: 0, paused: false, fullGame,
    scheduleSeed,
    get schedule() { return rooms.gameFor(room)?.schedule },
    get phone() {
      const game = rooms.gameFor(room)
      if (!game) return undefined
      return phoneView(game, room.players[view.seat].id)
    },
    get deal() {
      const game = rooms.gameFor(room)
      if (!game) return undefined
      return {
        seed: deckSeed, retries, round: game.round, extras: game.extras.length,
        extraCounts: inspectDeck(game.extras).counts, draw: game.drawPile.length, discard: game.discardPile.length,
        hands: game.players.map(p => ({ id: p.id, count: p.hand.length, silver: p.silver, turnsServed: p.turnsServed })),
        selectedHand: game.players[view.seat].hand.map(card => card.good),
      }
    },
    get deck() {
      const game = rooms.gameFor(room)
      return game ? inspectDeck(activeCards(game)) : preview
    },
  }
  function sampleInspection(crateSize = 6, sample: InspectionSample = 'dealt') {
    if (sample !== 'dealt' && !Object.hasOwn(samples, sample)) return { error: 'Unknown inspection sample.' }
    if (!Number.isInteger(crateSize) || crateSize < 1 || crateSize > 6) {
      return { error: 'Choose a crate size from 1 to 6.' }
    }
    const started = rooms.start(room)
    if ('error' in started) return started
    const game = rooms.gameFor(room)!
    const ids = game.schedule[0].assignments.flatMap(a => a.merchants)
    const merchants = game.players.filter(p => ids.includes(p.id))
    const round = { gameId: game.id, round: game.round }
    for (const [i, player] of merchants.entries()) {
      const cardIds = i ? [] : player.hand.slice(0, 3).map(c => c.id)
      const result = confirmDiscard(game, player.id, { ...round, cardIds })
      if (result.error) return result
    }
    for (const id of game.pendingRedraws) redrawLanded(game, id, round)
    if (sample !== 'dealt') {
      const { hand } = merchants[0]
      const { crate, account } = samples[sample]
      crateSize = crate.length
      for (const [slot, good] of crate.entries()) {
        const index = game.drawPile.findIndex(card => card.good === good)
        if (index < 0) throw new Error('Missing sample card: ' + good)
        hand[slot] = game.drawPile.splice(index, 1, hand[slot])[0]
      }
      if (account) prepareAccount(game, merchants[0], account)
    }
    for (const [i, player] of merchants.entries()) {
      const cardIds = player.hand.slice(0, i ? 1 : crateSize).map(c => c.id)
      const result = advanceDeclarations(game, player.id, {
        ...round, type: 'declare', cardIds, good: i ? 'silk' : 'tea',
      })
      if (result.error) return result
    }
    view.seat = game.players.indexOf(merchants[0])
  }
  return { rooms, view, sampleInspection, recordRetry: () => { retries++ } }
}

export function createDeveloperRoom() {
  let table = setup(3)
  return (action: DeveloperAction) => {
    const { view, rooms } = table
    switch (action?.type) {
      case 'reset':
        if (!isTableSize(action.capacity)) return { error: 'Choose 3 to 6 players.' }
        table = setup(action.capacity)
        break
      case 'view':
        if (!Number.isInteger(action.seat) || !view.room.players[action.seat]) {
          return { error: 'Unknown seat.' }
        }
        view.seat = action.seat
        break
      case 'pause':
        if (typeof action.paused !== 'boolean') return { error: 'Invalid pause state.' }
        view.paused = action.paused
        break
      case 'fullGame': {
        if (view.seat !== 0) return { error: 'Only the host can start the game.' }
        if (view.paused || view.room.gameId) return { error: 'Reset the test table first.' }
        table = setup(view.room.capacity, true)
        const started = table.rooms.start(table.view.room)
        if ('error' in started) return started
        break
      }
      case 'sampleGunboats': {
        if (view.paused || view.room.gameId || view.room.capacity !== 5 ||
            !['deal', 'last'].includes(action.stage)) return { error: 'Reset to five seats first.' }
        const started = rooms.start(view.room)
        if ('error' in started) return started
        view.seat = prepareLastCrate(rooms.gameFor(view.room)!, false, action.stage)
        break
      }
      case 'sampleRound': {
        if (view.paused || view.room.gameId || (typeof action.final !== 'boolean' && action.final !== 'penultimate')) return { error: 'Reset the test table first.' }
        const started = rooms.start(view.room)
        if ('error' in started) return started
        const game = rooms.gameFor(view.room)!
        view.seat = prepareLastCrate(game, action.final)
        // Jumping directly to the last crate skips the start-of-round notice.
        if (action.final === true) for (const p of game.players) game.noticeSeen.add(p.id)
        break
      }
      case 'sampleInspection': {
        if (view.paused || view.room.gameId) return { error: 'Reset the test table first.' }
        const result = table.sampleInspection(action.crateSize, action.sample)
        if (result?.error) return { error: result.error }
        break
      }
      case 'sampleWarehouses': {
        const game = rooms.gameFor(view.room)
        if (!game) return { error: 'Start the game first.' }
        if (game.roundEnd) return { error: 'This round has ended.' }
        if (view.fullGame) return { error: 'Full games use only the actual deal.' }
        stockSamples(game)
        break
      }
      case 'phase':
      case 'discard': {
        if (view.paused) return { error: 'Resume the room first.' }
        const game = rooms.gameFor(view.room)
        if (!game) return { error: 'Start the game first.' }
        const seatId = view.room.players[view.seat].id
        let result
        if (action.type === 'discard') result = confirmDiscard(game, seatId, action.request)
        else if (action.request?.type === 'notice') result = acknowledgeNotice(game, seatId, action.request)
        else if (action.request?.type === 'advance') result = advanceRound(game, seatId, action.request)
        else if (action.request?.type === 'decide') result = decideInspection(game, seatId, action.request)
        else if (action.request?.type === 'warehouse') result = inspectWarehouse(game, seatId, action.request)
        else if (action.request?.type === 'bribe') result = settleBribe(game, seatId, action.request)
        else if (action.request?.type === 'pay') result = confirmPayment(game, seatId, action.request)
        else if (action.request?.type === 'settle') result = settleInspection(game, seatId, action.request)
        else if (action.request?.type === 'return') result = confirmReturn(game, seatId, action.request)
        else result = advanceDeclarations(game, seatId, action.request)
        if (result.error) return { error: result.error }
        // One preview at a time. There are no remote phones to acknowledge a redraw.
        if (action.type === 'discard') {
          for (const id of game.pendingRedraws) redrawLanded(game, id, action.request)
        }
        break
      }
      case 'start': {
        if (view.paused) return { error: 'Resume the room first.' }
        if (view.seat !== 0) return { error: 'Only the host can start the game.' }
        if (view.room.gameId) table.recordRetry()
        const result = rooms.start(view.room)
        if ('error' in result) return result
        break
      }
      default:
        return { error: 'Unknown developer action.' }
    }
    const game = table.rooms.gameFor(table.view.room)
    if (game) {
      verifyGame(game)
    }
    return table.view
  }
}

// Each connection owns a private store. No action accepts a live room code.
export function attachDeveloperRooms(io: Server<DeveloperEvents>) {
  io.of('/developer').on('connection', socket => {
    const control = createDeveloperRoom()
    socket.on('control', (action, reply) => {
      if (typeof reply === 'function') reply(control(action))
    })
  })
}
