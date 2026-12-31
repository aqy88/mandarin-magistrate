import { expect, it, vi } from 'vitest'
import { createRoomStore } from './rooms'

const request = { hostName: '  Andy  ', capacity: 3 }

it('seats the host and retries a collision without replacing a room', () => {
  const code = vi.fn().mockReturnValueOnce('ABC234').mockReturnValueOnce('ABC234')
    .mockReturnValueOnce('XYZ789')
  const rooms = createRoomStore(code)
  expect(rooms.create(request)).toEqual({
    room: { code: 'ABC234', hostName: 'Andy', capacity: 3, occupied: 1 },
  })
  expect(rooms.create({ ...request, capacity: 6 })).toEqual({
    room: { code: 'XYZ789', hostName: 'Andy', capacity: 6, occupied: 1 },
  })
  expect(code).toHaveBeenCalledTimes(3)
})

it.each([null, {}, { hostName: '  ', capacity: 3 }, { ...request, capacity: 2 },
  { ...request, capacity: 7 }, { ...request, capacity: '3' }])(
  'rejects invalid input %j before allocating a code', input => {
    const code = vi.fn()
    expect(createRoomStore(code).create(input)).toHaveProperty('error')
    expect(code).not.toHaveBeenCalled()
  },
)
