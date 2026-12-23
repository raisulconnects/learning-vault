/* A small in-memory Redis for teaching. Same command names, same replies,
   same error text for the commands it knows. It runs entirely in the page. */

export type Reply =
  | { t: 'status' | 'err' | 'bulk'; v: string }
  | { t: 'int'; v: number }
  | { t: 'nil' }
  | { t: 'arr'; v: Reply[] }

export type StreamEntry = { id: string; fields: [string, string][] }
export type Value =
  | { type: 'string'; v: string }
  | { type: 'hash'; v: Map<string, string> }
  | { type: 'list'; v: string[] }
  | { type: 'set'; v: Set<string> }
  | { type: 'zset'; v: Map<string, number> }
  | { type: 'stream'; v: StreamEntry[] }
type Kind = Value['type']
type Entry = { val: Value; expiresAt: number | null }

class RedisError extends Error {}
const fail = (m: string): never => { throw new RedisError(m) }
const WRONG = 'WRONGTYPE Operation against a key holding the wrong kind of value'
const NOTINT = 'ERR value is not an integer or out of range'
const SYNTAX = 'ERR syntax error'

const ok: Reply = { t: 'status', v: 'OK' }
const nil: Reply = { t: 'nil' }
const int = (v: number): Reply => ({ t: 'int', v })
const bulk = (v: string): Reply => ({ t: 'bulk', v })
const arr = (v: string[]): Reply => ({ t: 'arr', v: v.map(bulk) })
const toInt = (s: string) => (/^-?\d+$/.test(s) ? Number(s) : (fail(NOTINT) as never))
const toFloat = (s: string) => {
  if (/^[+-]?inf$/i.test(s)) return s[0] === '-' ? -Infinity : Infinity
  const n = Number(s)
  return s.trim() === '' || Number.isNaN(n) ? (fail('ERR value is not a valid float') as never) : n
}

/** Split a command line the way redis-cli does, honouring quotes. */
export function tokenize(line: string): string[] {
  const out: string[] = []
  let cur = '', quote = '', started = false
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (quote) {
      if (c === '\\' && quote === '"' && i + 1 < line.length) cur += line[++i]
      else if (c === quote) quote = ''
      else cur += c
    } else if (c === '"' || c === "'") { quote = c; started = true }
    else if (/\s/.test(c)) { if (started) out.push(cur); cur = ''; started = false }
    else { cur += c; started = true }
  }
  if (quote) throw new Error('Unbalanced quotes')
  if (started) out.push(cur)
  return out
}

/** Print a reply the way redis-cli does. */
export function format(r: Reply, pad = ''): string {
  switch (r.t) {
    case 'status': return r.v
    case 'err': return `(error) ${r.v}`
    case 'int': return `(integer) ${r.v}`
    case 'nil': return '(nil)'
    case 'bulk': return JSON.stringify(r.v)
    case 'arr': {
      if (!r.v.length) return '(empty array)'
      const w = String(r.v.length).length
      return r.v.map((x, i) => {
        const n = `${String(i + 1).padStart(w)}) `
        return (i ? pad : '') + n + format(x, pad + ' '.repeat(n.length))
      }).join('\n')
    }
  }
}

const glob = (p: string) =>
  new RegExp('^' + p.replace(/[.+^${}()|\\]/g, '\\$&').replace(/\*/g, '[\\s\\S]*').replace(/\?/g, '[\\s\\S]') + '$')

/** Inclusive range with negative indexes counted from the end. */
const range = <T,>(a: T[], from: number, to: number) => {
  const s = Math.max(0, from < 0 ? a.length + from : from)
  const e = to < 0 ? a.length + to : to
  return e < s ? [] : a.slice(s, e + 1)
}

export const sorted = (z: Map<string, number>) =>
  [...z].sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1))

export class MiniRedis {
  data = new Map<string, Entry>()
  private lastStream = { ms: 0, seq: 0 }
  private now: () => number
  constructor(now: () => number = Date.now) { this.now = now }

