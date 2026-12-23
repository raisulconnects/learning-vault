import { useRef, useState } from 'react'
import { Btn, Code, Note, Scenarios, Slider, Stage, Table, Tabs, Trade, useTick, type NodeDef } from '../ui.tsx'

const TRI: NodeDef[] = [{ id: 'u', x: 11, y: 50, name: 'Ana', kind: 'user', idle: 'Browsing' }, { id: 'a', x: 42, y: 50, name: 'Your app', kind: 'app' }, { id: 'r', x: 86, y: 18, name: 'Redis', kind: 'redis' }, { id: 'd', x: 86, y: 82, name: 'Database', kind: 'db', idle: 'lamp = $20' }]
const TW: [string, string][] = [['u', 'a'], ['a', 'r'], ['a', 'd']]

function HitRate() {
  const [hit, setHit] = useState(90), [rps, setRps] = useState(1000), [db, setDb] = useState(20)
  const load = rps * (100 - hit) / 100, avg = .5 + (100 - hit) / 100 * db
  return <Stage title="What a hit rate is worth" hint="Try moving from 90% to 99%.">
    <div className="row" style={{ gap: 24, marginBottom: 18 }}><Slider label="Found in the cache" value={hit} set={setHit} min={0} max={99} show={hit + '%'} /><Slider label="Requests per second" value={rps} set={setRps} min={100} max={10000} step={100} show={rps.toLocaleString()} /><Slider label="Database query time" value={db} set={setDb} min={2} max={200} show={db + ' ms'} /></div>
    <div className="g3"><div className="panel"><span className="small">Average wait</span><div className="big">{avg.toFixed(1)} ms</div></div><div className="panel"><span className="small">Queries reaching the database</span><div className="big">{Math.round(load).toLocaleString()} /s</div></div><div className="panel"><span className="small">Compared with no cache</span><div className="big">{(db / avg).toFixed(1)}x {db >= avg ? 'faster' : 'as fast'}</div></div></div>
    <p style={{ margin: '16px 0 0' }}>From 90% to 99% looks like a small step, but misses drop from 10 in 100 to 1 in 100. <b>The database gets a tenth of the work.</b> It also cuts the other way: if a 99% cache slips to 90%, your database suddenly gets ten times the load.</p>
  </Stage>
}
export const Caching = () => <>
  <p>This is the most common reason people add Redis. You ask a slow question once, keep the answer on the counter, and serve it from there. A <b>hit</b> means the answer was there. A <b>miss</b> means you had to go to the storeroom.</p>
  <Scenarios label="Caching flow" items={{
    miss: { name: 'First visit (miss)', title: 'Cache-aside: nothing there yet', nodes: TRI, wires: TW, steps: [
      { say: 'Ana opens the page for a lamp.', moves: [{ from: 'u', to: 'a', label: 'lamp?' }], show: { r: '(empty)', a: 'New request' } },
      { say: 'The app looks on the counter first.', moves: [{ from: 'a', to: 'r', label: 'GET lamp' }] },
      { say: 'Not there. This is a miss.', moves: [{ from: 'r', to: 'a', label: '(nil)', tone: 'bad' }], show: { a: 'Miss' } },
      { say: 'So the app takes the slow path and asks the database.', moves: [{ from: 'a', to: 'd', label: 'SELECT lamp' }], show: { a: 'Waiting 20 ms' } },
      { say: 'The database answers.', moves: [{ from: 'd', to: 'a', label: '$20' }], show: { a: 'lamp = $20' } },
      { say: 'Here is the key move: the app leaves a copy in Redis, with a use-by date.', moves: [{ from: 'a', to: 'r', label: 'SET lamp $20 EX 300' }], show: { r: 'lamp = $20, 300s' }, hot: ['r'] },
      { say: 'Ana gets her page after about 21 ms. The next visitor will have it easier.', moves: [{ from: 'a', to: 'u', label: '$20' }], show: { u: 'Waited 21 ms', a: 'Done' } }] },
    hit: { name: 'Next visit (hit)', title: 'Cache-aside: already there', nodes: TRI, wires: TW, steps: [
      { say: 'Someone else opens the same lamp.', moves: [{ from: 'u', to: 'a', label: 'lamp?' }], show: { r: 'lamp = $20, 240s', a: 'New request' } },
      { say: 'The app checks Redis.', moves: [{ from: 'a', to: 'r', label: 'GET lamp' }] },
      { say: 'A hit. It takes about half a millisecond.', moves: [{ from: 'r', to: 'a', label: '$20' }], show: { a: 'Hit' }, hot: ['r'] },
      { say: 'Done. The database did nothing at all, and that is the point.', moves: [{ from: 'a', to: 'u', label: '$20' }], show: { u: 'Waited 1 ms', a: 'Done' }, off: ['d'] }] },
    write: { name: 'Price changes', title: 'Update the truth, then remove the copy', nodes: TRI, wires: TW, steps: [
      { say: 'The shop raises the price to $25. Redis still holds the old one.', show: { u: 'Shop owner', r: 'lamp = $20', a: '' }, moves: [{ from: 'u', to: 'a', label: 'lamp now $25' }] },
      { say: 'First the app writes to the database, because that is the source of truth.', moves: [{ from: 'a', to: 'd', label: 'UPDATE $25' }], show: { d: 'lamp = $25' } },
      { say: 'Then it deletes the copy. For a brief moment before this, readers can still see $20.', moves: [{ from: 'a', to: 'r', label: 'DEL lamp' }], show: { r: '(empty)' }, hot: ['r'] },
      { say: 'The next reader misses, fetches $25 and stores it again. Why delete rather than update? Two updates at once could arrive in the wrong order and leave the old price there. Deleting is safer.', show: { a: 'Next read is fresh' } }] },
    through: { name: 'Write-through', title: 'Write-through: save in both places every time', nodes: TRI, wires: TW, steps: [
      { say: 'Ana updates her profile.', moves: [{ from: 'u', to: 'a', label: 'city = Oslo' }], show: { r: 'city = Rome', d: 'city = Rome', a: '' } },
      { say: 'The app saves to the database.', moves: [{ from: 'a', to: 'd', label: 'UPDATE' }], show: { d: 'city = Oslo' } },
      { say: 'And right after that it writes the new value to Redis.', moves: [{ from: 'a', to: 'r', label: 'SET city Oslo' }], show: { r: 'city = Oslo' } },
      { say: 'Reads right after a write are fast. But each write does double work, and you cache things nobody may read.', moves: [{ from: 'a', to: 'u', label: 'Saved' }], show: { u: 'Saved' } }] },
    behind: { name: 'Write-behind', title: 'Write-behind: save to Redis now, database later', nodes: TRI, wires: TW, steps: [
      { say: 'A video gets thousands of views per second.', moves: [{ from: 'u', to: 'a', label: 'view!' }], show: { u: 'Many viewers', r: 'views = 5,000', d: 'views = 5,000', a: '' } },
      { say: 'Each view only touches Redis. The reply is instant.', moves: [{ from: 'a', to: 'r', label: 'INCR views' }], show: { r: 'views = 5,900' } },
      { say: 'Every few seconds a worker copies the total to the database. One write replaces 900.', moves: [{ from: 'r', to: 'a', label: '5,900' }, { from: 'a', to: 'd', label: 'UPDATE 5,900' }], show: { a: 'Background worker', d: 'views = 5,900' } },
      { say: 'The risk: if Redis dies before the copy, the newest views are gone. Fine for views. Never for payments.', off: ['r'], hot: ['d'], show: { d: 'views = 5,900, maybe behind' } }] },
  }} />
  <Code title="Cache-aside in code" src={{ JavaScript: `async function getProduct(id) {
  const key = \`product:\${id}\`
  const hit = await redis.get(key)
  if (hit) return JSON.parse(hit)            // hit: done

  const product = await db.findProduct(id)   // miss: slow path
  await redis.set(key, JSON.stringify(product), { EX: 300 })
  return product
}

async function updatePrice(id, price) {
  await db.updatePrice(id, price)            // 1. the truth
  await redis.del(\`product:\${id}\`)          // 2. remove the copy
}`, Python: `def get_product(id):
    key = f"product:{id}"
    hit = r.get(key)
    if hit is not None:
        return json.loads(hit)               # hit: done

    product = db.find_product(id)            # miss: slow path
    r.set(key, json.dumps(product), ex=300)
    return product

def update_price(id, price):
    db.update_price(id, price)               # 1. the truth
    r.delete(f"product:{id}")                # 2. remove the copy` }} />
  <HitRate />
  <h2>Which pattern?</h2>
  <Table head={['Pattern', 'Choose it when', 'Watch out for']} rows={[['Cache-aside', 'Almost always. Start here.', 'First visitor is slow; short window of old data'], ['Write-through', 'Data is read right after it is written', 'Slower writes, unused data in the cache'], ['Write-behind', 'Lots of small writes that may be lost', 'Losing data that was not copied yet']]} />
  <Note title="When not to cache">Skip it if the query is already fast, if each request is different (nothing gets reused), or if old data would do harm. First try an index on your database. That is one line, and nothing new to run.</Note>
  <Trade gain={['Fast pages and a calm database', 'Handles far more traffic on the same database']} cost={['Data can be out of date', 'More code paths: hit, miss, and Redis being down', 'Bugs that appear only when the cache is cold']} />
