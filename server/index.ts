import { createServer } from 'node:http'
import { networkInterfaces } from 'node:os'
import { clientHandler } from './http.ts'
import { attachRoomServer } from './socket.ts'

const host = process.env.HOST || '0.0.0.0'
const port = process.env.PORT ?? '3000'
if (!/^\d+$/.test(port) || Number(port) > 65535) {
  throw new Error('PORT must be an integer between 0 and 65535.')
}

function loadClient() {
  try {
    return clientHandler()
  } catch (cause) {
    throw new Error('Cannot load the client build. Run npm run build before npm start.', { cause })
  }
}

const server = createServer(loadClient())
const io = attachRoomServer(server)
server.listen(Number(port), host, () => {
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('Expected a TCP listener')
  const url = (ip: string) => 'http://' + (ip.includes(':') ? '[' + ip + ']' : ip) + ':' + address.port
  console.log('Mandarin Magistrate listening on ' + url(host === '0.0.0.0' ? '127.0.0.1' : host))
  if (host === '0.0.0.0') {
    // Some hosted environments allow listening but restrict interface discovery.
    let networks
    try {
      networks = networkInterfaces()
    } catch {
      console.warn('Network addresses unavailable. Listening on all IPv4 interfaces.')
      return
    }
    for (const network of Object.values(networks)) {
      for (const ip of network ?? []) {
        if (!ip.internal && ip.family === 'IPv4') console.log('Network: ' + url(ip.address))
      }
    }
  }
})

function shutdown() {
  // Socket.IO also closes the underlying HTTP listener.
  void io.close()
  server.closeAllConnections()
}
process.once('SIGTERM', shutdown)
process.once('SIGINT', shutdown)
