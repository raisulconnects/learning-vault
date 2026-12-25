import test from 'node:test'
import assert from 'node:assert/strict'
import { WordModel, backoff, checkShape, cosine, cost, encode, findJson, fit, ideas, join, keywordSearch, learnMerges, longestCopy, meaningSearch, parse, pick, rng, samePrefix, shape, words, type Msg } from '../src/engine/tiny.ts'
import { CAPITALS, ENGLISH, POLICY, PRICES, SHOP } from '../src/engine/texts.ts'

const total = (l: { p: number }[]) => l.reduce((a, c) => a + c.p, 0)
const near = (a: number, b: number, e = 1e-9) => assert.ok(Math.abs(a - b) < e, `${a} is not ${b}`)

test('word model: chances add up to 1 and longer context wins', () => {
  const m = new WordModel(SHOP)
  for (const c of [[], ['the'], ['the', 'brass'], ['never', 'seen', 'this']]) near(total(m.next(c)), 1)
  assert.equal(m.next(words('the lamp is made'))[0].w, 'of')
  assert.equal(m.known(words('lamp is made')), 3)
  assert.equal(m.known(['zebra']), 0)
  assert.ok(m.next(words('the cat')).length > 50, 'every known word keeps a small chance')
})
test('word model invents an answer for a country it never saw', () => {
  const m = new WordModel(CAPITALS), best = (s: string) => m.next(words(s))[0].w
  assert.equal(best('the capital of france is'), 'paris')
  assert.equal(best('the capital of kenya is'), 'nairobi')
  const cities = ['paris', 'rome', 'madrid', 'tokyo', 'cairo', 'nairobi', 'lima', 'sydney', 'canberra']
  assert.ok(cities.includes(best('the capital of atlantis is')))
  assert.equal(m.known(words('the capital of atlantis is')), 1)
  assert.equal(best('the capital of australia is'), 'sydney', 'the popular answer beats the right one')
  m.train('the capital of australia is canberra. ', 40)
  assert.equal(best('the capital of australia is'), 'canberra')
})
test('temperature and top-p', () => {
  const l = [{ w: 'a', p: .6 }, { w: 'b', p: .3 }, { w: 'c', p: .1 }]
  assert.deepEqual(shape(l, 0).map(c => c.p), [1, 0, 0])
  shape(l, 1).forEach((c, i) => near(c.p, l[i].p))
  assert.ok(shape(l, .5)[0].p > .6); assert.ok(shape(l, 2)[0].p < .6)
  for (const t of [.1, .7, 2]) near(total(shape(l, t)), 1)
  assert.deepEqual(shape(l, 1, .8).map(c => c.p > 0), [true, true, false]); near(total(shape(l, 1, .8)), 1)
  assert.deepEqual(shape(l, 1, .6).map(c => c.p > 0), [true, false, false])
  assert.deepEqual(shape([], 1), [])
})
test('picking follows the chances and can be repeated', () => {
  const l = [{ w: 'a', p: .7 }, { w: 'b', p: .3 }], r = rng(1); let a = 0
  for (let i = 0; i < 4000; i++) if (pick(l, r) === 'a') a++
  assert.ok(Math.abs(a / 4000 - .7) < .03, String(a / 4000))
  const run = (s: number) => { const r = rng(s); return Array.from({ length: 5 }, () => pick(l, r)).join('') + r() }
  assert.equal(run(7), run(7)); assert.notEqual(run(7), run(8))
  assert.equal(pick([{ w: 'x', p: 1 }, { w: 'y', p: 0 }], () => .9999999), 'x')
})
test('words, join and copied runs', () => {
  assert.deepEqual(words('The lamp, please!'), ['the', 'lamp', ',', 'please', '!'])
  assert.equal(join(['the', 'lamp', '.', 'it', 'works', '.']), 'The lamp. It works.')
  assert.deepEqual(longestCopy(words('big the cat sat down'), 'a cat. the cat sat. up'), ['the', 'cat', 'sat'])
  assert.deepEqual(longestCopy(['at'], 'the cat'), [])
  assert.equal(words('বাতি').length, 1)
})
test('tokenizer: nothing is lost, common words become one piece', () => {
  const m = learnMerges(ENGLISH, 420), n = (s: string) => encode(s, m).length
  for (const s of ['the people read tokens', ' two  spaces\nand a line', 'Straßenlaterne 🙂 বাতি', '']) assert.equal(encode(s, m).join(''), s)
  assert.equal(n(' the'), 1); assert.equal(n(' people'), 1)
  assert.ok(n(' unbelievableness') > 3)
  assert.ok(n('the lamp is for the people') < n('die Lampe ist für die Leute'))
  assert.deepEqual(encode('aaab', learnMerges('aa aa aa', 5)).join(''), 'aaab')
  assert.deepEqual(learnMerges('ab ab', 0), [])
})
test('search: shared words against shared meaning', () => {
  const k = (q: string) => keywordSearch(POLICY, q), m = (q: string) => meaningSearch(POLICY, q)
  assert.equal(k('How do I return a lamp?')[0].doc.id, 'returns')
  assert.equal(k('I changed my mind about it')[0].score, 0)
  assert.equal(m('I changed my mind about it')[0].doc.id, 'returns')
  assert.equal(m('My lamp is dead')[0].doc.id, 'warranty')
  assert.equal(k('Which E27 bulb?')[0].doc.id, 'bulbs')
  assert.equal(m('zzz')[0].score, 0)
  near(cosine([1, 0], [0, 1]), 0); near(cosine([2, 0], [5, 0]), 1); assert.equal(cosine([0], [0]), 0)
  assert.equal(ideas('refund').reduce((a, b) => a + b), 1)
})
test('cost', () => {
  near(cost(PRICES.large, { input: 50_000, output: 15_000 }), .5)
  near(cost(PRICES.large, { input: 10_000, output: 15_000, read: 40_000 }), .348) // the worked example on the pricing page, without the session fee
  for (const p of Object.values(PRICES)) near(p.write, p.input * 1.25)
})
test('cache: only the unchanged beginning counts', () => {
  const b = (...k: string[]) => k.map(x => ({ id: x[0], tokens: 10, key: x }))
  assert.equal(samePrefix(b('a1', 'b1', 'c1'), b('a1', 'b1', 'c2')), 2)
  assert.equal(samePrefix(b('a1', 'b1', 'c1'), b('a2', 'b1', 'c1')), 0)
  assert.equal(samePrefix([], b('a1')), 0); assert.equal(samePrefix(b('a1'), b('a1', 'b1')), 1)
})
test('context window', () => {
  const h: Msg[] = Array.from({ length: 10 }, (_, i) => ({ id: i, who: i % 2 ? 'model' : 'user', text: '', tokens: 100 }))
  assert.equal(fit(h, 1000, 'all').ok, true); assert.equal(fit(h, 999, 'all').ok, false)
  const d = fit(h, 450, 'drop'); assert.deepEqual([d.sent.length, d.gone.length, d.ok], [4, 6, true])
  const s = fit(h, 450, 'summary'); assert.deepEqual([s.sent.length, s.gone.length, s.ok, s.sent[0].tokens], [4, 7, true, 105])
  assert.equal(fit([h[0]], 50, 'drop').ok, false)
})
test('reading JSON from a reply', () => {
  const F = [{ name: 'item', type: 'string' }, { name: 'price', type: 'number' }, { name: 'size', type: 'string', oneOf: ['small', 'large'] }] as const
  const f = F.map(x => ({ ...x, oneOf: 'oneOf' in x ? [...x.oneOf] : undefined }))
  assert.equal(findJson('Sure! {"a":{"b":"}"}} Bye'), '{"a":{"b":"}"}}'); assert.equal(findJson('{"a":'), null); assert.equal(findJson('no'), null)
  assert.equal(parse('Sure! {}').ok, false); assert.equal(parse(null).ok, false)
  assert.deepEqual(checkShape({ item: 'x', price: 4, size: 'small' }, f), [])
  assert.equal(checkShape({ item: 'x', price: '4', size: 'huge' }, f).length, 2)
  assert.match(checkShape({ price: null, size: 'small', item: '' }, f)[0], /null/); assert.equal(checkShape([], f).length, 1)
})
test('backoff grows, has a ceiling and a random part', () => {
  assert.deepEqual([1, 2, 3, 9].map(n => backoff(n, () => 1)), [500, 1000, 2000, 8000])
  assert.equal(backoff(2, () => 0), 500)
})
