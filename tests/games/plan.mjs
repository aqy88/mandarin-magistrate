// Independent expectations from sections 1–6 of the design. No imports from
// the implementation. Slot numbers in code are zero-based, in hand order.
export const names = ['Andy', 'Lin', 'Mei', 'Sam', 'Lily', 'Alex']
export const catalog = ['tea', 'camphor', 'porcelain', 'silk', 'salt', 'opium', 'guns', 'christian-literature']
export const label = id => id.split('-').map(s => s[0].toUpperCase() + s.slice(1)).join(' ')
export const legal = id => catalog.indexOf(id) < 4
export const value = id => [2, 3, 3, 4, 6, 7, 8, 9][catalog.indexOf(id)]
const awards = [[20,10], [15,10], [15,10], [10,5]]
const range = n => Array.from({ length: n }, (_, i) => i)

// Numbers remain below 2^53. Use arithmetic modulo instead of game RNG code.
const step = n => (1664525 * n + 1013904223) % 4294967296
function shuffle(input, seed) {
  const remaining = input.slice()
  const result = []
  while (remaining.length > 1) {
    seed = step(seed)
    const i = Math.floor(remaining.length * seed / 4294967296)
    result.unshift(remaining[i])
    const last = remaining.pop()
    if (i < remaining.length) remaining[i] = last
  }
  return remaining.concat(result)
}

function assignments(order, r) {
  if (order.length !== 6) {
    const official = order[r % order.length]
    return [{ official, merchants: order.filter(i => i !== official) }]
  }
  const paired = ['ADF BCE', 'CAE DBF', 'EBD FAC', 'CDF ABE', 'DAC FBE',
    'BDF EAC', 'ACF DBE', 'FCD BAE', 'EDF CAB']
  return paired[r].split(' ').map(group => {
    const [official, ...merchants] = [...group].map(letter => order['ABCDEF'.indexOf(letter)])
    return { official, merchants }
  })
}

export function score(players) {
  const rows = players.map(({ coins, stock }, seat) => {
    const worth = stock.reduce((sum, id) => sum + value(id), 0)
    const honors = []
    awards.forEach(([first, second], i) => {
      const counts = players.map(p => p.stock.filter(id => id === catalog[i]).length)
      const count = counts[seat]
      const higher = counts.filter(n => n > count).length
      if (!count || higher >= 2) return
      const tied = counts.filter(n => n === count).length
      const purse = higher ? second : tied === 1 ? first : first + second
      honors.push({ good: catalog[i], place: higher ? 2 : 1, tied: tied > 1, silver: Math.floor(purse / tied) })
    })
    const total = coins + worth + honors.reduce((sum, h) => sum + h.silver, 0)
    return { seat, coins, value: worth, honors, total }
  })
  return rows.sort((a, b) => b.total - a.total)
    .map(row => ({ ...row, rank: 1 + rows.filter(other => other.total > row.total).length }))
}

function declare(hand, choice, t, legalTypes) {
  let slots = range(choice === 'rush' ? 6 : t % 6 + 1)
  let good = legalTypes[t % legalTypes.length]
  if (choice === 'honest') {
    good = hand.find(legal)
    if (!good) return declare(hand, 'caught', t, legalTypes)
    slots = range(6).filter(i => hand[i] === good)
  }
  if (choice === 'caught') good = legalTypes.find(id => id !== hand[0])
  const packed = slots.map(i => hand[i])
  const inspect = choice === 'honest' || choice === 'caught'
  const lost = inspect ? packed.filter(id => id !== good) : []
  const admitted = packed.filter(id => !lost.includes(id))
  return { slots, good, packed, lost, admitted,
    decision: inspect ? 'inspect' : choice === 'bribe' ? 'bribe' : 'pass' }
}

