import { attachDeveloperRooms } from './server/developer.ts'
import { defineConfig } from 'vite'
import { attachRoomServer } from './server/socket.ts'

export default defineConfig({
  plugins: [{
    name: 'local-room-server',
    configureServer({ httpServer }) {
      if (httpServer) attachDeveloperRooms(attachRoomServer(httpServer))
    },
    configurePreviewServer({ httpServer }) {
      attachRoomServer(httpServer)
    },
  }],
})
