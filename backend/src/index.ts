import { createServer } from './app/server'
import { ConfigError, loadConfig, type Config } from './config'
import { serve } from '@hono/node-server'

function main(): void {
  let config: Config
  try {
    config = loadConfig()
  } catch (error) {
    if (!(error instanceof ConfigError)) throw error
    // Fail the start with a readable message instead of a stack trace from the net module.
    process.stderr.write(`${error.message}\n`)
    process.exitCode = 1
    return
  }

  const app = createServer()
  const server = serve({
    fetch: app.fetch,
    hostname: '0.0.0.0',
    port: config.port,
  })

  process.on('SIGTERM', () => server.close())
  process.on('SIGINT', () => server.close())
}

main()
