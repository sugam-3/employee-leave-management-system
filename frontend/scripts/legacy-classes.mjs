// Finds (and optionally rewrites) the old Tailwind class names that Phase 2's compatibility bridge still maps.
//
//   node scripts/legacy-classes.mjs          report only, changes nothing
//   node scripts/legacy-classes.mjs --fix    also rewrite every class that has an exact equivalent
//
// The rewrites are exact: the new name renders the same colour as the old name does today (in both themes),
// so --fix should not change how anything looks. Anything that needs a human decision is only reported.
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'

const ROOT = process.cwd()
const SRC = join(ROOT, 'src')
const FIX = process.argv.includes('--fix')

// ---- exact equivalents -------------------------------------------------------------------------
const SHADES = {
  slate: { 50: 'surface-subtle', 100: 'surface-2', 200: 'line', 300: 'line-input', 400: 'fg-3', 500: 'fg-2', 600: 'fg-2', 700: 'fg', 800: 'fg', 900: 'fg', 950: 'fg' },
  blue: { 50: 'surface-2', 100: 'surface-2', 200: 'line', 300: 'line', 400: 'fg-3', 500: 'fg-3', 600: 'fg-2', 700: 'fg', 800: 'fg', 900: 'fg' },
  green: { 50: 'success-bg', 100: 'success-bg', 200: 'success-line', 300: 'success-line', 500: 'success-dot', 600: 'success-solid', 700: 'success-fg', 800: 'success-fg' },
  amber: { 50: 'warning-bg', 100: 'warning-bg', 200: 'warning-line', 300: 'warning-line', 500: 'warning-dot', 600: 'warning-solid', 700: 'warning-fg', 800: 'warning-fg', 900: 'warning-fg' },
  red: { 50: 'danger-bg', 100: 'danger-bg', 200: 'danger-line', 300: 'danger-line', 400: 'danger-dot', 500: 'danger-dot', 600: 'danger-solid', 700: 'danger-fg', 800: 'danger-fg' },
}

const VARIANTS = String.raw`((?:[\w\[\]&>.-]+:)*)`
const NOT_IN_WORD = String.raw`(?<![\w-])`
const END = String.raw`(?![\w-])`
const UTILITY = String.raw`(bg|text|border(?:-[trblxy])?|divide|ring|outline|fill|stroke|placeholder|from|via|to|decoration|caret|accent)`
const OPACITY = String.raw`(\/\d{1,3})?`

const paletteRe = new RegExp(`${NOT_IN_WORD}${VARIANTS}${UTILITY}-(slate|blue|green|amber|red)-(\\d{2,3})${OPACITY}${END}`, 'g')
const whiteRe = new RegExp(`${NOT_IN_WORD}${VARIANTS}(bg|border(?:-[trblxy])?|ring|divide|from|via|to|fill|stroke)-white${OPACITY}${END}`, 'g')
const primaryRe = new RegExp(`${NOT_IN_WORD}${VARIANTS}(text|border(?:-[trblxy])?|ring|outline|fill|stroke|decoration|caret|placeholder|accent)-primary${OPACITY}${END}`, 'g')

// ---- needs a decision: reported only -----------------------------------------------------------
const REPORT_ONLY = [
  { name: 'text-white', note: 'On an orange or red fill use text-on-accent', re: new RegExp(`${NOT_IN_WORD}${VARIANTS}text-white${OPACITY}${END}`, 'g') },
  { name: 'bg-primary', note: 'A button-like fill: use bg-accent with text-on-accent (hover:bg-accent-hover)', re: new RegExp(`${NOT_IN_WORD}${VARIANTS}bg-primary${OPACITY}${END}`, 'g') },
  { name: 'primary-dark', note: 'Use hover:bg-accent-hover', re: new RegExp(`${NOT_IN_WORD}${VARIANTS}[a-z]+-primary-dark${END}`, 'g') },
  { name: 'font-display', note: 'Same font as everything now: delete it', re: new RegExp(`${NOT_IN_WORD}${VARIANTS}font-display${END}`, 'g') },
  {
    name: 'other palette colour',
    note: 'Not covered by the bridge or the tokens: pick a token (see docs/design-system.md)',
    re: new RegExp(
      `${NOT_IN_WORD}${VARIANTS}${UTILITY}-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\\d{2,3}${OPACITY}${END}`,
      'g',
    ),
    // a palette class counts as "other" only when it has no exact equivalent
    only: (match) => {
      const found = match.match(/-(slate|blue|green|amber|red)-(\d{2,3})/)
      return !(found && SHADES[found[1]][found[2]])
    },
  },
  { name: 'hex colour', note: 'Use a token (CSS variable) instead of a fixed colour', re: /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g },
]

function* files(directory) {
  for (const name of readdirSync(directory)) {
    const path = join(directory, name)
    if (statSync(path).isDirectory()) yield* files(path)
    else if (/\.(jsx?|html)$/.test(name)) yield path
  }
}

function rewrite(text) {
  let count = 0
  let out = text.replace(paletteRe, (match, variants, utility, color, shade, opacity = '') => {
    const token = SHADES[color][shade]
    if (!token) return match
    count += 1
    return `${variants}${utility}-${token}${opacity}`
  })
  out = out.replace(whiteRe, (match, variants, utility, opacity = '') => {
    count += 1
    return `${variants}${utility}-card${opacity}`
  })
  out = out.replace(primaryRe, (match, variants, utility, opacity = '') => {
    count += 1
    return `${variants}${utility}-accent-ink${opacity}`
  })
  return { out, count }
}

const report = new Map() // label -> [{ file, line, text }]
let totalFixed = 0
const filesChanged = []

for (const path of files(SRC)) {
  const rel = relative(ROOT, path).replaceAll('\\', '/')
  if (rel === 'src/index.css') continue
  let text = readFileSync(path, 'utf8')

  const { out, count } = rewrite(text)
  if (count > 0) {
    totalFixed += count
    filesChanged.push(`${rel} (${count})`)
    if (FIX) {
      writeFileSync(path, out)
      text = out
    }
  }

  text.split('\n').forEach((lineText, index) => {
    for (const rule of REPORT_ONLY) {
      for (const match of lineText.matchAll(rule.re)) {
        if (rule.only && !rule.only(match[0])) continue
        if (!report.has(rule.name)) report.set(rule.name, [])
        report.get(rule.name).push({ file: rel, line: index + 1, text: match[0] })
      }
    }
  })
}

console.log(
  FIX
    ? `Rewrote ${totalFixed} class name(s) in ${filesChanged.length} file(s):`
    : `Safe to rewrite with --fix: ${totalFixed} class name(s) in ${filesChanged.length} file(s):`,
)
filesChanged.forEach((entry) => console.log(`  ${entry}`))

console.log('\nNeeds a decision (not changed):')
if (report.size === 0) console.log('  nothing')
for (const rule of REPORT_ONLY) {
  const hits = report.get(rule.name)
  if (!hits) continue
  console.log(`\n  ${rule.name}: ${hits.length} place(s). ${rule.note}`)
  hits.forEach((hit) => console.log(`    ${hit.file}:${hit.line}  ${hit.text}`))
}
// `--check` makes the script fail (exit code 1) if anything old is found, so it can run in CI
if (process.argv.includes('--check') && (totalFixed > 0 || report.size > 0)) process.exit(1)