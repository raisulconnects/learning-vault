import { useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Btn, Code, Note, Stage, Table, Tabs, Trade, useTick } from '../ui.tsx'

/* ---------- TTL ---------- */
type K = { key: string; ttl: number | null; left: number; dead?: boolean }
const NEW = [['login-code:7', 6], ['cart:19', 14], ['page:/home', 9], ['ai-answer:3f', 20], ['session:42', 12]] as const
function TtlLab() {
  const [ks, setKs] = useState<K[]>([{ key: 'session:88', ttl: 15, left: 15 }, { key: 'login-code:5', ttl: 7, left: 7 }, { key: 'config', ttl: null, left: 1 }])
  const [sweep, setSweep] = useState(true)
  const [msg, setMsg] = useState('Watch the bars drain. When one is empty, the key is no longer valid.')
  const n = useRef(0)
  useTick(() => setKs(ks.map(k => k.ttl === null || k.dead ? k : { ...k, left: Math.max(0, k.left - .1), dead: k.left - .1 <= 0 })), 100, ks.some(k => k.ttl !== null && !k.dead))
  useTick(() => {
    const d = ks.filter(k => k.dead)
    if (d.length) { setKs(ks.filter(k => !k.dead)); setMsg(`Background sweep: found ${d.map(k => k.key).join(', ')} expired and freed the memory.`) }
  }, 3000, sweep)
  const read = (k: K) => {
    if (k.dead) { setKs(ks.filter(x => x !== k)); setMsg(`GET ${k.key} replied (nil). Redis noticed it had expired, deleted it on the spot, and told you it does not exist.`) }
    else setMsg(`GET ${k.key} replied with the value. ${k.ttl === null ? 'It has no expiry, so it stays until deleted.' : `Reading does not extend its life: ${Math.ceil(k.left)}s left.`}`)
  }
  const add = () => {
    let [key, ttl] = NEW[n.current++ % NEW.length] as readonly [string, number]
    if (ks.some(k => k.key === key)) key += '-' + n.current
    setKs([...ks, { key, ttl, left: ttl }]); setMsg(`SET ${key} … EX ${ttl}`)
  }
  return <Stage title="Keys with a countdown" right={<div className="row"><Btn go disabled={ks.length > 7} onClick={add}>Add a key</Btn><Btn aria-pressed={sweep} onClick={() => setSweep(!sweep)}>Background sweep: {sweep ? 'on' : 'off'}</Btn></div>}>
    <div className="kv" style={{ minHeight: 260, alignContent: 'start' }}><AnimatePresence initial={false}>{ks.map(k => <motion.div key={k.key} className="panel" layout exit={{ opacity: 0, x: 60 }}
      style={{ display: 'grid', gridTemplateColumns: 'minmax(96px,1fr) minmax(60px,2fr) auto', gap: 14, alignItems: 'center', padding: '8px 12px', opacity: k.dead ? .55 : 1 }}>
      <span className="mono">{k.key}</span>
      <span>{k.ttl === null ? <span className="small">no expiry</span> : k.dead ? <span className="small">expired, but still using memory</span> : <span className="meter" style={{ display: 'block', height: 14, margin: 0 }}><i style={{ width: k.left / k.ttl * 100 + '%', transition: 'none' }} /></span>}</span>
      <Btn onClick={() => read(k)}>Read</Btn></motion.div>)}</AnimatePresence></div>
    <p className="say" style={{ minHeight: 60, marginBottom: 0 }} aria-live="polite">{msg}</p>
  </Stage>
}
export const Expiry = () => <>
  <p>The counter is small, so put a <b>use-by date</b> on what you leave there. In Redis it is called a <b>TTL</b>, “time to live”. When the time is up, the key is gone and you did not have to write any cleanup code.</p>
  <TtlLab />
  <h2>How Redis removes expired keys</h2>
  <p>Turn the background sweep off above and let a key run out. It stays in memory, greyed out, until you read it. Redis really works with these two methods together:</p>
  <ul><li><b>On read.</b> When someone asks for an expired key, Redis deletes it and answers “nothing here”. You never get a stale value.</li>
    <li><b>In the background.</b> About ten times a second, Redis tests a small random sample of keys that have a TTL and removes the expired ones. If many were expired, it keeps going a little longer.</li></ul>
  <p>Why not delete each key at the exact moment? With millions of keys, that many timers would steal time from real work. The price is that expired keys can use memory for a while.</p>
  <h2>How long should a TTL be?</h2>
  <p>Ask: <b>“How long can this be wrong before someone minds?”</b></p>
  <Table head={['Data', 'Starting point', 'Reason']} rows={[
    ['Login code', '5 minutes', 'Safety: short life, few guesses'], ['Session', '30 minutes, renewed on each visit', 'Active people stay logged in'],
    ['Product page', '5 to 10 minutes', 'A slightly old description hurts nobody'], ['Stock or price at checkout', 'Don’t cache, or only seconds', 'Being wrong costs money'],
    ['AI embedding of a text', 'Weeks, or none', 'Same text and same model give the same vector'], ['AI answer', 'Minutes to days', 'Depends on how fast the facts behind it change'],
  ]} />
  <Code title="Commands" src={`SET code:42 918273 EX 300   # store with a 5 minute life
TTL code:42                 # seconds left. -1 = no expiry, -2 = no such key
EXPIRE session:42 1800      # start or restart the countdown
PERSIST session:42          # remove the countdown
SET code:42 111111          # careful: a plain SET removes the TTL`} />
  <Note title="A bug nearly everyone hits">Writing a key again with plain SET wipes its TTL, and the key then lives forever. Always repeat the EX, or add KEEPTTL.</Note>
  <Trade gain={['Cleanup happens on its own', 'Puts a limit on how old your data can be', 'Memory use stays under control']} cost={['Too short: you hit the slow database more', 'Too long: people see old data', 'Many keys expiring together can cause a spike (see When caches bite)']} />