  private live(key: string) {
    const e = this.data.get(key)
    if (e && e.expiresAt !== null && e.expiresAt <= this.now()) { this.data.delete(key); return undefined }
    return e
  }
  private read<K extends Kind>(key: string, type: K): Extract<Value, { type: K }>['v'] | undefined {
    const e = this.live(key)
    if (!e) return undefined
    if (e.val.type !== type) fail(WRONG)
    return e.val.v as never
  }
  private open<K extends Kind>(key: string, type: K, make: () => unknown): Extract<Value, { type: K }>['v'] {
    const v = this.read(key, type)
    if (v !== undefined) return v as never
    const fresh = make()
    this.data.set(key, { val: { type, v: fresh } as Value, expiresAt: null })
    return fresh as never
  }
  /** Redis removes a collection as soon as its last member is gone. */
  private tidy(key: string) {
    const v = this.data.get(key)?.val
    if (!v || v.type === 'string' || v.type === 'stream') return
    if ((Array.isArray(v.v) ? v.v.length : v.v.size) === 0) this.data.delete(key)
  }
  private setKeepTtl(key: string, v: string) {
    this.data.set(key, { val: { type: 'string', v }, expiresAt: this.live(key)?.expiresAt ?? null })
  }
  ttlMs(key: string) { const e = this.live(key); return e?.expiresAt == null ? null : e.expiresAt - this.now() }
  entries() { return [...this.data.keys()].filter(k => this.live(k)).map(k => ({ key: k, val: this.data.get(k)!.val, ttl: this.ttlMs(k) })) }

  run(line: string): Reply {
    try { const a = tokenize(line); return a.length ? this.exec(a) : nil }
    catch (e) { return { t: 'err', v: (e as Error).message } }
  }

  exec(args: string[]): Reply {
    const name = args[0].toUpperCase()
    const a = args.slice(1)
    const spec = COMMANDS[name]
    try {
      if (!spec) fail(`ERR unknown command '${args[0]}'. This practice engine knows the common ones. Type HELP`)
      if (a.length < spec.min || (spec.max !== undefined && a.length > spec.max))
        fail(`ERR wrong number of arguments for '${name.toLowerCase()}' command`)
      return this.dispatch(name, a)
    } catch (e) {
      if (e instanceof RedisError) return { t: 'err', v: e.message }
      throw e
    }
  }

