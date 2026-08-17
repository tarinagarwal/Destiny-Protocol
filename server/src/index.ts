import { app } from './app.js'
import { connectDatabase, disconnectDatabase } from './config/database.js'
import { env } from './config/env.js'

await connectDatabase()

const server = app.listen(env.PORT, () => {
  console.log(`Destiny Protocol API listening on http://localhost:${env.PORT}`)
})

function shutdown(signal: string) {
  console.log(`${signal} received; shutting down`)
  server.close(async (error) => {
    if (error) {
      console.error(error)
      process.exit(1)
    }

    await disconnectDatabase()
    process.exit(0)
  })
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))