</>

/* ---------- failures ---------- */
const CROWD: NodeDef[] = [...[12, 37, 63, 88].map((y, i) => ({ id: 'u' + i, x: 12, y, name: 'User ' + (i + 1), kind: 'app' as const })), { id: 'r', x: 50, y: 24, name: 'Redis', kind: 'redis' }, { id: 'd', x: 86, y: 70, name: 'Database', kind: 'db', idle: 'Calm' }]
const CW: [string, string][] = [0, 1, 2, 3].flatMap(i => [['u' + i, 'r'], ['u' + i, 'd']] as [string, string][])
const all = (to: string, label: string, tone?: 'bad', at = .5) => [0, 1, 2, 3].map(i => ({ from: 'u' + i, to, label: i === 1 ? label : undefined, tone, at }))
const say = (s: string) => Object.fromEntries([0, 1, 2, 3].map(i => ['u' + i, s]))

function Jitter() {
  const [j, setJ] = useState(0)
  // Same fixed "random" numbers each time, so the slider shows only the effect of jitter.
  const rnd = useRef(Array.from({ length: 1000 }, (_, i) => { const x = Math.sin(i * 12.9898) * 43758.5453; return x - Math.floor(x) }))
  const bins = Array<number>(24).fill(0)
  rnd.current.forEach(r => bins[Math.min(23, Math.floor((60 + (r - .5) * 2 * j) / 5))]++)
  return <Stage title="Spread out the expiry times" hint="1,000 keys were all stored at the same moment with a 60 second TTL. Each bar is 5 seconds.">
    <Slider label="Random extra time" value={j} set={setJ} min={0} max={50} step={5} show={j ? `plus or minus ${j}s` : 'none'} />
    <div aria-hidden style={{ display: 'flex', gap: 3, alignItems: 'flex-end', height: 190, marginTop: 14, borderBottom: '3px solid var(--ink)' }}>{bins.map((b, i) => <i key={i} style={{ flex: 1, height: b / 10 + '%', background: b > 300 ? 'var(--redis)' : 'var(--db)', borderRadius: '4px 4px 0 0', transition: 'height .3s' }} />)}</div>
    <div className="row small" style={{ justifyContent: 'space-between' }}><span>0 s</span><span>60 s</span><span>120 s</span></div>
    <p style={{ margin: '10px 0 0' }}>Worst 5 seconds: <b>{Math.max(...bins).toLocaleString()}</b> keys expire and must be fetched from the database again.</p>
  </Stage>
}
export const Failures = () => <>
  <p>A cache hides your slow database so well that you forget about it, until the cache has a bad moment and all the traffic falls through at once. These failures have names. Learn the names, and you will spot them.</p>
  <Scenarios label="Cache failure" items={{
    stampede: { name: 'Stampede', title: 'Stampede: a popular key expires', nodes: CROWD, phoneWidth: 23, wires: CW, steps: [
      { say: 'The home page is cached and thousands of people are using it. All is well.', moves: all('r', 'GET home'), show: { r: 'home, 1s left', ...say('') } },
      { say: 'The key expires. In the same instant, everyone misses.', moves: [0, 1, 2, 3].map(i => ({ from: 'r', to: 'u' + i, label: i === 1 ? '(nil)' : undefined, tone: 'bad' as const })), show: { r: '(empty)', ...say('Miss!') } },
      { say: 'All of them run the same heavy query at the same time. The database slows down, so the misses last longer, so even more pile up.', moves: all('d', 'same query', 'bad', .6), show: { d: 'Overloaded', ...say('Waiting…') }, hot: ['d'] },
      { say: 'The fix: only one request may rebuild. It takes a short lock. The others wait a moment, or get the slightly old copy.', moves: [{ from: 'u0', to: 'r', label: 'SET lock NX' }], show: { d: 'Calm', r: 'lock held by 1', u0: 'I rebuild it', u1: 'Uses old copy', u2: 'Uses old copy', u3: 'Uses old copy' } },
      { say: 'One query instead of thousands. Another good fix is to refresh popular keys shortly before they expire.', moves: [{ from: 'u0', to: 'd', label: '1 query', at: .7 }], show: { r: 'home, fresh', ...say('Served') }, hot: ['r'] }] },
    penetration: { name: 'Penetration', title: 'Penetration: asking for things that don’t exist', nodes: CROWD, phoneWidth: 23, wires: CW, steps: [
      { say: 'A bot asks for products that don’t exist: 900001, 900002 and so on.', moves: all('r', 'GET p:900001'), show: { r: 'Real products only', ...say('Bot') } },
      { say: 'They are never in the cache, so each one misses.', moves: [0, 1, 2, 3].map(i => ({ from: 'r', to: 'u' + i, label: i === 1 ? '(nil)' : undefined, tone: 'bad' as const })) },
      { say: 'So each one hits the database, which also finds nothing. Nothing is stored, and the next request does it all again. The cache is useless here.', moves: all('d', 'no rows', 'bad', .6), show: { d: 'Busy finding nothing' }, hot: ['d'] },
      { say: 'Fix one: store the “not found” answer too, for a short time. Fix two: a Bloom filter, which can say “definitely not in our shop” using very little memory. And check that IDs look valid first.', moves: [{ from: 'u0', to: 'r', label: 'SET none EX 30' }], show: { r: 'p:900001 = none', d: 'Calm' }, hot: ['r'] }] },
    avalanche: { name: 'Avalanche', title: 'Avalanche: many keys go at once', after: <Jitter />, nodes: CROWD, phoneWidth: 23, wires: CW, steps: [
      { say: 'At noon a job loads 1,000 products into the cache, each with a 60 second TTL.', show: { r: '1,000 keys, all 60s', ...say('Different pages') } },
      { say: 'Sixty seconds later they all expire together. (The same happens if Redis itself goes down.)', show: { r: '(empty)' }, hot: ['r'] },
      { say: 'A stampede is many people wanting one key. An avalanche is many keys vanishing together. The database gets the full traffic.', moves: all('d', '1,000 queries', 'bad', .6), show: { d: 'Overloaded' }, hot: ['d'] },
      { say: 'The fix is to add a random amount to each TTL, called jitter. Try it in the chart below. For Redis going down: keep a replica, and limit how many queries your app may send to the database.', show: { r: 'TTL 45s to 75s', d: 'Calm' } }] },
    stale: { name: 'Stale race', title: 'Stale race: an old value sneaks back in', nodes: [{ id: 'a', x: 14, y: 20, name: 'Reader', kind: 'app' }, { id: 'b', x: 14, y: 80, name: 'Writer', kind: 'app' }, { id: 'r', x: 84, y: 20, name: 'Redis', kind: 'redis', idle: '(empty)' }, { id: 'd', x: 84, y: 80, name: 'Database', kind: 'db', idle: 'price = 20' }], wires: [['a', 'r'], ['a', 'd'], ['b', 'r'], ['b', 'd']], steps: [
      { say: 'The reader misses in Redis and gets price 20 from the database.', moves: [{ from: 'd', to: 'a', label: '20', at: .7 }], show: { a: 'Holding 20', b: '' } },
      { say: 'Before the reader can store it, the writer changes the price to 25…', moves: [{ from: 'b', to: 'd', label: 'UPDATE 25' }], show: { d: 'price = 25', a: 'Paused, holding 20' } },
      { say: '…and deletes the cached copy. There is nothing there to delete.', moves: [{ from: 'b', to: 'r', label: 'DEL price', at: .3 }], show: { b: 'Finished' } },
      { say: 'Now the slow reader stores its old 20.', moves: [{ from: 'a', to: 'r', label: 'SET price 20', tone: 'bad' }], show: { r: 'price = 20 (old!)', a: 'Stored' }, hot: ['r'] },
      { say: 'The cache is wrong until the TTL ends. It is rare, but real. This is why every cached key should have a TTL, even if you also delete on change.', hot: ['r', 'd'] }] },
  }} />
  <h2>Quick guide</h2>
  <Table head={['Name', 'In one line', 'Fixes']} rows={[['Stampede', 'One hot key expires, everyone rebuilds it', 'Rebuild lock, serve the old copy, refresh early'], ['Penetration', 'Requests for things that don’t exist', 'Cache “not found”, Bloom filter, check input'], ['Avalanche', 'Many keys expire together, or Redis is down', 'Jitter, replicas, limit database traffic'], ['Stale data', 'Copy and truth disagree', 'Always a TTL, delete on change'], ['Hot key', 'One key gets a huge share of the traffic', 'Keep a copy inside your app for a second or two'], ['Big key', 'One key holds megabytes', 'Split it up; delete with UNLINK, not DEL']]} />
  <Note title="Test this on purpose">Turn Redis off on your own machine and use your app. Does it get slow, or does it crash? A cache should be able to disappear without taking the app with it. Set a short timeout, such as 50 to 100 ms, on Redis calls.</Note>
