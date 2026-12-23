import { useEffect, useReducer, useRef, useState } from 'react'
import { MiniRedis, format } from '../engine/miniRedis.ts'
import { Btn, Code, KeyView, Note, Scenarios, Stage, Table, Tabs, Trade, useTick } from '../ui.tsx'

/* ---------- 1. Why ---------- */
const SLOW = 600 // one real millisecond is stretched to 600
function Race() {
  const [t, setT] = useState(0)
  const [on, setOn] = useState(false)
  const start = useRef(0)
  useEffect(() => {
    if (!on) return
    let id = requestAnimationFrame(function f(now) {
      start.current ||= now
      const e = now - start.current
      if (e >= 12000) { setT(12000); setOn(false); return }
      setT(e); id = requestAnimationFrame(f)
    })
    return () => cancelAnimationFrame(id)
  }, [on])
  const lane = (name: string, ms: number, k: string, note: string) => {
    const lap = t / (ms * SLOW), p = lap % 1, x = lap >= 1 && p === 0 ? 0 : p < .5 ? p * 2 : 2 - p * 2
    return <div className={`panel k-${k}`} style={{ marginBottom: 12 }}>
      <div className="row" style={{ justifyContent: 'space-between' }}><span><b>{name}</b> <span className="small">{note}</span></span><span className="big">{Math.floor(lap + 1e-6)} <span className="small">answers</span></span></div>
      <div style={{ position: 'relative', height: 26, margin: '10px 8px 2px' }}>
        <div style={{ position: 'absolute', inset: '11px 0 auto', height: 4, background: 'var(--line)', borderRadius: 2 }} />
        <span className="dot" style={{ left: x * 100 + '%', top: 13, width: 24, height: 24, margin: -12 }} />
      </div>
      <div className="row small" style={{ justifyContent: 'space-between' }}><span>Your app</span><span>{name}</span></div>
    </div>
  }
  return <Stage title="Same question, two places to ask" hint={`Time is slowed ${SLOW} times so you can see it.`}
    right={<Btn go disabled={on} onClick={() => { start.current = 0; setT(0); setOn(true) }}>{t && !on ? 'Race again' : 'Start the race'}</Btn>}>
    {lane('Redis', .5, 'redis', 'about 0.5 ms, nearly all of it network travel')}
    {lane('Database', 20, 'db', 'about 20 ms, a query that joins a few tables')}
    <p className="small" style={{ margin: 0 }}>Clock: {(t / SLOW).toFixed(1)} ms of real time. These are typical figures, not a benchmark. A simple indexed database lookup can take 1 to 2 ms.</p>
  </Stage>
}

const LADDER: [string, number, string, string][] = [
  ['Read your own app’s memory', 1e-4, '1 second', 'app'],
  ['Read from a local SSD', .1, '17 minutes', 'db'],
  ['Ask Redis over the network', .5, '1 hour 23 minutes', 'redis'],
  ['Run a database query', 20, '2 days 8 hours', 'db'],
  ['Wait for an AI model to answer', 2000, '7 months 18 days', 'ai'],
]
const Ladder = () => <Stage title="If reading memory took one second" hint="Real delays scaled up by ten million. Each bar step is ten times longer than the last.">
  {LADDER.map(([n, ms, human, k]) => <div key={n} className={`k-${k}`} style={{ marginBottom: 14 }}>
    <div className="row" style={{ justifyContent: 'space-between' }}><span>{n} <span className="small">{ms < .001 ? '100 ns' : ms < 1 ? `${ms} ms` : ms >= 1000 ? `${ms / 1000} s` : `${ms} ms`}</span></span><b>{human}</b></div>
    <div style={{ height: 16, borderRadius: 5, background: 'var(--k)', width: `${4 + (Math.log10(ms) + 4) / 7.4 * 96}%`, marginTop: 4 }} />
  </div>)}
</Stage>