function settle(players, move, bribeIndex, drain) {
  const { seat, inspector, admitted, lost, decision, slots } = move
  const m = players[seat]
  const o = players[inspector]
  m.hand = m.hand.filter((_, i) => !slots.includes(i))
  m.stock.push(...admitted)
  if (decision === 'pass') return
  const compensation = decision === 'inspect' && !lost.length
  const [from, to] = compensation ? [o, m] : [m, o]
  const payment = []
  let due
  if (decision === 'bribe') {
    const mode = bribeIndex % 4
    due = drain ? m.coins : [3, 0, 0, 2][mode]
    if (!drain && (mode === 0 || mode === 2)) payment.push(admitted[0])
  } else {
    due = compensation ? 2 * admitted.length : lost.reduce((n, id) => n + (legal(id) ? 2 : 4), 0)
  }
  const silver = Math.min(from.coins, due)
  from.coins -= silver
  to.coins += silver
  let remainder = due - silver
  if (decision === 'inspect') {
    for (const id of [...from.stock].sort((a,b) => catalog.indexOf(a) - catalog.indexOf(b))) {
      if (remainder <= 0) break
      payment.push(id)
      remainder -= value(id)
    }
  }
  for (const id of payment) {
    from.stock.splice(from.stock.indexOf(id), 1)
    to.stock.push(id)
  }
  Object.assign(move, { compensation, due, silver, payment, remainder })
}

export function plan(size, variant = 'trade', seed = 1840 + size) {
  const order = shuffle(range(size), seed)
  const counts = size === 3 ? [48,36,0,24,18,16,9,5] : [48,36,36,24,22,21,12,5]
  const legalTypes = catalog.filter((id, i) => legal(id) && counts[i])
  const deck = shuffle(counts.flatMap((count, i) => Array(count).fill(catalog[i])), seed + 10000)
  let state = seed + 20000
  let draw = deck.slice()
  const pile = []
  const players = order.map(() => ({ hand: [], coins: 50, stock: [] }))
  const rounds = []
  let gunboats = false, extras = 0, recycles = 0, bribes = 0, t = 0
  const rush = variant === 'gunboats'
  const drainSeat = assignments(order, 0)[0].merchants.find(seat => seat !== assignments(order, 1)[0].official)
  function take() {
    if (gunboats) {
      extras++
      state = step(state)
      return deck[Math.floor(deck.length * state / 4294967296)]
    }
    const good = draw.pop()
    if (!draw.length) {
      if (pile.length) {
        state = step(state)
        draw = shuffle(pile.splice(0), state)
        recycles++
      } else gunboats = true
    }
    return good
  }
  const hands = () => players.map(p => p.hand.slice())
  for (let r = 0; r < (size === 6 ? 9 : size * 3); r++) {
    const officials = assignments(order, r)
    const seats = range(size).filter(s => !officials.some(a => a.official === s))
    for (let j = 0; j < 6; j++) {
      for (const p of players) if (p.hand.length < 6) p.hand.push(take())
    }
    const before = hands()
    const moves = seats.map((seat, i) => {
      const inspector = officials.find(a => a.merchants.includes(seat)).official
      const n = rush ? (gunboats && !i ? 2 : 0) : r === 1 ? 0 : r === 0 ? (i ? 5 : 0) : (r + i * 3) % 6
      const discard = range(6).filter(j => (j + seat + r) % 6 < n)
      const discarded = discard.map(j => before[seat][j])
      pile.push(...discarded)
      return { seat, inspector, discard, discarded }
    })
    for (const m of moves) for (const slot of m.discard) players[m.seat].hand[slot] = take()
    const after = hands()
    for (const m of moves) {
      const drain = variant === 'debt' && m.seat === drainSeat
      const choice = rush ? 'rush' : drain && r < 2 ? (r ? 'caught' : 'bribe')
        : ['pass','honest','bribe','caught'][(t + (seats.length === 4 ? r : 0)) % 4]
      Object.assign(m, declare(after[m.seat], choice, t++, legalTypes))
      settle(players, m, bribes, drain && r === 0)
      if (m.decision === 'bribe') bribes++
      pile.push(...m.lost)
    }
    rounds.push({ round: r + 1, officials, moves, before, after, end: structuredClone(players),
      draw: draw.length, discard: pile.length, gunboats, extras, recycles })
    if (gunboats) break
  }
  return { size, seed, variant, rounds, scores: score(players) }
}
