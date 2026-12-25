/* The small, real machinery behind the lessons. Everything here is honest but tiny:
   a word model that counts, a tokenizer that merges, a search that scores, and some sums. */

/** Repeatable random numbers, so a run can be replayed. */
export function rng(seed: number) {
  let a = seed >>> 0
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

/* ---------- a language model that counts words ---------- */
export type Choice = { w: string; p: number }
export const words = (s: string) => s.toLowerCase().match(/[\p{L}\p{M}\p{N}’'-]+|[.,!?]/gu) ?? []
export const join = (ws: string[]) => ws.join(' ').replace(/ ([.,!?])/g, '$1').replace(/(^|[.!?] )(\p{L})/gu, (_, a, b) => a + b.toUpperCase())
const WEIGHT = [1, 8, 30, 80] // a longer match in the training text counts for much more

export class WordModel {
  counts: Map<string, Map<string, number>>[] = [new Map(), new Map(), new Map(), new Map()]
  vocab = new Set<string>()
  total = 0
  constructor(text = '') { this.train(text) }
  train(text: string, times = 1) {
    const ws = ['.', ...words(text)]
    for (let i = 1; i < ws.length; i++) {
      this.vocab.add(ws[i]); this.total += times
      for (let n = 0; n <= 3 && n <= i; n++) {
        const k = ws.slice(i - n, i).join(' ')
        let m = this.counts[n].get(k); if (!m) this.counts[n].set(k, m = new Map())
        m.set(ws[i], (m.get(ws[i]) ?? 0) + times)
      }
    }
  }
  /** How many of the last words it has seen in this order before (0 to look). */
  known(context: string[], look = 3) {
    const c = ['.', ...context]
    for (let n = Math.min(look, c.length); n > 0; n--) if (this.counts[n].has(c.slice(-n).join(' '))) return n
    return 0
  }
  /** The chance of every possible next word, best first. */
  next(context: string[], look = 3): Choice[] {
    const c = ['.', ...context], out = new Map<string, number>()
    let sum = 0
    for (let n = 0; n <= Math.min(look, c.length); n++) {
      const m = this.counts[n].get(n ? c.slice(-n).join(' ') : ''); if (!m) continue
      const all = [...m.values()].reduce((a, b) => a + b, 0)
      for (const [w, k] of m) out.set(w, (out.get(w) ?? 0) + WEIGHT[n] * k / all)
      sum += WEIGHT[n]
    }
    return [...out].map(([w, p]) => ({ w, p: p / sum })).sort((a, b) => b.p - a.p || (a.w < b.w ? -1 : 1))
  }
}
/** Temperature sharpens (below 1) or flattens (above 1) the chances. 0 keeps only the best. */
export function shape(list: Choice[], temperature = 1, topP = 1): Choice[] {
  if (!list.length) return []
  const s = [...list].sort((a, b) => b.p - a.p)
  if (temperature <= 0) return s.map((c, i) => ({ w: c.w, p: i ? 0 : 1 }))
  const top = s[0].p
  let r = s.map(c => ({ w: c.w, p: (c.p / top) ** (1 / temperature) }))
  const norm = (l: Choice[]) => { const t = l.reduce((a, c) => a + c.p, 0); return l.map(c => ({ w: c.w, p: c.p / t })) }
  r = norm(r)
  if (topP < 1) { let acc = 0, cut = false; r = norm(r.map(c => { const keep = !cut; acc += c.p; if (acc >= topP - 1e-9) cut = true; return { w: c.w, p: keep ? c.p : 0 } })) }
  return r
}
export function pick(list: Choice[], random: () => number): string {
  let r = random(); for (const c of list) { r -= c.p; if (r < 0) return c.w }
  return list.find(c => c.p > 0)?.w ?? ''
}
/** The longest run of words in `made` that also stands, word for word, in the training text. */
export function longestCopy(made: string[], text: string): string[] {
  const t = ' ' + words(text).join(' ') + ' '
  let best: string[] = []
  for (let i = 0; i < made.length; i++) for (let j = i + best.length + 1; j <= made.length; j++) { if (t.includes(' ' + made.slice(i, j).join(' ') + ' ')) best = made.slice(i, j); else break }
  return best
}

/* ---------- a tokenizer (byte pair encoding, on characters) ---------- */
const chunks = (s: string) => s.match(/ ?[^\s]+|\s/gu) ?? []
export type Merge = [string, string]
export function learnMerges(text: string, max: number): Merge[] {
  const count = new Map<string, number>()
  for (const c of chunks(text)) count.set(c, (count.get(c) ?? 0) + 1)
  const parts = [...count].map(([w, n]) => ({ s: Array.from(w), n })), out: Merge[] = []
  while (out.length < max) {
    const pairs = new Map<string, number>()
    for (const { s, n } of parts) for (let i = 1; i < s.length; i++) { const k = s[i - 1] + '\u0000' + s[i]; pairs.set(k, (pairs.get(k) ?? 0) + n) }
    let best = '', top = 1
    for (const [k, n] of pairs) if (n > top) { best = k; top = n }
    if (!best) break
    const [a, b] = best.split('\u0000'); out.push([a, b])
    for (const p of parts) p.s = merge(p.s, a, b)
  }
  return out
}
function merge(s: string[], a: string, b: string) {
  const r: string[] = []
  for (let i = 0; i < s.length; i++) if (s[i] === a && s[i + 1] === b) { r.push(a + b); i++ } else r.push(s[i])
  return r
}
export function encode(text: string, merges: Merge[]): string[] {
  const seen = new Map<string, string[]>()
  return chunks(text).flatMap(c => {
    let s = seen.get(c)
    if (!s) { s = Array.from(c); for (const [a, b] of merges) if (s.length > 1) s = merge(s, a, b); seen.set(c, s) }
    return s
  })
}

/* ---------- search ---------- */
export type Doc = { id: string; title: string; text: string }
const STOP = new Set('a an and are as at be but by can do does for from how i if in is it my of on or our the this to was we what when where which will with you your me get have has so not'.split(' '))
const stem = (w: string) => w.length > 4 ? w.replace(/(ing|ies|es|ed|s)$/, '') : w.replace(/s$/, '')
const terms = (s: string) => words(s).filter(w => /[\p{L}\p{N}]/u.test(w) && !STOP.has(w)).map(stem)
/** Scores documents by shared words. Rare words count for more. */
export function keywordSearch(docs: Doc[], q: string): { doc: Doc; score: number; hits: string[] }[] {
  const bags = docs.map(d => terms(d.title + ' ' + d.text)), qs = [...new Set(terms(q))]
  return docs.map((doc, i) => {
    let score = 0; const hits: string[] = []
    for (const t of qs) { const tf = bags[i].filter(x => x === t).length; if (!tf) continue
      hits.push(t); score += Math.log(1 + docs.length / bags.filter(b => b.includes(t)).length) * tf / (tf + 1) }
    return { doc, score, hits }
  }).sort((a, b) => b.score - a.score || docs.indexOf(a.doc) - docs.indexOf(b.doc))
}
/** Hand-made stand-in for embeddings: each word points to a few ideas. A real model learns thousands of such directions. */
const IDEAS: Record<string, string[]> = {
  returning: 'return back refund money unhappy regret changed mind unwanted dislike'.split(' '),
  broken: 'broken repair faulty flicker crack smashed defect dead stopped damaged warranty guarantee'.split(' '),
  shipping: 'ship delivery deliver arrive parcel post courier late wait track tracking long'.split(' '),
  abroad: 'abroad country countries customs europe germany norway international border overseas'.split(' '),
  paying: 'pay payment card invoice bank paypal instalment price cost'.split(' '),
  cleaning: 'clean polish dust cloth wash dirty stain shine care tarnish'.split(' '),
  light: 'bulb watt led dim dimmer bright socket e27 warm light'.split(' '),
  hours: 'open opening hour close closed sunday visit street address'.split(' '),
}
const IDEA_KEYS = Object.keys(IDEAS), LOOKUP = new Map(IDEA_KEYS.flatMap(k => IDEAS[k].map(w => [stem(w), k] as const)))
export const ideas = (s: string) => { const v = IDEA_KEYS.map(() => 0); for (const t of terms(s)) { const k = LOOKUP.get(t); if (k) v[IDEA_KEYS.indexOf(k)]++ } return v }
export const cosine = (a: number[], b: number[]) => { let d = 0, x = 0, y = 0; a.forEach((n, i) => { d += n * b[i]; x += n * n; y += b[i] * b[i] }); return x && y ? d / Math.sqrt(x * y) : 0 }
export function meaningSearch(docs: Doc[], q: string) {
  const v = ideas(q)
  return docs.map(doc => ({ doc, score: cosine(v, ideas(doc.title + ' ' + doc.text)), hits: IDEA_KEYS.filter((_, i) => v[i] && ideas(doc.title + ' ' + doc.text)[i]) })).sort((a, b) => b.score - a.score || docs.indexOf(a.doc) - docs.indexOf(b.doc))
}

/* ---------- money ---------- */
/** US dollars per million tokens. */
export type Price = { input: number; output: number; read: number; write: number }
export type Usage = { input: number; output: number; read?: number; write?: number }
export const cost = (p: Price, u: Usage) => (u.input * p.input + u.output * p.output + (u.read ?? 0) * p.read + (u.write ?? 0) * p.write) / 1e6

/* ---------- prompt caching ---------- */
export type Block = { id: string; tokens: number; key: string }
/** The cache only helps from the start up to the first difference. */
export function samePrefix(before: Block[], now: Block[]) {
  let n = 0; while (n < now.length && before[n] && before[n].id === now[n].id && before[n].key === now[n].key) n++
  return n
}

/* ---------- context window ---------- */
export type Msg = { id: number; who: 'user' | 'model' | 'note'; text: string; tokens: number }
export type Plan = 'all' | 'drop' | 'summary'
export const sum = (l: { tokens: number }[]) => l.reduce((a, m) => a + m.tokens, 0)
/** What is really sent, given a window. `keep` is the number of newest messages a summary leaves untouched. */
export function fit(history: Msg[], limit: number, plan: Plan, keep = 3): { sent: Msg[]; gone: Msg[]; ok: boolean } {
  if (sum(history) <= limit) return { sent: history, gone: [], ok: true }
  if (plan === 'all') return { sent: history, gone: [], ok: false }
  if (plan === 'drop') { let i = 0; while (i < history.length - 1 && sum(history.slice(i)) > limit) i++; const sent = history.slice(i); return { sent, gone: history.slice(0, i), ok: sum(sent) <= limit } }
  const cut = Math.max(0, history.length - keep), gone = history.slice(0, cut)
  const note: Msg = { id: -1, who: 'note', text: 'Summary of the earlier messages', tokens: Math.max(20, Math.round(sum(gone) * .15)) }
  const sent = [note, ...history.slice(cut)]
  return { sent, gone, ok: sum(sent) <= limit }
}

/* ---------- answers your code can use ---------- */
export type Field = { name: string; type: 'string' | 'number'; oneOf?: string[] }
/** Takes the first {...} out of a chatty reply. */
export function findJson(reply: string): string | null {
  const a = reply.indexOf('{'); if (a < 0) return null
  let depth = 0, str = false
  for (let i = a; i < reply.length; i++) {
    const c = reply[i]
    if (str) { if (c === '\\') i++; else if (c === '"') str = false; continue }
    if (c === '"') str = true; else if (c === '{') depth++; else if (c === '}' && !--depth) return reply.slice(a, i + 1)
  }
  return null
}
export function parse(s: string | null): { ok: true; value: unknown } | { ok: false; why: string } {
  if (s === null) return { ok: false, why: 'No complete {...} in the reply' }
  try { return { ok: true, value: JSON.parse(s) } } catch (e) { return { ok: false, why: (e as Error).message } }
}
export function checkShape(v: unknown, fields: Field[]): string[] {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return ['It is not an object']
  const o = v as Record<string, unknown>
  return fields.flatMap(f => !(f.name in o) ? [`“${f.name}” is missing`] : typeof o[f.name] !== f.type ? [`“${f.name}” should be a ${f.type}, but is a ${o[f.name] === null ? 'null' : typeof o[f.name]}`] : f.oneOf && !f.oneOf.includes(o[f.name] as string) ? [`“${f.name}” must be one of: ${f.oneOf.join(', ')}`] : [])
}

/* ---------- retries ---------- */
/** Waiting time before try n (1, 2, 3...), in ms. Doubles, has a ceiling, and a random part so clients spread out. */
export const backoff = (n: number, random: () => number, base = 500, max = 8000) => { const w = Math.min(max, base * 2 ** (n - 1)); return Math.round(w / 2 + random() * w / 2) }