export const Why = () => <>
  <p>Picture a restaurant. The <b>storeroom</b> in the basement holds everything, safely, but each trip takes time. The <b>counter</b> next to the cook is small, but anything on it is in reach right away. So the cook keeps the things used all day on the counter.</p>
  <p>Your database is the storeroom: it writes to disk, holds everything and is careful. <b>Redis is the counter.</b> It is a separate program that keeps data in memory (RAM), and your app asks it for things by name.</p>
  <Race />
  <p>The name stands for <b>Re</b>mote <b>Di</b>ctionary <b>S</b>erver, and that is a good description. A dictionary maps a name (the <b>key</b>) to a thing (the <b>value</b>). “Remote” means every copy of your app, on any machine, can use the same one.</p>
  <Code title="The whole idea in three commands" src={`SET user:42:name "Ana"      # put it on the counter
GET user:42:name            # "Ana"
SET code:42 "918273" EX 60  # keep this for 60 seconds, then throw it away`} />
  <h2>How big is the difference, really?</h2>
  <p>Computer delays are too small to feel. So let’s stretch them to human size.</p>
  <Ladder />
  <Note title="Two things this chart tells you">Redis itself takes microseconds. Most of the wait is the network trip, so asking for 50 keys in one trip beats 50 separate trips. And AI calls are so slow and costly next to everything else that avoiding even a few of them pays off. That is a large part of why Redis matters in AI apps.</Note>
  <h2>Why not just use a variable in my app?</h2>
  <p>For one small app, a variable is faster than Redis and perfectly fine. It stops working when you run more than one copy of your app:</p>
  <Table head={['', 'Variable in your app', 'Redis', 'Database']} rows={[
    ['Speed', 'Fastest', 'Very fast', 'Fast to slow, depends on the query'],
    ['Shared by all copies of your app', 'No, each has its own', 'Yes', 'Yes'],
    ['Survives an app restart or deploy', 'No', 'Yes', 'Yes'],
    ['Survives a server crash', 'No', 'Mostly, if you turn on saving', 'Yes, that is its main job'],
    ['Limited by', 'One process’s memory', 'RAM, which is expensive', 'Disk, which is cheap'],
    ['Complex questions (joins, reports)', 'You write them', 'Limited', 'Excellent'],
  ]} />
  <h2>What people use it for</h2>
  <div className="g3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,280px),1fr))' }}>{[
    ['Cache', 'Keep the answer to a slow question so you don’t ask again.'],
    ['Sessions', 'Remember who is logged in, across every server.'],
    ['Rate limits', 'Stop one user from sending 10,000 requests.'],
    ['Leaderboards', 'Keep a ranking sorted while scores change.'],
    ['Queues', 'Hand slow work to a background worker.'],
    ['AI memory', 'Store chat history, reuse answers, search by meaning.'],
  ].map(([a, b]) => <div className="panel" style={{ background: 'var(--stage)' }} key={a}><h3>{a}</h3><p className="small">{b}</p></div>)}</div>
  <Trade gain={['Answers in under a millisecond on a nearby network', 'Less load on your main database', 'One shared place for fast-changing data', 'Ready-made structures such as rankings and queues']}
    cost={['One more thing to run, watch and pay for', 'Two copies of data that can disagree', 'RAM costs far more per gigabyte than disk', 'Recent writes can be lost in a crash, unless you configure against it']} />
</>

/* ---------- 2. Inside ---------- */
type Job = { id: number; who: number; cmd: string; ms: number; born: number }
const NAMES = ['Web app', 'Mobile API', 'Worker', 'AI agent']
const FAST = ['GET user:42', 'INCR views', 'HGET cart:7 qty', 'SET token abc', 'ZADD board 9 mia', 'LPOP jobs']
function Loop() {
  const [q, setQ] = useState<Job[]>([])
  const [done, setDone] = useState<(Job & { wait: number })[]>([])
  const [now, setNow] = useState(0)
  const [began, setBegan] = useState(0)
  const id = useRef(0)
  useTick(() => {
    const n = now + 50
    setNow(n)
    const cur = q[0]
    if (!cur) return
    if (n - began >= cur.ms) { setDone([{ ...cur, wait: began - cur.born }, ...done].slice(0, 7)); setQ(q.slice(1)); setBegan(n) }
  }, 50, q.length > 0)
  const add = (jobs: { cmd: string; ms: number }[]) => {
    if (!q.length) setBegan(now)
    setQ([...q, ...jobs.map(j => ({ ...j, id: ++id.current, who: id.current % 4, born: now }))].slice(0, 14))
  }
  const cur = q[0]
  return <Stage title="One worker, one line" hint="Send commands and watch them wait their turn. Slowed down a lot.">
    <div className="row" style={{ marginBottom: 16 }}>
      <Btn go onClick={() => add(FAST.map(cmd => ({ cmd, ms: 500 })))}>Send 6 quick commands</Btn>
      <Btn onClick={() => add([{ cmd: 'KEYS *', ms: 5000 }, ...FAST.slice(0, 4).map(cmd => ({ cmd, ms: 500 }))])}>Send KEYS *, then 4 quick ones</Btn>
    </div>
    <div className="g3" style={{ alignItems: 'start' }}>
      <div><h3>Waiting ({Math.max(0, q.length - 1)})</h3><div className="kv" style={{ marginTop: 8, minHeight: 300, alignContent: 'start' }}>{q.slice(1, 8).map(j =>
        <div key={j.id} className="panel mono" style={{ padding: '6px 10px' }}>{j.cmd} <span className="small">{NAMES[j.who]}</span></div>)}
        {q.length > 8 && <span className="small">and {q.length - 8} more</span>}{q.length < 2 && <span className="small">Nobody is waiting.</span>}</div></div>
      <div><h3>Running now</h3><div className="panel k-redis" style={{ marginTop: 8, border: '3px solid var(--k)', minHeight: 130 }}>
        {cur ? <><div className="big mono" style={{ fontSize: 21 }}>{cur.cmd}</div><p className="small">{cur.cmd === 'KEYS *' ? 'Walking through every key in the database. Everyone else is stuck.' : 'In and out.'}</p>
          <div className="meter"><i style={{ width: Math.min(100, (now - began) / cur.ms * 100) + '%', transition: 'none' }} /></div></> : <p className="small">Idle. Send some commands.</p>}</div></div>
      <div><h3>Finished</h3><div className="kv" style={{ marginTop: 8 }}>{done.map(j =>
        <div key={j.id} className="mono">{j.cmd} <span className={j.wait > 3000 ? 'bad' : 'small'}>waited {(j.wait / 1000).toFixed(1)}s</span></div>)}</div></div>
    </div>
  </Stage>
}

