import { attachDeveloperRooms } from './server/developer.ts'
import { createRoomStore } from './server/rooms.ts'
import { playtestSeeds } from './src/playtest.ts'
import { defineConfig } from 'vite'
import { attachRoomServer } from './server/socket.ts'

export default defineConfig({
  plugins: [{
    name: 'local-room-server',
    configureServer({ httpServer, config }) {
      const seeds = config.mode === 'playtest' ? playtestSeeds : undefined
      if (httpServer) attachDeveloperRooms(attachRoomServer(httpServer, createRoomStore(undefined, undefined, seeds)))
    },
    configurePreviewServer({ httpServer }) {
      attachRoomServer(httpServer)
    },
  }],
})