</>

/* ---------- rate limits ---------- */
const WIN = 10, LIM = 5
type H = { t: number; f: boolean; s: boolean; b: boolean }
function Limits() {
  const [now, setNow] = useState(0)
  const [st, set] = useState({ hits: [] as H[], tokens: LIM, at: 0 })
  const queue = useRef<number[]>([])
  const refill = (s: typeof st, t: number) => Math.min(LIM, s.tokens + (t - s.at) * LIM / WIN)
  const hit = (s: typeof st, t: number) => {
    const w = Math.floor(t / WIN)
    const f = s.hits.filter(h => h.f && Math.floor(h.t / WIN) === w).length < LIM
    const sl = s.hits.filter(h => h.s && h.t > t - WIN).length < LIM
    const have = refill(s, t), b = have >= 1
    return { hits: [...s.hits.filter(h => h.t > t - 32), { t, f, s: sl, b }], tokens: b ? have - 1 : have, at: t }
  }
  useTick(() => {
    const t = now + .1
    setNow(t)
    const due = queue.current.filter(x => x <= t)
    if (due.length) { queue.current = queue.current.filter(x => x > t); set(s => due.reduce((a, x) => hit(a, x), s)) }
  }, 100)
  const edge = () => { const e = (Math.floor(now / WIN) + 1) * WIN, base = e - now < 2.2 ? e + WIN : e; queue.current = [-1.9, -1.55, -1.2, -.85, -.5, .3, .65, 1, 1.35, 1.7].map(d => base + d) }
  const SPAN = 18, x = (t: number) => (t - (now - SPAN + 2)) / SPAN * 100
  const row = (k: 'f' | 's' | 'b', name: string, info: string) => <div className="panel" style={{ marginBottom: 12 }}>
    <div className="row" style={{ justifyContent: 'space-between' }}><b>{name}</b><span className="small">{info}</span></div>
    <div style={{ position: 'relative', height: 44, marginTop: 8, borderBottom: '2px solid var(--line)', overflow: 'hidden' }}>
      {k === 'f' && Array.from({ length: 4 }, (_, i) => (Math.floor(now / WIN) - 2 + i) * WIN).map(t => <i key={t} style={{ position: 'absolute', left: x(t) + '%', top: 0, bottom: 0, borderLeft: '3px dashed var(--soft)' }} />)}
      {k === 's' && <i style={{ position: 'absolute', left: x(now - WIN) + '%', width: WIN / SPAN * 100 + '%', top: 0, bottom: 0, background: 'var(--stage)' }} />}
      {st.hits.filter(h => x(h.t) > -2).map((h, i) => <span key={h.t} style={{ position: 'absolute', left: x(h.t) + '%', top: i % 2 ? 23 : 3, width: 18, height: 18, marginLeft: -9, borderRadius: h[k] ? '50%' : 3, background: h[k] ? 'var(--db)' : 'var(--redis)', color: 'var(--on)', font: '700 12px/18px var(--body)', textAlign: 'center' }}>{h[k] ? '✓' : '×'}</span>)}
    </div></div>
  const left = (k: 'f' | 's') => LIM - st.hits.filter(h => h[k] && (k === 'f' ? Math.floor(h.t / WIN) === Math.floor(now / WIN) : h.t > now - WIN)).length
  return <Stage title={`Limit: ${LIM} requests per ${WIN} seconds`} hint="The same requests go to three different limiters. Time moves to the left." right={<div className="row"><Btn go onClick={() => set(s => hit(s, now))}>Send a request</Btn><Btn onClick={edge}>Burst at the window edge</Btn></div>}>
    {row('f', 'Fixed window', `${left('f')} left, resets in ${(WIN - now % WIN).toFixed(0)}s`)}
    {row('s', 'Sliding window', `${left('s')} left in the last ${WIN} seconds`)}
    {row('b', 'Token bucket', `${Math.floor(refill(st, now) + 1e-9)} tokens, one more every ${WIN / LIM}s`)}
    <p style={{ margin: 0 }}>Press “Burst at the window edge” and wait. The fixed window lets all ten through in under four seconds, because the count resets in the middle.</p>
  </Stage>
}
export const RateLimit = () => <>
  <p>A bouncer at the door counts how often each person comes in. With several servers, each bouncer would have their own count and people could simply walk to the next door. Redis gives all of them <b>one shared counter</b>.</p>
  <p>This is even more important with AI features. Each request costs you real money, so one runaway script can produce a very large bill overnight.</p>
  <Limits />
  <Table head={['Method', 'Redis type', 'Good', 'Less good']} rows={[['Fixed window', 'String, INCR', 'Tiny and very simple', 'Up to double the limit around the reset'], ['Sliding window', 'Sorted set, time as the score', 'Exact', 'Stores one entry per request'], ['Token bucket', 'Hash and a short script', 'Allows short bursts, steady over time', 'A bit harder to write']]} />
  <Code title="Fixed window, the safe way" src={{ JavaScript: `// Runs inside Redis as one step, so a crash can't leave a counter without a TTL
const SCRIPT = \`
  local n = redis.call('INCR', KEYS[1])
  if n == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
  return n\`

async function allowed(userId, limit = 5, seconds = 10) {
  const n = await redis.eval(SCRIPT, {
    keys: [\`limit:\${userId}\`], arguments: [String(seconds)],
  })
  return n <= limit
}`, Python: `# Runs inside Redis as one step, so a crash can't leave a counter without a TTL
SCRIPT = """
  local n = redis.call('INCR', KEYS[1])
  if n == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
  return n
"""

def allowed(user_id, limit=5, seconds=10):
    n = r.eval(SCRIPT, 1, f"limit:{user_id}", seconds)
    return n <= limit` }} />
  <Note title="For AI, count tokens rather than requests">One request can be 50 words or a whole book. Use INCRBY with the number of tokens used, and keep a daily budget per user. The key could look like budget:user42:2026-12-23.</Note>
  <h2>And if Redis is down?</h2>
  <p>You must choose. <b>Fail open</b> lets everyone in: people are happy, but there is no protection. <b>Fail closed</b> blocks everyone: safe, but your app is down too. Most teams fail open for normal pages, and fail closed for logins and expensive AI calls.</p>
  <Trade gain={['One fair limit across all servers', 'Atomic counting, very low delay']} cost={['A Redis trip on every request', 'You need a plan for when Redis is down', 'Exact limits use more memory']} />