  private dispatch(name: string, a: string[]): Reply {
    const k = a[0]
    switch (name) {
      case 'PING': return a.length ? bulk(k) : { t: 'status', v: 'PONG' }
      case 'ECHO': return bulk(k)
      case 'HELP': return arr(Object.keys(COMMANDS).map(c => COMMANDS[c].usage))
      case 'DBSIZE': return int(this.entries().length)
      case 'FLUSHALL': this.data.clear(); return ok
      case 'KEYS': { const re = glob(k); return arr(this.entries().map(e => e.key).filter(x => re.test(x))) }
      case 'TYPE': return { t: 'status', v: this.live(k)?.val.type ?? 'none' }
      case 'EXISTS': return int(a.filter(x => this.live(x)).length)
      case 'DEL': case 'UNLINK': return int(a.filter(x => this.live(x) && this.data.delete(x)).length)
      case 'EXPIRE': {
        const s = toInt(a[1]), e = this.live(k)
        if (!e) return int(0)
        if (s <= 0) this.data.delete(k); else e.expiresAt = this.now() + s * 1000
        return int(1)
      }
      case 'TTL': { const e = this.live(k); return int(!e ? -2 : e.expiresAt === null ? -1 : Math.round((e.expiresAt - this.now()) / 1000)) }
      case 'PERSIST': { const e = this.live(k); if (!e || e.expiresAt === null) return int(0); e.expiresAt = null; return int(1) }

      case 'SET': {
        let exp: number | null = null, nx = false, xx = false, keep = false, get = false
        for (let i = 2; i < a.length; i++) {
          const o = a[i].toUpperCase()
          if (o === 'NX') nx = true
          else if (o === 'XX') xx = true
          else if (o === 'KEEPTTL') keep = true
          else if (o === 'GET') get = true
          else if ((o === 'EX' || o === 'PX') && i + 1 < a.length) {
            const n = toInt(a[++i])
            if (n <= 0) fail("ERR invalid expire time in 'set' command")
            exp = this.now() + n * (o === 'EX' ? 1000 : 1)
          } else fail(SYNTAX)
        }
        if ((nx && xx) || (keep && exp !== null)) fail(SYNTAX)
        const old = get ? this.read(k, 'string') : undefined
        const e = this.live(k)
        const blocked = (nx && e) || (xx && !e)
        if (!blocked) this.data.set(k, { val: { type: 'string', v: a[1] }, expiresAt: keep ? e?.expiresAt ?? null : exp })
        if (get) return old === undefined ? nil : bulk(old)
        return blocked ? nil : ok
      }
      case 'GET': { const v = this.read(k, 'string'); return v === undefined ? nil : bulk(v) }
      case 'MSET':
        if (a.length % 2) fail("ERR wrong number of arguments for 'mset' command")
        for (let i = 0; i < a.length; i += 2) this.data.set(a[i], { val: { type: 'string', v: a[i + 1] }, expiresAt: null })
        return ok
      case 'MGET': return { t: 'arr', v: a.map(x => { const e = this.live(x); return e?.val.type === 'string' ? bulk(e.val.v) : nil }) }
      case 'INCR': case 'DECR': case 'INCRBY': case 'DECRBY': {
        const by = (name.startsWith('DECR') ? -1 : 1) * (a[1] === undefined ? 1 : toInt(a[1]))
        const n = toInt(this.read(k, 'string') ?? '0') + by
        this.setKeepTtl(k, String(n))
        return int(n)
      }
      case 'APPEND': { const v = (this.read(k, 'string') ?? '') + a[1]; this.setKeepTtl(k, v); return int(new TextEncoder().encode(v).length) }

      case 'HSET': {
        if (a.length % 2 === 0) fail("ERR wrong number of arguments for 'hset' command")
        const h = this.open(k, 'hash', () => new Map())
        let n = 0
        for (let i = 1; i < a.length; i += 2) { if (!h.has(a[i])) n++; h.set(a[i], a[i + 1]) }
        return int(n)
      }
      case 'HGET': { const v = this.read(k, 'hash')?.get(a[1]); return v === undefined ? nil : bulk(v) }
      case 'HGETALL': return arr([...(this.read(k, 'hash') ?? [])].flat())
      case 'HDEL': { const h = this.read(k, 'hash'); const n = a.slice(1).filter(f => h?.delete(f)).length; this.tidy(k); return int(n) }
      case 'HINCRBY': {
        const by = toInt(a[2]), cur = this.read(k, 'hash')?.get(a[1]) ?? '0'
        if (!/^-?\d+$/.test(cur)) fail('ERR hash value is not an integer')
        this.open(k, 'hash', () => new Map()).set(a[1], String(Number(cur) + by))
        return int(Number(cur) + by)
      }

      case 'LPUSH': { const l = this.open(k, 'list', () => []); a.slice(1).forEach(x => l.unshift(x)); return int(l.length) }
      case 'RPUSH': return int(this.open(k, 'list', () => []).push(...a.slice(1)))
      case 'LPOP': case 'RPOP': {
        const l = this.read(k, 'list'), v = name === 'LPOP' ? l?.shift() : l?.pop()
        this.tidy(k)
        return v === undefined ? nil : bulk(v)
      }
      case 'LLEN': return int(this.read(k, 'list')?.length ?? 0)
      case 'LRANGE': return arr(range(this.read(k, 'list') ?? [], toInt(a[1]), toInt(a[2])))
      case 'LTRIM': {
        const l = this.read(k, 'list'), keep = range(l ?? [], toInt(a[1]), toInt(a[2]))
        l?.splice(0, l.length, ...keep); this.tidy(k)
        return ok
      }

      case 'SADD': { const s = this.open(k, 'set', () => new Set()); const n = s.size; a.slice(1).forEach(x => s.add(x)); return int(s.size - n) }
      case 'SREM': { const s = this.read(k, 'set'); const n = a.slice(1).filter(x => s?.delete(x)).length; this.tidy(k); return int(n) }
      case 'SMEMBERS': return arr([...(this.read(k, 'set') ?? [])])
      case 'SISMEMBER': return int(this.read(k, 'set')?.has(a[1]) ? 1 : 0)
      case 'SCARD': return int(this.read(k, 'set')?.size ?? 0)
      case 'SINTER': case 'SUNION': case 'SDIFF': {
        const [first, ...rest] = a.map(x => this.read(x, 'set') ?? new Set<string>())
        if (name === 'SUNION') return arr([...new Set([first, ...rest].flatMap(s => [...s]))])
        const want = name === 'SINTER'
        return arr([...first].filter(x => want ? rest.every(s => s.has(x)) : !rest.some(s => s.has(x))))
      }

      case 'ZADD': {
        if (a.length % 2 === 0) fail(SYNTAX)
        const pairs: [string, number][] = []
        for (let i = 1; i < a.length; i += 2) pairs.push([a[i + 1], toFloat(a[i])])
        const z = this.open(k, 'zset', () => new Map())
        let n = 0
        for (const [m, s] of pairs) { if (!z.has(m)) n++; z.set(m, s) }
        return int(n)
      }
      case 'ZINCRBY': {
        const by = toFloat(a[1]), z = this.open(k, 'zset', () => new Map()), n = (z.get(a[2]) ?? 0) + by
        z.set(a[2], n)
        return bulk(String(n))
      }
      case 'ZSCORE': { const s = this.read(k, 'zset')?.get(a[1]); return s === undefined ? nil : bulk(String(s)) }
      case 'ZREM': { const z = this.read(k, 'zset'); const n = a.slice(1).filter(x => z?.delete(x)).length; this.tidy(k); return int(n) }
      case 'ZCARD': return int(this.read(k, 'zset')?.size ?? 0)
      case 'ZRANK': case 'ZREVRANK': {
        const l = sorted(this.read(k, 'zset') ?? new Map())
        if (name === 'ZREVRANK') l.reverse()
        const i = l.findIndex(x => x[0] === a[1])
        return i < 0 ? nil : int(i)
      }
      case 'ZRANGE': case 'ZREVRANGE': {
        const opts = a.slice(3).map(x => x.toUpperCase())
        if (opts.some(o => o !== 'WITHSCORES' && !(o === 'REV' && name === 'ZRANGE'))) fail(SYNTAX)
        const l = sorted(this.read(k, 'zset') ?? new Map())
        if (name === 'ZREVRANGE' || opts.includes('REV')) l.reverse()
        const r = range(l, toInt(a[1]), toInt(a[2]))
        return arr(opts.includes('WITHSCORES') ? r.flatMap(([m, s]) => [m, String(s)]) : r.map(x => x[0]))
      }

      case 'XADD': {
        if (a[1] !== '*') fail('ERR this practice engine only supports * as the ID, which means "pick one for me"')
        if (a.length % 2) fail("ERR wrong number of arguments for 'xadd' command")
        const s = this.open(k, 'stream', () => [])
        const ms = Math.max(this.now(), this.lastStream.ms)
        this.lastStream = { ms, seq: ms === this.lastStream.ms ? this.lastStream.seq + 1 : 0 }
        const fields: [string, string][] = []
        for (let i = 2; i < a.length; i += 2) fields.push([a[i], a[i + 1]])
        const id = `${ms}-${this.lastStream.seq}`
        s.push({ id, fields })
        return bulk(id)
      }
      case 'XLEN': return int(this.read(k, 'stream')?.length ?? 0)
      case 'XRANGE': {
        if (a[1] !== '-' || a[2] !== '+') fail('ERR this practice engine only supports XRANGE key - + (everything)')
        return { t: 'arr', v: (this.read(k, 'stream') ?? []).map(e => ({ t: 'arr', v: [bulk(e.id), arr(e.fields.flat())] })) }
      }
    }
    return fail(`ERR ${name} is not implemented`)
  }
}

