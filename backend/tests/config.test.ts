import { describe, it, expect } from 'vitest'
import { ConfigError, DEFAULT_PORT, loadConfig } from '../src/config'

describe('loadConfig PORT', () => {
  it('defaults to 8080 when PORT is unset', () => {
    expect(DEFAULT_PORT).toBe(8080)
    expect(loadConfig({}).port).toBe(8080)
  })

  it.each(['', ' ', '\t\n'])('treats an empty PORT (%j) as unset and defaults to 8080', (port) => {
    expect(loadConfig({ PORT: port }).port).toBe(8080)
  })

  it.each([
    ['3998', 3998],
    ['1', 1],
    ['80', 80],
    ['65535', 65535],
    ['0080', 80],
    [' 3000 ', 3000],
  ])('accepts PORT=%j', (port, expected) => {
    expect(loadConfig({ PORT: port }).port).toBe(expected)
  })

  it.each([
    'abc',
    '80abc',
    '0',
    '65536',
    '70000',
    '-1',
    '+80',
    '80.5',
    '1e3',
    '0x50',
    '8 080',
    'NaN',
    'Infinity',
    '9'.repeat(400),
  ])('rejects PORT=%j with an error that names PORT', (port) => {
    expect(() => loadConfig({ PORT: port })).toThrow(ConfigError)
    expect(() => loadConfig({ PORT: port })).toThrow(/Invalid PORT .*between 1 and 65535/)
  })

  it('reads process.env when no environment is passed', () => {
    const previous = process.env['PORT']
    try {
      process.env['PORT'] = '4321'
      expect(loadConfig().port).toBe(4321)

      process.env['PORT'] = ''
      expect(loadConfig().port).toBe(8080)

      process.env['PORT'] = 'abc'
      expect(() => loadConfig()).toThrow(/Invalid PORT "abc"/)
    } finally {
      if (previous === undefined) delete process.env['PORT']
      else process.env['PORT'] = previous
    }
  })
})