</>

/* ---------- messaging ---------- */
type MM = 'pubsub' | 'list' | 'stream'
function Messages() {
  const [m, setM] = useState<MM>('pubsub')
  const [log, setLog] = useState<number[]>([])
  const [on, setOn] = useState([true, true])
  const [got, setGot] = useState<number[][]>([[], []])
  const [lost, setLost] = useState([0, 0])
  const [sent, setSent] = useState(0), turn = useRef(0)
  const reset = (x = m) => { setM(x); setLog([]); setGot([[], []]); setLost([0, 0]); setOn([true, true]); setSent(0); turn.current = 0 }
  const send = () => {
    const id = sent + 1; setSent(id)
    if (m === 'pubsub') { setGot(got.map((g, i) => on[i] ? [...g, id] : g)); setLost(lost.map((l, i) => on[i] ? l : l + 1)) }
    else setLog([...log, id])
  }
  useTick(() => {
    if (m === 'list' && log.length && on.some(Boolean)) {
      const w = on[turn.current % 2] ? turn.current % 2 : 1 - turn.current % 2
      turn.current = w + 1
      setGot(got.map((g, i) => i === w ? [...g, log[0]] : g)); setLog(log.slice(1))
    }
    if (m === 'stream') { const n = got.map((g, i) => on[i] && g.length < log.length ? [...g, log[g.length]] : g); if (n.some((g, i) => g !== got[i])) setGot(n) }
  }, 550)
  const balls = (l: number[], k: string) => <div className="cells" style={{ marginTop: 8 }}>{l.slice(-12).map(x => <span key={x} style={{ width: 32, height: 32, borderRadius: '50%', background: k, color: 'var(--on)', textAlign: 'center', font: '700 14px/32px var(--body)' }}>{x}</span>)}</div>
  const info = { pubsub: 'Like live radio. Whoever is listening hears it. Nothing is recorded.', list: 'Like tickets on a rail. Each one is taken by a single worker, then it is gone.', stream: 'Like a podcast feed. Episodes stay, and each listener continues where they stopped.' }[m]
  return <Stage title="Send messages, then switch a listener off" hint={info} right={<Btn onClick={() => reset()}>Start over</Btn>}>
    <Tabs label="Messaging type" value={m} set={reset} items={[['pubsub', 'Pub/Sub'], ['list', 'List as a queue'], ['stream', 'Stream']]} />
    <div className="g3">
      <div className="panel k-app" style={{ borderTop: '6px solid var(--k)' }}><h3>Sender</h3><p className="small">{sent} sent</p><Btn go disabled={sent >= 24} onClick={send}>Send a message</Btn></div>
      <div className="panel k-redis" style={{ borderTop: '6px solid var(--k)', minHeight: 170 }}><h3>Inside Redis</h3>{m === 'pubsub' ? <p className="small">Nothing is stored. Messages only pass through.</p> : <><p className="small" style={{ margin: 0 }}>{log.length} stored</p>{balls(log, 'var(--redis)')}</>}</div>
      <div style={{ display: 'grid', gap: 12 }}>{['Email service', 'Statistics'].map((name, i) => <div key={name} className="panel k-db" style={{ borderTop: '6px solid var(--k)', opacity: on[i] ? 1 : .65 }}>
        <div className="row" style={{ justifyContent: 'space-between' }}><h3>{name}</h3><Btn aria-pressed={on[i]} onClick={() => setOn(on.map((o, j) => j === i ? !o : o))}>{on[i] ? 'Switch off' : 'Switch on'}</Btn></div>
        {balls(got[i], 'var(--db)')}<p className="small" style={{ marginTop: 6 }}>{got[i].length} received{m === 'pubsub' && lost[i] > 0 && <b className="bad">, {lost[i]} missed forever</b>}{m === 'stream' && got[i].length < log.length && `, ${log.length - got[i].length} waiting for it`}</p></div>)}</div>
    </div>
  </Stage>
}
export const Messaging = () => <>
  <p>Sometimes one part of your system must tell another that something happened: an order came in, a file is ready, an AI agent finished a step. Redis has three ways to do this. They look alike, but <b>they differ in what happens when nobody is listening</b>.</p>
  <Messages />
  <Table head={['', 'Pub/Sub', 'List', 'Stream']} rows={[['Listener was offline', 'Message is lost', 'It waits in the list', 'It waits in the stream'], ['Who gets each message', 'Everyone listening', 'One worker', 'One worker in each group'], ['Worker crashes halfway', 'Lost', 'Lost, unless you use LMOVE to keep a copy', 'Stays pending, another worker can claim it'], ['Read old messages again', 'No', 'No', 'Yes'], ['Good for', 'Live cursors, “typing…”', 'Simple background jobs', 'Orders, agent steps, anything that matters']]} />
  <Code title="A stream with a group of workers" src={`XGROUP CREATE orders emailers $ MKSTREAM         # start a group
XADD orders MAXLEN ~ 10000 * id 981 total 42      # add, keep about 10,000
XREADGROUP GROUP emailers w1 COUNT 1 BLOCK 5000 STREAMS orders >
XACK orders emailers 1766450000000-0              # "I finished this one"
XAUTOCLAIM orders emailers w2 60000 0             # take over work stuck for 60s`} />
  <Note title="Expect some messages twice">If a worker finishes a job but crashes before XACK, another worker does it again. So make jobs safe to repeat: before you send the email, check whether that order’s email was already sent. The word for this is idempotent.</Note>
  <h2>Redis Streams or Kafka?</h2>
  <p>Streams are great when you already run Redis and your recent events fit in memory. Pick Kafka or a similar log when you must keep weeks of events on disk, replay huge histories, or feed many teams.</p>
  <Trade gain={['Slow work moves out of the user’s way', 'No extra system if you already have Redis', 'Very low delay']} cost={['Messages live in RAM, so trim them', 'A crash can lose the newest ones, depending on how you save', 'Fewer tools than a dedicated queue']} />
