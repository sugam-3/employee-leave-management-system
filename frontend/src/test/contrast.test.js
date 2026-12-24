// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// Reads the real colour tokens from index.css and checks the WCAG contrast of every pairing the app relies on,
// in both themes. If someone changes a colour and makes something hard to read, this fails.
const css = readFileSync(new URL('../index.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

function parseBlock(startPattern) {
  const start = css.search(startPattern)
  if (start === -1) throw new Error(`Block not found: ${startPattern}`)
  const open = css.indexOf('{', start)
  const close = css.indexOf('}', open)
  const tokens = {}
  for (const match of css.slice(open + 1, close).matchAll(/--([\w-]+):\s*([^;]+);/g)) tokens[match[1]] = match[2].trim()
  return tokens
}

const brand = parseBlock(/:root\s*\{\s*--brand/)
const THEMES = {
  light: parseBlock(/:root,\s*\[data-theme="light"\]\s*\{/),
  dark: parseBlock(/\[data-theme="dark"\]\s*\{/),
}

function resolve(tokens, name) {
  const value = tokens[name]
  if (value === undefined) throw new Error(`Missing token --${name}`)
  const reference = value.match(/^var\(--([\w-]+)\)$/)
  return reference ? (brand[reference[1]] ?? resolve(tokens, reference[1])) : value
}

const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

const contrast = (a, b) => {
  const [lighter, darker] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (lighter + 0.05) / (darker + 0.05)
}

const TEXT = 4.5 // WCAG AA for text
const GRAPHIC = 3 // WCAG AA for icons, chart colours and the edges of controls

const PAIRS = [
  ['fg', 'bg', TEXT], ['fg', 'card', TEXT], ['fg-2', 'bg', TEXT], ['fg-2', 'card', TEXT],
  ['fg-2', 'surface-2', TEXT], ['fg-2', 'surface-subtle', TEXT], ['fg-2', 'accent-soft', TEXT],
  ['fg', 'accent-soft', TEXT], ['placeholder', 'card', TEXT],
  ['accent-ink', 'bg', TEXT], ['accent-ink', 'card', TEXT],
  ['on-accent', 'accent', TEXT], ['on-accent', 'accent-hover', TEXT], ['on-accent', 'danger-solid', TEXT],
  ['success-fg', 'success-bg', TEXT], ['warning-fg', 'warning-bg', TEXT],
  ['danger-fg', 'danger-bg', TEXT], ['neutral-fg', 'neutral-bg', TEXT], ['danger-fg', 'card', TEXT],
  ['sidebar-fg', 'sidebar', TEXT], ['sidebar-muted', 'sidebar', TEXT],
  ['sidebar-strong', 'sidebar-active', TEXT], ['sidebar-strong', 'sidebar-hover', TEXT],
  ['accent-mark', 'sidebar', GRAPHIC], ['accent-mark', 'bg', GRAPHIC], ['line-input', 'card', GRAPHIC],
  ['success-dot', 'card', GRAPHIC], ['warning-dot', 'card', GRAPHIC], ['danger-dot', 'card', GRAPHIC],
  ...[1, 2, 3, 4, 5, 6, 7, 8].flatMap((n) => [
    [`data-${n}-ink`, `data-${n}-soft`, TEXT],
    [`data-${n}`, 'card', GRAPHIC],
  ]),
]

describe('colour contrast', () => {
  it.each(Object.keys(THEMES))('meets WCAG AA in the %s theme', (name) => {
    const failures = []
    for (const [foreground, background, needed] of PAIRS) {
      const ratio = contrast(resolve(THEMES[name], foreground), resolve(THEMES[name], background))
      if (ratio < needed) failures.push(`${foreground} on ${background}: ${ratio.toFixed(2)} (needs ${needed})`)
    }
    expect(failures).toEqual([])
  })
})