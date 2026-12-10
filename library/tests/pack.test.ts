import { execFileSync } from 'node:child_process'
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const root = path.resolve(__dirname, '..')
const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')) as Record<
  string,
  unknown
>

const STALE = '// stale build output left by an earlier build\n'

// Every "./dist/..." path package.json points to, in `main`, `module`, `types`
// and anywhere inside `exports` (conditions and subpaths included).
function targetsOf(value: unknown): string[] {
  if (typeof value === 'string') return value.startsWith('./') ? [value] : []
  if (value !== null && typeof value === 'object') {
    return Object.values(value).flatMap(targetsOf)
  }
  return []
}

const targets = [...new Set([pkg.main, pkg.module, pkg.types, pkg.exports].flatMap(targetsOf))]

let workDir = ''
let tarball = ''

function tarList(args: string[]): string {
  return execFileSync('tar', args, { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 })
}

describe('pack (the tarball that `pnpm pack` and `pnpm publish` ship)', () => {
  beforeAll(() => {
    workDir = mkdtempSync(path.join(tmpdir(), 'library-pack-'))
    const source = path.join(workDir, 'source')
    const out = path.join(workDir, 'out')
    mkdirSync(out)

    // A copy of the template as a fresh checkout has it: no `dist/`. The
    // installed dependencies are linked, not copied.
    const skipped = new Set(['node_modules', 'dist', 'coverage', '.devenv'])
    cpSync(root, source, {
      recursive: true,
      filter: (file) => !skipped.has(path.basename(file)),
    })
    symlinkSync(path.join(root, 'node_modules'), path.join(source, 'node_modules'), 'junction')

    // Leftovers of an earlier build: they must not reach the tarball.
    mkdirSync(path.join(source, 'dist'))
    writeFileSync(path.join(source, 'dist', 'index.js'), STALE)
    writeFileSync(path.join(source, 'dist', 'stale.js'), STALE)

    execFileSync('pnpm', ['pack', '--pack-destination', out], { cwd: source, stdio: 'pipe' })

    const [file] = readdirSync(out).filter((name) => name.endsWith('.tgz'))
    expect(file, 'pnpm pack did not write a tarball').toBeDefined()
    tarball = path.join(out, file ?? '')
  }, 120_000)

  afterAll(() => {
    if (workDir) rmSync(workDir, { recursive: true, force: true })
  })

  it('points package.json at files in dist/', () => {
    expect(targets.length).toBeGreaterThan(0)
    for (const target of targets) expect(target.startsWith('./dist/')).toBe(true)
  })

  it('contains every file that package.json points to', () => {
    const files = tarList(['-tzf', tarball]).split('\n')
    for (const target of targets) {
      expect(files, `${target} is missing from the tarball`).toContain(`package/${target.slice(2)}`)
    }
  })

  it('ships a dist/ built from the current src/, not the one left behind', () => {
    const files = tarList(['-tzf', tarball]).split('\n')
    expect(files).not.toContain('package/dist/stale.js')

    const entry = tarList(['-xzOf', tarball, 'package/dist/index.js'])
    expect(entry).not.toContain(STALE)
  })
})