</>

/* ---------- locks ---------- */
const LK: NodeDef[] = [{ id: 'a', x: 14, y: 20, phone: [15, 10], name: 'Worker A', kind: 'app' }, { id: 'b', x: 14, y: 80, phone: [85, 10], name: 'Worker B', kind: 'app' }, { id: 'r', x: 50, y: 50, phone: [50, 40], name: 'Redis', kind: 'redis', idle: 'no lock' }, { id: 'd', x: 87, y: 50, phone: [50, 88], name: 'Payments', kind: 'db', idle: 'Not charged' }]
const LW: [string, string][] = [['a', 'r'], ['b', 'r'], ['a', 'd'], ['b', 'd']]
export const Locks = () => <>
  <p>Think of a café with one toilet and one key on a hook. If the key is gone, you wait. A <b>distributed lock</b> is that key for your servers: only the one holding it may do the job.</p>
  <Scenarios label="Locking approach" items={{
    none: { name: 'No lock', title: 'Two workers, one invoice', nodes: LK, wires: LW, steps: [
      { say: 'Two workers pick up the same invoice at the same time.', show: { a: 'Invoice 7', b: 'Invoice 7' } },
      { say: 'Both charge the customer.', moves: [{ from: 'a', to: 'd', label: '$50', tone: 'bad', at: .7 }, { from: 'b', to: 'd', label: '$50', tone: 'bad', at: .7 }], show: { d: 'Charged twice!' }, hot: ['d'], off: ['r'] }] },
    lock: { name: 'With a lock', title: 'SET with NX: only the first one wins', nodes: LK, wires: LW, steps: [
      { say: 'Both try to take the lock. NX means “only if it does not exist”. PX 30000 means it opens by itself after 30 seconds.', moves: [{ from: 'a', to: 'r', label: 'SET lock:7 A1 NX PX 30000' }, { from: 'b', to: 'r', label: 'SET lock:7 B1 NX PX 30000' }], show: { a: '', b: '' } },
      { say: 'Redis handles one at a time, so only one can win. A gets OK, B gets nil.', moves: [{ from: 'r', to: 'a', label: 'OK' }, { from: 'r', to: 'b', label: '(nil)', tone: 'bad' }], show: { r: 'lock:7 = A1', a: 'I have it', b: 'I’ll skip this one' }, hot: ['r'] },
      { say: 'A does the work alone.', moves: [{ from: 'a', to: 'd', label: '$50', at: .7 }], show: { d: 'Charged once' } },
      { say: 'A gives the lock back. It first checks that the value is still its own: A1.', moves: [{ from: 'a', to: 'r', label: 'delete if A1' }], show: { r: 'no lock', a: 'Done' } }] },
    slow: { name: 'Lock runs out', title: 'The lock expires while A is still busy', nodes: LK, wires: LW, steps: [
      { say: 'A takes the lock for 30 seconds, then freezes: a long pause, a slow network, a laptop that went to sleep.', show: { r: 'lock:7 = A1', a: 'Frozen…', b: '' } },
      { say: 'Thirty seconds pass. The lock opens by itself. That is on purpose, or a crashed worker would block everyone forever.', show: { r: 'no lock' }, hot: ['r'] },
      { say: 'B takes the lock and starts.', moves: [{ from: 'b', to: 'r', label: 'SET lock:7 B1 NX' }], show: { r: 'lock:7 = B1', b: 'I have it' } },
      { say: 'A wakes up and still believes it holds the lock. Now both are working.', moves: [{ from: 'a', to: 'd', label: '$50', tone: 'bad', at: .7 }, { from: 'b', to: 'd', label: '$50', at: .7 }], show: { a: 'I have it (wrong!)', d: 'Charged twice!' }, hot: ['a', 'd'] },
      { say: 'So a Redis lock alone is not enough when money is at stake. The payment system itself should refuse a repeat, using a unique ID per charge (an idempotency key). Then the second attempt does nothing.', show: { d: 'invoice-7 already paid. Ignored.' }, hot: ['d'] }] },
  }} />
  <Code title="Lock and unlock" src={{ JavaScript: `const token = crypto.randomUUID()                 // proves the lock is mine
const got = await redis.set('lock:7', token, { NX: true, PX: 30000 })
if (!got) return                                  // someone else is on it
try {
  await chargeInvoice(7, { idempotencyKey: 'invoice-7' })
} finally {
  // Check and delete in one step. A plain DEL could remove someone else's lock.
  await redis.eval(\`if redis.call('GET', KEYS[1]) == ARGV[1]
    then return redis.call('DEL', KEYS[1]) else return 0 end\`,
    { keys: ['lock:7'], arguments: [token] })
}`, Python: `# redis-py has a lock that handles the token for you
lock = r.lock("lock:7", timeout=30, blocking=False)
if lock.acquire():
    try:
        charge_invoice(7, idempotency_key="invoice-7")
    finally:
        try:
            lock.release()
        except redis.exceptions.LockNotOwnedError:
            pass  # it expired while we were working` }} />
  <h2>Ask yourself why you need the lock</h2>
  <Table head={['Reason', 'Example', 'Is a Redis lock enough?']} rows={[['To save effort', 'Don’t rebuild the same report twice', 'Yes. A rare double run only wastes some work.'], ['To be correct', 'Don’t charge twice, don’t oversell', 'Not alone. Use a database transaction, unique constraint or idempotency key.']]} />
  <p>You may read about <b>Redlock</b>, which takes a lock on several separate Redis servers. It helps if one server dies, but it does not solve the frozen worker problem above. Experts still disagree on how far to trust it.</p>
  <Trade gain={['Easy to set up and fast', 'Frees itself after a crash']} cost={['Choosing the timeout is a guess', 'Can be held by two workers in rare cases', 'After a failover, the new primary may not know about the lock']} />
</>
