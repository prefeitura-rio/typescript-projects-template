export interface Config {
  port: number
}

export const DEFAULT_PORT = 8080

const MIN_PORT = 1
const MAX_PORT = 65535

/** Raised when an environment variable holds a value the server cannot start with. */
export class ConfigError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ConfigError'
  }
}

type Env = Record<string, string | undefined>

// An unset, empty or blank PORT means "use the default". Anything else must be a decimal
// integer in 1-65535. Number('') is 0, which would make the OS pick a random port.
function parsePort(raw: string | undefined): number {
  const value = raw?.trim()
  if (value === undefined || value === '') return DEFAULT_PORT

  const port = /^\d+$/.test(value) ? Number(value) : Number.NaN
  if (!Number.isInteger(port) || port < MIN_PORT || port > MAX_PORT) {
    throw new ConfigError(
      `Invalid PORT ${JSON.stringify(raw)}: expected an integer between ${MIN_PORT} and ${MAX_PORT}` +
        ` (leave it unset or empty to use ${DEFAULT_PORT})`,
    )
  }
  return port
}

export function loadConfig(env: Env = process.env): Config {
  return {
    port: parsePort(env['PORT']),
  }
}
