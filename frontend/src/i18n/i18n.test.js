import { ar } from './ar.js'
import { en } from './en.js'
import { fr } from './fr.js'
import { fmt } from './index.jsx'

// Every key path, with array lengths, so a missing or extra label fails the test.
const shape = (o, p = '') => Object.entries(o).flatMap(([k, v]) => {
  const path = `${p}.${k}`
  if (Array.isArray(v)) return [`${path}[${v.length}]`]
  return v && typeof v === 'object' ? shape(v, path) : [path]
}).sort()

test('fr, en and ar have exactly the same keys', () => {
  expect(shape(en)).toEqual(shape(fr))
  expect(shape(ar)).toEqual(shape(fr))
})

test('placeholders are kept in every language', () => {
  const holes = (o) => JSON.stringify(o).match(/\{\w+\}/g)?.sort()
  expect(holes(en)).toEqual(holes(fr))
  expect(holes(ar)).toEqual(holes(fr))
})

test('fmt fills placeholders', () => {
  expect(fmt('Bonjour, {name}', { name: 'Sami' })).toBe('Bonjour, Sami')
})