</>

/* ---------- Eviction ---------- */
type P = 'allkeys-lru' | 'allkeys-lfu' | 'volatile-ttl' | 'allkeys-random' | 'noeviction'
const POL: Record<P, [string, string]> = {
  'allkeys-lru': ['Longest unused goes first', 'Good default for a cache. LRU means least recently used.'],
  'allkeys-lfu': ['Least popular goes first', 'Good when a few items are always popular. LFU means least frequently used.'],
  'volatile-ttl': ['Closest to its use-by date goes first', 'Only touches keys that have a TTL. If none do, writes fail.'],
  'allkeys-random': ['Any key may go', 'Cheap, and fine if all keys are used equally.'],
  noeviction: ['Nothing goes, new writes are refused', 'The default. Right for data you must not lose, wrong for a cache.'],
}
type I = { key: string; used: number; hits: number; ttl: number | null }
const FOOD = ['toast', 'soup', 'salad', 'pasta', 'curry', 'rice', 'pie', 'tacos', 'ramen', 'bagel', 'stew', 'waffle']
const SEED: I[] = [{ key: 'pizza', used: 3, hits: 48, ttl: null }, { key: 'burger', used: 9, hits: 31, ttl: 300 }, { key: 'sushi', used: 14, hits: 6, ttl: 40 }, { key: 'omelette', used: 12, hits: 22, ttl: null }, { key: 'kebab', used: 7, hits: 2, ttl: 900 }, { key: 'noodles', used: 11, hits: 12, ttl: 120 }]
function EvictLab() {
  const [p, setP] = useState<P>('allkeys-lru')
  const [items, set] = useState(SEED)
  const [msg, setMsg] = useState('Memory is full: six of six places taken. Add an item and see who has to leave.')
  const clock = useRef(20), n = useRef(0)
  const pick = (): I | undefined => {
    const by = (f: (i: I) => number, l = items) => [...l].sort((a, b) => f(a) - f(b))[0]
    if (p === 'allkeys-lru') return by(i => i.used)
    if (p === 'allkeys-lfu') return by(i => i.hits)
    if (p === 'volatile-ttl') return by(i => i.ttl!, items.filter(i => i.ttl !== null))
  }
  const next = pick()
  const add = () => {
    let key = FOOD[n.current % FOOD.length]
    if (n.current >= FOOD.length) key += Math.floor(n.current / FOOD.length) + 1
    const out = p === 'allkeys-random' ? items[Math.floor(Math.random() * items.length)] : next
    if (!out) { setMsg(`SET ${key} replied: (error) OOM command not allowed when used memory > 'maxmemory'. Reads still work.`); return }
    n.current++
    set([...items.filter(i => i !== out), { key, used: ++clock.current, hits: 1, ttl: n.current % 2 ? 200 + n.current * 10 : null }])
    setMsg(`SET ${key} worked. ${out.key} was evicted to make room.`)
  }
  return <Stage title="Six places, and they are all taken" hint="Press an item to read it. That makes it recent and more popular." right={<Btn go onClick={add}>Add a new item</Btn>}>
    <Tabs label="Eviction policy" value={p} set={setP} items={(Object.keys(POL) as P[]).map(k => [k, k] as const)} />
    <p><b>{POL[p][0]}.</b> {POL[p][1]}</p>
    <div className="g3" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(min(100%,150px),1fr))', minHeight: 230, alignContent: 'start' }}><AnimatePresence mode="popLayout" initial={false}>{items.map(i =>
      <motion.button type="button" key={i.key} layout initial={{ scale: .6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ y: 70, opacity: 0, rotate: 8 }}
        className="panel" style={{ textAlign: 'left', border: `3px solid ${i === next ? 'var(--redis)' : 'transparent'}`, lineHeight: 1.4 }}
        onClick={() => { set(items.map(x => x === i ? { ...x, used: ++clock.current, hits: x.hits + 1 } : x)); setMsg(`GET ${i.key}: now the most recently used, with ${i.hits + 1} reads.`) }}>
        <b style={{ font: '700 18px var(--head)' }}>{i.key}</b><br /><span className="small">used {clock.current - i.used === 0 ? 'just now' : `${clock.current - i.used} steps ago`}<br />{i.hits} reads<br />{i.ttl === null ? 'no TTL' : `TTL ${i.ttl}s`}</span>
        <br /><span className="small bad" style={{ visibility: i === next ? 'visible' : 'hidden' }}><b>Next to go</b></span></motion.button>)}</AnimatePresence></div>
    <p style={{ margin: '14px 0 0', minHeight: 54 }} aria-live="polite">{msg}</p>
  </Stage>
}
export const Evict = () => <>
  <p>Expiry is about time. <b>Eviction</b> is about space. When the counter is full and you want to put something down, something else has to go. You set the size with <code>maxmemory</code> and choose the rule for who leaves.</p>
  <EvictLab />
  <Note title="Check this before you go live">The default policy is noeviction. Many people start Redis as a cache, never change it, and one day every write fails with an OOM error. For a cache, set maxmemory and allkeys-lru.</Note>
  <h2>A closer look</h2>
  <ul><li>Redis does not keep a perfect “last used” list, because that costs memory. It takes a few random keys (five by default) and evicts the best candidate among them. In practice the result is very close to perfect.</li>
    <li><b>LRU weakness:</b> a one-time job that reads everything once makes junk look recent and pushes out the good items. LFU resists this, because one read is not popularity.</li>
    <li>Redis 8.6 added an LRM rule, least recently <b>modified</b>: only writes count as “used”.</li>
    <li>A steady trickle of evictions is normal for a cache. A sudden flood, along with a falling hit rate, means it is too small.</li></ul>
  <Table head={['What you store', 'Policy']} rows={[['Only cache data', <code>allkeys-lru</code>], ['Cache with clear long-term favourites', <code>allkeys-lfu</code>], ['Cache and important data mixed', <><code>volatile-lru</code>, with a TTL on cache keys only. Two separate Redis servers are better.</>], ['Queues, locks, sessions you must keep', <><code>noeviction</code>, plus an alert on memory use</>]]} />
  <Code title="redis.conf" src={`maxmemory 2gb                  # leave room: saving to disk needs extra memory
maxmemory-policy allkeys-lru
maxmemory-samples 5            # higher is more exact, and uses more CPU`} />
  <Trade gain={['The server never runs out of memory by surprise', 'Popular data stays in by itself']} cost={['Any key might vanish, so your app must cope with a miss', 'A cache and a queue on one server need opposite rules']} />