const TWO = [{ id: 'a', x: 16, y: 20, name: 'Server A', kind: 'app' as const }, { id: 'b', x: 16, y: 80, name: 'Server B', kind: 'app' as const }, { id: 'r', x: 82, y: 50, name: 'Redis', kind: 'redis' as const }]
const W: [string, string][] = [['a', 'r'], ['b', 'r']]
export const Inside = () => <>
  <p>Redis has <b>one cook</b>. No matter how many customers shout orders, a single thread takes them one by one, and finishes each before starting the next.</p>
  <p>That sounds slow. It isn’t, because each order takes around a millionth of a second: the data is already in memory. One Redis server commonly handles 100,000 or more simple commands per second.</p>
  <Loop />
  <Note title="The rule to remember">One slow command delays everybody. In production, avoid KEYS *; use SCAN, which walks through keys in small bites. Be careful with reading a whole huge list, set or hash, and with long Lua scripts.</Note>
  <h2>What happens to one command</h2>
  <ol>
    <li><b>Arrive.</b> Your app keeps a connection open and sends a short text message such as <code>GET user:42</code>.</li>
    <li><b>Notice.</b> The event loop asks the operating system “which connections have something for me?” so it can watch thousands at once.</li>
    <li><b>Run.</b> The main thread looks up the key in a big hash table. This takes the same time with ten keys or ten million.</li>
    <li><b>Reply.</b> The answer goes back on the same connection.</li>
  </ol>
  <p>Modern Redis can use extra threads to read and write the network, and does some cleanup in the background. The commands themselves still run one at a time.</p>
  <h2>The hidden gift: no half-finished work</h2>
  <p>Because commands never overlap, each one is <b>atomic</b>: it happens completely, with nothing in between. Here is why that is so useful. Two servers count a page view at the same moment:</p>
  <Scenarios label="Counting approach" items={{
    bad: { name: 'Read, then write', title: 'Two views, counted as one', nodes: TWO, wires: W, steps: [
      { say: 'The counter is 10. Two people open the page at the same instant, on two servers.', show: { r: 'views = 10', a: 'New view!', b: 'New view!' } },
      { say: 'Both servers read the counter. Both get 10.', moves: [{ from: 'r', to: 'a', label: '10' }, { from: 'r', to: 'b', label: '10' }], show: { a: 'I have 10', b: 'I have 10' } },
      { say: 'Each adds one in its own memory. Both now hold 11.', show: { a: '10 + 1 = 11', b: '10 + 1 = 11' } },
      { say: 'Both write 11.', moves: [{ from: 'a', to: 'r', label: 'SET views 11' }, { from: 'b', to: 'r', label: 'SET views 11' }], show: { r: 'views = 11' } },
      { say: 'Two people visited, the counter moved by one. This bug is called a race condition, and it only shows up under load.', hot: ['r'], show: { r: 'views = 11 (should be 12)' } }] },
    good: { name: 'INCR', title: 'Two views, counted as two', nodes: TWO, wires: W, steps: [
      { say: 'Same start. This time the servers don’t read first. They tell Redis what to do.', show: { r: 'views = 10', a: 'New view!', b: 'New view!' } },
      { say: 'Both send INCR, which means “add one”. The two commands stand in line.', moves: [{ from: 'a', to: 'r', label: 'INCR views' }, { from: 'b', to: 'r', label: 'INCR views' }] },
      { say: 'Server A’s command runs from start to end.', moves: [{ from: 'r', to: 'a', label: '11' }], show: { r: 'views = 11', a: 'Got 11' } },
      { say: 'Only then does Server B’s run. Nothing is lost.', moves: [{ from: 'r', to: 'b', label: '12' }], show: { r: 'views = 12', b: 'Got 12' }, hot: ['r'] }] },
  }} />
  <h2>Doing several things as one</h2>
  <Table head={['Tool', 'What it does', 'Use it when']} rows={[
    ['Pipeline', 'Sends many commands in one network trip. Not atomic: others may run in between.', 'You want speed, such as loading 1,000 keys'],
    ['MULTI / EXEC', 'Queues commands and runs them together, with nobody in between. No undo if one fails.', 'Several writes belong together'],
    ['Lua script or function', 'Runs your own small program inside Redis, all at once.', 'You must read, decide, then write'],
  ]} />
  <Trade gain={['Simple: no locks between commands', 'Every command is atomic', 'Predictable, very low delay']} cost={['One slow command blocks everyone', 'Command execution uses one CPU core per server', 'To go further you run more servers (see Scaling)']} />