type Spec = { min: number; max?: number; usage: string }
const c = (usage: string, min: number, max?: number): Spec => ({ usage, min, max })
export const COMMANDS: Record<string, Spec> = {
  SET: c('SET key value [EX seconds] [NX|XX]', 2), GET: c('GET key', 1, 1), MSET: c('MSET key value [key value ...]', 2), MGET: c('MGET key [key ...]', 1),
  INCR: c('INCR key', 1, 1), DECR: c('DECR key', 1, 1), INCRBY: c('INCRBY key amount', 2, 2), DECRBY: c('DECRBY key amount', 2, 2), APPEND: c('APPEND key text', 2, 2),
  HSET: c('HSET key field value [field value ...]', 3), HGET: c('HGET key field', 2, 2), HGETALL: c('HGETALL key', 1, 1), HDEL: c('HDEL key field', 2), HINCRBY: c('HINCRBY key field amount', 3, 3),
  LPUSH: c('LPUSH key item [item ...]', 2), RPUSH: c('RPUSH key item [item ...]', 2), LPOP: c('LPOP key', 1, 1), RPOP: c('RPOP key', 1, 1), LRANGE: c('LRANGE key start stop', 3, 3), LLEN: c('LLEN key', 1, 1), LTRIM: c('LTRIM key start stop', 3, 3),
  SADD: c('SADD key member [member ...]', 2), SREM: c('SREM key member', 2), SMEMBERS: c('SMEMBERS key', 1, 1), SISMEMBER: c('SISMEMBER key member', 2, 2), SCARD: c('SCARD key', 1, 1), SINTER: c('SINTER key key', 1), SUNION: c('SUNION key key', 1), SDIFF: c('SDIFF key key', 1),
  ZADD: c('ZADD key score member [score member ...]', 3), ZINCRBY: c('ZINCRBY key amount member', 3, 3), ZRANGE: c('ZRANGE key start stop [REV] [WITHSCORES]', 3), ZREVRANGE: c('ZREVRANGE key start stop [WITHSCORES]', 3, 4), ZRANK: c('ZRANK key member', 2, 2), ZREVRANK: c('ZREVRANK key member', 2, 2), ZSCORE: c('ZSCORE key member', 2, 2), ZREM: c('ZREM key member', 2), ZCARD: c('ZCARD key', 1, 1),
  XADD: c('XADD key * field value [field value ...]', 4), XRANGE: c('XRANGE key - +', 3, 3), XLEN: c('XLEN key', 1, 1),
  EXPIRE: c('EXPIRE key seconds', 2, 2), TTL: c('TTL key', 1, 1), PERSIST: c('PERSIST key', 1, 1), DEL: c('DEL key [key ...]', 1), UNLINK: c('UNLINK key [key ...]', 1), EXISTS: c('EXISTS key [key ...]', 1), TYPE: c('TYPE key', 1, 1),
  KEYS: c('KEYS pattern', 1, 1), DBSIZE: c('DBSIZE', 0, 0), FLUSHALL: c('FLUSHALL', 0, 0), PING: c('PING', 0, 1), ECHO: c('ECHO text', 1, 1), HELP: c('HELP', 0, 0),
}