</>

/* ---------- Persistence ---------- */
type M = 'none' | 'rdb' | 'aof' | 'always'
const MODES: Record<M, [string, string]> = {
  none: ['No saving', 'Fastest. A restart starts empty. Fine for a pure cache.'], rdb: ['Snapshot (RDB)', 'A photo of all the data now and then. Here: every 8 writes.'],
  aof: ['Log, every second (AOF)', 'Each write is added to a log, which is pushed to disk once per second.'], always: ['Log, every write (AOF)', 'Each write reaches the disk before Redis replies. Safest, slowest.'],
}
function PersistLab() {
  const [m, setM] = useState<M>('rdb')
  const [ram, setRam] = useState<number[]>([]), [disk, setDisk] = useState<number[]>([])
  const [run, setRun] = useState(false), [dead, setDead] = useState(false)
  const [msg, setMsg] = useState('Press “Start writing”. After a few writes, pull the plug.')
  const n = useRef(0)
  useTick(() => {
    const x = ++n.current, r = [...ram, x]
    setRam(r)
    if (m === 'always' || (m === 'rdb' && x % 8 === 0) || (m === 'aof' && x % 3 === 0)) setDisk(r)
    if (x >= 40) { setRun(false); setMsg('That is plenty of orders. Now pull the plug.') }
  }, m === 'always' ? 700 : 350, run && !dead)
  const reset = (x = m) => { setM(x); setRam([]); setDisk([]); setRun(false); setDead(false); n.current = 0; setMsg('Press “Start writing”. After a few writes, pull the plug.') }
  const crash = () => { setDead(true); setRun(false); setMsg(`Power cut. Everything in memory is gone. The disk holds ${disk.length} of ${n.current} orders.`) }
  const boot = () => {
    const lost = n.current - disk.length
    setRam(disk); setDead(false); n.current = disk.length
    setMsg(`Redis restarted and loaded ${disk.length} orders from disk. ${lost ? `${lost} ${lost === 1 ? 'order is' : 'orders are'} lost for good.` : 'Nothing was lost.'}`)
  }
  const box = (t: string, l: number[], k: string, ghost?: boolean) => <div className={`panel k-${k}`} style={{ borderTop: '6px solid var(--k)', minHeight: 190 }}><h3>{t} <span className="small">{l.length} orders</span></h3>
    <div className="cells" style={{ marginTop: 10 }}>{l.map(x => <span key={x} style={{ width: 28, height: 28, borderRadius: 6, background: ghost && x > disk.length ? 'var(--sun)' : 'var(--k)', color: ghost && x > disk.length ? '#1b1220' : 'var(--on)', font: '600 13px/28px var(--code)', textAlign: 'center' }}>{x}</span>)}</div></div>
  return <Stage title="Pull the plug" hint="Yellow orders are only in memory. They are what you would lose right now.">
    <Tabs label="Saving mode" value={m} set={reset} items={(Object.keys(MODES) as M[]).map(k => [k, MODES[k][0]] as const)} />
    <p>{MODES[m][1]}</p>
    <div className="g2">{dead ? <div className="panel" style={{ minHeight: 190, background: '#1b1220', color: '#fff', display: 'grid', placeItems: 'center' }}><h3>Memory: no power</h3></div> : box('Memory', ram, 'redis', true)}{box('Disk', disk, 'db')}</div>
    <p style={{ margin: '14px 0', minHeight: 54 }} aria-live="polite">{msg}</p>
    <div className="row"><Btn disabled={dead || n.current >= 40} onClick={() => setRun(!run)}>{run ? 'Pause writing' : 'Start writing'}</Btn><Btn go disabled={dead || !ram.length} onClick={crash}>Pull the plug</Btn><Btn disabled={!dead} onClick={boot}>Restart Redis</Btn><Btn onClick={() => reset()}>Start over</Btn></div>
  </Stage>
}
export const Persist = () => <>
  <p>Memory forgets everything when the power goes. So can you trust Redis with real data? It depends on what you switch on. Try each mode and pull the plug at a bad moment.</p>
  <PersistLab />
  <h2>Two ways to save, side by side</h2>
  <Table head={['', 'RDB snapshot', 'AOF log']} rows={[
    ['Like', 'A photo of the whole counter', 'A diary of every change'], ['You can lose', 'Everything since the last photo, often minutes', 'About one second (the usual setting)'],
    ['Restart speed', 'Fast: load one compact file', 'Slower: replay the log'], ['File size', 'Small', 'Bigger. Redis rewrites it now and then to shrink it'],
    ['Cost while running', 'A short extra memory and CPU load at each snapshot', 'Steady disk writing'], ['Good for', 'Backups, data you can rebuild', 'Data you’d rather not lose'],
  ]} />
  <Note title="Use both when the data matters">With both on, Redis restarts from the log because it is more complete, and you keep the snapshots as backups you can copy elsewhere.</Note>
  <h2>Why a snapshot needs spare memory</h2>
  <p>To take the photo without stopping work, Redis makes a copy of its process (a “fork”). At first both share the same memory. Whenever a value changes during the snapshot, the system copies that piece so the photo stays unchanged. With heavy writing, memory use can rise a lot, in the worst case close to double. This is why you don’t set maxmemory to all of the machine’s RAM.</p>
  <Code title="redis.conf" src={`save 3600 1 300 100 60 10000   # snapshot after 1 hour if 1 change, 5 min if 100, 1 min if 10,000
appendonly yes                 # turn on the log (off by default)
appendfsync everysec           # always | everysec | no`} />
  <Trade a="Redis as your main store: for" b="Redis as your main store: against" gain={['Very fast, and simple for data that suits its shapes', 'AOF limits loss to about a second', 'Works well for sessions, carts and live state']} cost={['The usual settings can still lose the last second', 'All data must fit in RAM', 'No rollback, no joins, few safety checks', 'For money and orders, keep the truth in a real database']} />
</>