</>

/* ---------- 3. Data types ---------- */
type T = 'string' | 'hash' | 'list' | 'set' | 'zset' | 'stream'
const TYPES: Record<T, { name: string; key: string; seed: string[]; ops: string[]; like: string; use: string; tip: string }> = {
  string: { name: 'String', key: 'views:home', seed: ['SET views:home 41'], ops: ['INCR views:home', 'INCRBY views:home 10', 'GET views:home', 'SET views:home 0', 'EXPIRE views:home 20', 'TTL views:home'],
    like: 'A sticky note with one thing written on it.', use: 'Cached pages, counters, tokens, feature flags, saved AI answers.', tip: 'It can hold text, a number, JSON or an image, up to 512 MB. Keep it far smaller than that in practice.' },
  hash: { name: 'Hash', key: 'user:42', seed: ['HSET user:42 name Ana plan free credits 10'], ops: ['HGET user:42 name', 'HSET user:42 plan pro', 'HINCRBY user:42 credits -1', 'HDEL user:42 plan', 'HGETALL user:42'],
    like: 'A small form with labelled fields.', use: 'User profiles, shopping carts, sessions, settings.', tip: 'You can change one field without rewriting the rest. With one JSON string you would have to read and replace all of it.' },
  list: { name: 'List', key: 'jobs', seed: ['RPUSH jobs email resize'], ops: ['RPUSH jobs invoice', 'LPUSH jobs urgent', 'LPOP jobs', 'RPOP jobs', 'LRANGE jobs 0 -1', 'LLEN jobs'],
    like: 'A line of people. Join or leave at either end.', use: 'Simple job queues, the latest 20 messages of a chat.', tip: 'The ends are instant. Reaching the middle of a long list is slow. Use LTRIM to keep only the newest items.' },
  set: { name: 'Set', key: 'online', seed: ['SADD online ana ben', 'SADD premium ben cleo'], ops: ['SADD online cleo', 'SADD online ana', 'SREM online ben', 'SISMEMBER online ana', 'SCARD online', 'SINTER online premium'],
    like: 'A guest list. Each name appears once, in no order.', use: 'Unique visitors, tags, who liked a post, “seen already?” checks.', tip: 'Add ana twice and see the reply: 0 means she was already there. There is a second set called premium (ben, cleo), so SINTER finds who is in both.' },
  zset: { name: 'Sorted set', key: 'board', seed: ['ZADD board 50 ana 80 ben 65 cleo'], ops: ['ZINCRBY board 20 ana', 'ZINCRBY board 20 cleo', 'ZADD board 95 dev', 'ZREVRANGE board 0 2 WITHSCORES', 'ZREVRANK board ana', 'ZREM board ben'],
    like: 'A scoreboard that re-sorts itself.', use: 'Leaderboards, trending lists, rate limiters, “run this job at 3 pm”.', tip: 'Every member has a score. Use a time as the score and you have a schedule.' },
  stream: { name: 'Stream', key: 'orders', seed: ['XADD orders * item book', 'XADD orders * item lamp'], ops: ['XADD orders * item mug', 'XADD orders * item pen', 'XLEN orders', 'XRANGE orders - +'],
    like: 'A logbook. You add to the end, and old pages stay.', use: 'Event feeds, reliable job queues, steps of an AI agent.', tip: 'The ID is the time in milliseconds plus a counter. Reading does not remove entries, so many readers can each go at their own pace.' },
}
function TypeLab() {
  const [t, setT] = useState<T>('string')
  const make = (x: T) => { const r = new MiniRedis(); TYPES[x].seed.forEach(s => r.run(s)); return r }
  const db = useRef<MiniRedis>(null!)
  db.current ??= make(t)
  const [log, setLog] = useState<[string, string][]>([])
  const [, draw] = useReducer(x => x + 1, 0)
  useTick(draw, 500)
  const reset = (x: T) => { db.current = make(x); setLog([]); setT(x) }
  const d = TYPES[t]
  return <><Tabs label="Data type" value={t} set={reset} items={(Object.keys(TYPES) as T[]).map(k => [k, TYPES[k].name] as const)} />
    <Stage title={d.name} hint={d.like} right={<Btn onClick={() => reset(t)}>Start over</Btn>}>
      <div className="g2">
        <div><p className="small">Press a command to run it</p><div className="row">{d.ops.map(o => <Btn key={o} className="b mono" onClick={() => setLog([[o, format(db.current.run(o))] as [string, string], ...log].slice(0, 4))}><span className="mono">{o}</span></Btn>)}</div></div>
        <div><KeyView db={db.current} only={d.key} />
          <div className="term" style={{ marginTop: 12, minHeight: 130 }} aria-live="polite">{log.length ? log.map(([a, b], i) => <div key={log.length + '-' + i} style={{ opacity: i ? .6 : 1, whiteSpace: 'pre-wrap' }}><span className="in">{a}</span>{'\n' + b}</div>) : 'Replies show up here.'}</div></div>
      </div>
      <div className="g2" style={{ marginTop: 18 }}><div><b>Good for</b><br />{d.use}</div><div><b>Worth knowing</b><br />{d.tip}</div></div>
    </Stage></>
}
export const Types = () => <>
  <p>Many stores only hold blobs of text. Redis understands a handful of <b>shapes</b>, and has fast commands for each. Choosing the right shape is most of the skill: the ranking, the queue or the unique count comes for free.</p>
  <TypeLab />
  <h2>Which one do I need?</h2>
  <Table head={['You want to say…', 'Use', 'Main commands']} rows={[
    ['“Store this one thing”', 'String', <code>SET GET INCR</code>], ['“Store an object, change one field”', 'Hash', <code>HSET HGET HINCRBY</code>],
    ['“First in, first out”', 'List', <code>RPUSH LPOP BLPOP</code>], ['“Is this in the group? No duplicates”', 'Set', <code>SADD SISMEMBER SINTER</code>],
    ['“Top 10” or “sort by time”', 'Sorted set', <code>ZADD ZRANGE ZREVRANK</code>], ['“Record events, process each reliably”', 'Stream', <code>XADD XREADGROUP XACK</code>],
  ]} />
  <h2>The specialists</h2>
  <p>You will need these less often, but it helps to know they exist. Since Redis 8 they all come in the box.</p>
  <Table head={['Type', 'What it answers', 'The catch']} rows={[
    ['HyperLogLog', 'Roughly how many different visitors? Uses at most 12 KB, even for billions.', 'About 0.8% error, and you cannot list the members'],
    ['Bitmap', 'Did user number 5,012 log in today? One bit each.', 'Needs number-like IDs without big gaps'],
    ['Bloom filter', 'Have I seen this before? Tiny memory.', '“No” is certain. “Yes” means “probably”'],
    ['Geospatial', 'Which drivers are within 2 km?', 'Points only, no shapes such as city borders'],
    ['JSON', 'Read or change one part of a nested document.', 'Uses more memory than a plain string'],
    ['Vector set', 'Which items mean something similar? Used for AI search.', 'Memory hungry, and results are approximate'],
  ]} />
  <h2>Naming keys</h2>
  <p>Keys are plain text and there are no folders. The habit is to use colons, from general to specific: <code>user:42:cart</code>. Agree on a pattern early, because later you will search, expire and debug by it.</p>
  <Trade gain={['Less code: Redis does the sorting and de-duplicating', 'Changes happen inside Redis, so no race conditions', 'Small collections are stored very compactly']} cost={['You must plan how you will read data before you store it', 'No joins and no foreign keys', 'One huge key is a problem: slow to read and hard to split']} />
</>
