import { useEffect, useReducer, useRef, useState } from 'react'
import { MiniRedis, format, tokenize, type Reply } from '../engine/miniRedis.ts'
import { Btn, KeyView, Note, Quiz, Stage, Table, Tabs, Trade, useTick, type Q } from '../ui.tsx'

/* ---------- decision helper ---------- */
const ASKS: [string, number, string, string][] = [
  // question, weight for yes, reason if yes, reason if no
  ['Is the same data read again and again?', 2, 'Repeated reads are what a cache is good at.', 'Little reuse means a cache mostly misses.'],
  ['Is getting it slow or costly (heavy query, outside service, AI call)?', 2, 'Skipping slow or paid work is a real gain.', 'If it is already fast, there is little to win.'],
  ['Do several servers need to share fast-changing state (sessions, limits, locks)?', 2, 'Shared, atomic state is a Redis strength.', ''],
  ['Do you need a live ranking, queue, or unique counter?', 1, 'Redis has a ready-made type for that.', ''],
  ['Would a few seconds of old or lost data do real harm?', -3, 'Keep the truth in a database. Redis may only be a helper here.', 'You can live with small gaps, so the main risk is acceptable.'],
  ['Is the data much bigger than the RAM you can pay for?', -3, 'Keep it on disk. Put only the popular part in Redis.', ''],
  ['Do you need joins, reports or ad-hoc searches on it?', -2, 'That is a job for a SQL database.', ''],
]
function Decide() {
  const [a, setA] = useState<(boolean | null)[]>(ASKS.map(() => null))
  const n = a.filter(x => x !== null).length
  const score = a.reduce<number>((s, x, i) => s + (x ? ASKS[i][1] : 0), 0)
  const plus = a.some((x, i) => x && ASKS[i][1] > 0), minus = a.some((x, i) => x && ASKS[i][1] < 0)
  const v = n < ASKS.length ? null : !plus ? ['Skip Redis for now', 'Nothing here needs it. Use your database, and add an index if something is slow.'] : minus ? ['Use both', 'Keep the truth in a database, and use Redis in front of it for the fast or shared part.'] : score >= 4 ? ['Redis is a good fit', 'Your answers match what it does best.'] : ['Maybe, but measure first', 'There is some benefit. Check that the problem is real before adding a system.']
  return <Stage title="Should I use Redis here?" hint="Think of one feature you want to build, then answer for it." right={<Btn onClick={() => setA(ASKS.map(() => null))}>Clear answers</Btn>}>
    <div className="kv">{ASKS.map(([q], i) => <div className="panel row" key={q} style={{ justifyContent: 'space-between', padding: '8px 14px' }}><span style={{ flex: '1 1 300px' }}>{q}</span><div className="tabs" style={{ margin: 0 }} role="group" aria-label={q}>{([[true, 'Yes'], [false, 'No']] as const).map(([b, t]) => <button type="button" key={t} aria-pressed={a[i] === b} onClick={() => setA(a.map((x, j) => j === i ? b : x))}>{t}</button>)}</div></div>)}</div>
    <div className="note" style={{ margin: '18px 0 0', maxWidth: 'none', minHeight: 110 }} aria-live="polite">{v ? <><b className="t" style={{ fontSize: 24 }}>{v[0]}</b><p style={{ marginBottom: 8 }}>{v[1]}</p><ul style={{ margin: 0 }}>{a.map((x, i) => [i, x ? ASKS[i][2] : ASKS[i][3]] as const).filter(x => x[1]).map(([i, t]) => <li key={i}>{t}</li>)}</ul></> : <><b className="t">{n} of {ASKS.length} answered</b><p>Your answer appears here, with the reasons.</p></>}</div>
  </Stage>
}
export const Tradeoffs = () => <>
  <p>Knowing what to pick, and what you give up for it, is the skill that stays valuable when an AI writes much of the code. An AI will happily add Redis to anything. You are the one who has to ask whether it should be there.</p>
  <h2>The five trades you always make</h2>
  <Table head={['You get', 'You pay with', 'It goes wrong when']} rows={[
    ['Speed, because data is in RAM', 'Money, as RAM costs far more per gigabyte than disk', 'You store everything “just in case”'],
    ['Quick answers from a copy', 'Freshness, as a copy can be out of date', 'Prices or permissions are cached too long'],
    ['Fast writes', 'Safety, as the last second may be lost', 'Redis is the only place an order is saved'],
    ['Simplicity: one command at a time', 'One slow command stops everybody', 'Someone runs KEYS * in production'],
    ['A calmer database', 'One more system that can break', 'The app crashes as soon as Redis is away'],
  ]} />
  <Decide />
  <h2>Redis next to the alternatives</h2>
  <Table head={['Option', 'Choose it when', 'Choose Redis instead when']} rows={[
    ['A variable in your app', 'One server, small data, fine to lose on restart', 'Several servers must agree'],
    ['PostgreSQL or MySQL', 'It is the truth: users, orders, money. Also handles small queues, and vectors with pgvector.', 'You have very hot reads, or counters that change all the time'],
    ['Memcached', 'You want only a simple cache, using many CPU cores', 'You need rankings, queues, saving to disk or atomic scripts'],
    ['Kafka', 'Huge event streams kept for weeks, many teams reading', 'Modest volume and you already run Redis'],
    ['RabbitMQ or SQS', 'A queue is the core of your product, with routing and retries', 'Simple background jobs'],
    ['DynamoDB', 'Large data, few milliseconds is fine, nothing to run yourself', 'You need under a millisecond, or richer types'],
    ['A CDN', 'Same file or page for everybody, close to the user', 'Data differs per user or changes quickly'],
  ]} />
  <h2>Redis, Valkey and licences</h2>
  <p>In March 2024 Redis changed its licence, and it was no longer open source by the usual definition. The Linux Foundation then started <b>Valkey</b>, a fork of Redis 7.2.4 that stays under the permissive BSD licence. In May 2025, Redis 8 added the open source <b>AGPLv3</b> licence as an option.</p>
  <p>For learning it hardly matters: the commands you see here work in both. For a project, check two things. Does your company accept AGPL? And do you need newer features? The two have been drifting apart since the split, so the extras (such as vector search) differ.</p>
  <h2>Before you let an AI add Redis to your code</h2>
  <ul><li>What is the source of truth, and can everything in Redis be rebuilt from it?</li><li>Does every cache key have a TTL?</li><li>What does the user see when Redis is down?</li><li>Who deletes or refreshes the copy when the data changes?</li><li>Are maxmemory and an eviction policy set?</li><li>Is any command slow when there are a million keys?</li><li>Could one user ever see another user’s cached data?</li></ul>
  <Trade a="Good reasons to add it" b="Bad reasons to add it" gain={['You measured a slow or costly step that repeats', 'Several servers must share live state', 'You need a ranking, limit or queue right now']} cost={['“Every serious app has it”', 'A query is slow because an index is missing', 'You might need to scale one day']} />
</>

/* ---------- practice ---------- */
const CASES: Q[] = [
  { q: 'An online shop’s product page takes 400 ms because of a heavy query. Products change about once a day. What do you do first?', options: ['Move all products to Redis and drop the database', 'Check the query and its indexes, then cache the page data with a TTL', 'Set up a Redis Cluster'], answer: 1, why: 'An index may fix it for free. If it is still slow, cache-aside with a TTL fits: many reads, few changes. A cluster solves a size problem you don’t have.' },
  { q: 'A game has 2 million players and shows each their exact rank, live.', options: ['SQL: count the players with a higher score on each page view', 'A sorted set with ZADD and ZREVRANK', 'A list that you sort after each game'], answer: 1, why: 'A sorted set stays in order and finds a rank in a handful of steps, even with millions of members. Keep the scores in a database too, so you can rebuild it.' },
  { q: 'Two shoppers buy the last concert ticket at the same moment. Where should the final decision be made?', options: ['In a database transaction or with a unique constraint', 'With a Redis lock only', 'With a cached “tickets left” number'], answer: 0, why: 'Overselling is a correctness problem. A lock can expire at a bad moment and a cached number can be old. Redis can absorb the rush in front, but the database decides.' },
  { q: 'You are launching a free AI chatbot. What worries you most, and what helps?', options: ['Slow HTML. Cache the page.', 'One person or bot running up the bill. A token budget per user in Redis.', 'Too many rows. Shard the database.'], answer: 1, why: 'Each call costs money, so abuse is the first risk. INCRBY the tokens used on a per-user key with a TTL, and check it before calling the model.' },
  { q: 'Your semantic cache answers “What is the balance on my account?” from another customer’s earlier question. What went wrong?', options: ['The similarity rule was too strict', 'The TTL was too short', 'Personal answers were put in a shared cache'], answer: 2, why: 'The questions really are the same, so no similarity setting can save you. Include the user in the key, or do not cache personal answers at all.' },
  { q: 'An order was placed. Email, stock and statistics must each react, even if one is restarting.', options: ['Pub/Sub', 'A stream with one group per service', 'A list that all three read from'], answer: 1, why: 'Pub/Sub forgets anyone who is offline. In a list each message goes to only one reader. In a stream every group reads everything, at its own pace.' },
  { q: 'At 9:00 each day your database spikes. A nightly job fills the cache at 8:00 with a one hour TTL.', options: ['The database needs more memory', 'All keys expire together. Add jitter, or refresh before they expire.', 'Redis evicts too early'], answer: 1, why: 'This is an avalanche. The time matches exactly: 8:00 plus one hour. Random extra time on each TTL spreads the load.' },
  { q: 'Your app has 200 users, one server and one Postgres. Pages load in 80 ms. A teammate wants Redis “to be ready to scale”.', options: ['Say yes, it can’t hurt', 'Say not yet, and write down what would change your mind', 'Say yes, but only as a cluster'], answer: 1, why: 'It can hurt: another system to run, and stale data bugs, with no gain today. Decide on a signal, such as “when we add a second server” or “when pages pass 300 ms”.' },
  { q: 'Redis restarts at lunch and everyone is logged out. What was missing?', options: ['A longer session TTL', 'Persistence, a replica, or both', 'The allkeys-lru policy'], answer: 1, why: 'Sessions lived only in memory. AOF would bring them back after a restart, and a replica could take over at once. An eviction policy would even remove sessions when memory fills up.' },
]
export const Practice = () => <><p>Real situations, with three believable choices each. Before you press one, say out loud <b>why</b>, and what you would give up. That habit is worth more than the right answer.</p><Quiz items={CASES} /></>

/* ---------- playground ---------- */
const TRY: [string, string[]][] = [
  ['Login code', ['SET code:42 918273 EX 30', 'GET code:42', 'TTL code:42']], ['Shopping cart', ['HSET cart:7 apple 2 bread 1', 'HINCRBY cart:7 apple 1', 'HGETALL cart:7']], ['Leaderboard', ['ZADD board 50 ana 80 ben 65 cleo', 'ZINCRBY board 40 ana', 'ZRANGE board 0 2 REV WITHSCORES']],
  ['Lock', ['SET lock:job A1 NX EX 20', 'SET lock:job B1 NX EX 20', 'GET lock:job']], ['Job queue', ['RPUSH jobs email resize report', 'LPOP jobs', 'LRANGE jobs 0 -1']], ['Rate limit', ['INCR limit:ana', 'EXPIRE limit:ana 10', 'INCR limit:ana', 'TTL limit:ana']],
]
async function real(args: string[]): Promise<Reply> {
  const r = await fetch('/api/redis', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ args }) })
  const j = await r.json()
  if (!r.ok) throw new Error(j.error)
  return j.reply
}
type Ln = { c: '' | 'in' | 'er'; t: string }
export function Playground() {
  const [mode, setMode] = useState<'sim' | 'real'>('sim')
  const [lines, setLines] = useState<Ln[]>([{ c: '', t: 'Type a command, or pick a recipe. HELP lists what the practice engine knows.' }])
  const [cmd, setCmd] = useState(''), [busy, setBusy] = useState(false)
  const db = useRef<MiniRedis>(null!); db.current ??= new MiniRedis()
  const hist = useRef<string[]>([]), at = useRef(0), out = useRef<HTMLDivElement>(null)
  const [, draw] = useReducer(x => x + 1, 0)
  useTick(draw, 500, mode === 'sim')
  useEffect(() => { if (out.current) out.current.scrollTop = out.current.scrollHeight }, [lines])
  const say = (...l: Ln[]) => setLines(x => [...x, ...l].slice(-200))
  const run = async (list: string[]) => {
    if (busy) return
    setBusy(true)
    for (const line of list) {
      say({ c: 'in', t: '> ' + line })
      try {
        const args = tokenize(line)
        if (!args.length) continue
        const r = mode === 'sim' ? db.current.exec(args) : await real(args)
        say({ c: r.t === 'err' ? 'er' : '', t: format(r) })
      } catch (e) { say({ c: 'er', t: (e as Error).message }); break }
    }
    setBusy(false)
  }
  const swap = async (m: 'sim' | 'real') => {
    setMode(m)
    if (m === 'sim') { setLines([{ c: '', t: 'Practice engine, running inside this page.' }]); return }
    setLines([{ c: '', t: 'Looking for Redis on port 6390…' }])
    try { await real(['PING']); say({ c: '', t: 'Connected to your real Redis.' }) }
    catch { say({ c: 'er', t: 'No Redis found on port 6390.\n\n1. Start Docker Desktop\n2. In this project folder run: npm run redis:up\n3. Press “Real Redis” again\n\nThe practice engine works without any of this.' }) }
  }
  return <>
    <p>Reading only gets you so far. Type commands and watch what changes in memory. The practice engine can’t break anything, so press everything.</p>
    <Tabs label="Engine" value={mode} set={swap} items={[['sim', 'Practice engine'], ['real', 'Real Redis (Docker)']]} />
    <Stage title="Your Redis">
      <div className="row" style={{ marginBottom: 14 }}>{TRY.map(([n, l]) => <Btn key={n} disabled={busy} onClick={() => run(l)}>{n}</Btn>)}</div>
      <div className="g2" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,360px),1fr))' }}>
        <div className="term"><div className="out" ref={out} tabIndex={0} role="log" aria-label="Output">{lines.map((l, i) => <div key={i} className={l.c}>{l.t}</div>)}</div>
          <form onSubmit={e => { e.preventDefault(); if (!cmd.trim() || busy) return; hist.current.push(cmd); at.current = hist.current.length; run([cmd]); setCmd('') }}><span className="in" aria-hidden>&gt;</span>
            <input id="cmd" aria-label="Redis command" autoComplete="off" autoCapitalize="off" spellCheck={false} placeholder="SET hello world" value={cmd} onChange={e => setCmd(e.target.value)}
              onKeyDown={e => { const d = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0; if (d && hist.current.length) { e.preventDefault(); at.current = Math.max(0, Math.min(hist.current.length, at.current + d)); setCmd(hist.current[at.current] ?? '') } }} /></form></div>
        <div>{mode === 'sim' ? <div style={{ maxHeight: 460, overflowY: 'auto' }}><KeyView db={db.current} /></div> : <div className="panel"><h3>You are on the real thing</h3><p>Every command works here, not only the common ones. Try <code>INFO memory</code>, <code>MEMORY USAGE board</code> or <code>OBJECT ENCODING board</code>.</p><p>Data is kept between restarts. <code>FLUSHALL</code> empties this Redis.</p></div>}</div>
      </div>
    </Stage>
    <h2>Challenges</h2>
    <ol><li>Store a value that disappears after 10 seconds. Watch it go.</li><li>Build a top three for your favourite films. Then change one score so the order flips.</li><li>Use INCR on a key that holds a word. Read the error. Why does it make sense?</li><li>Make two sets, “likes coffee” and “likes tea”, and find who likes both.</li><li>Take a lock, then try to take it again with a different value. When can the second one win?</li><li>Set a TTL, overwrite the key with a plain SET, then check the TTL. What happened?</li></ol>
    <Note title="Next step: build something">Take a small project you already have and add one thing: a cached slow query or a rate limit. Then switch Redis off and see what breaks. You will learn more from that hour than from any page.</Note>
  </>
}

/* ---------- cheat sheet ---------- */
const GLOSS: [string, string][] = [
  ['Key / value', 'The name, and the thing stored under it.'], ['TTL', 'Time to live. Seconds until a key disappears.'], ['Hit / miss', 'Found in the cache, or not.'], ['Hit rate', 'Hits divided by all lookups.'], ['Eviction', 'Removing keys because memory is full.'], ['Expiry', 'Removing keys because their time is up.'], ['Atomic', 'Happens fully or not at all, with nothing in between.'], ['Race condition', 'A bug where the result depends on who comes first.'], ['Pipeline', 'Many commands in one network trip.'], ['RDB / AOF', 'Snapshot file / log of every write.'], ['Replica', 'A live copy of another server.'], ['Failover', 'A replica takes over from a dead primary.'], ['Shard / slot', 'A part of the data / one of 16,384 key groups.'], ['Idempotent', 'Safe to do twice.'], ['Jitter', 'A bit of randomness, so things don’t happen all at once.'], ['Embedding', 'A list of numbers that captures meaning.'], ['RAG', 'Look up facts first, then let the AI answer with them.'], ['Source of truth', 'The one place that is right when copies disagree.'],
]
export const Cheat = () => {
  const [f, setF] = useState('')
  const g = GLOSS.filter(x => x.join(' ').toLowerCase().includes(f.trim().toLowerCase()))
  return <>
    <h2 style={{ marginTop: 0 }}>Commands by job</h2>
    <Table head={['Job', 'Commands']} rows={[['Store with expiry', <code>SET key value EX 300</code>], ['Only if absent', <code>SET key value NX EX 30</code>], ['Count', <code>INCR key, INCRBY key 10</code>], ['Object', <code>HSET key field value, HGETALL key</code>], ['Queue', <code>RPUSH key job, BLPOP key 5</code>], ['Unique group', <code>SADD key member, SISMEMBER key member</code>], ['Ranking', <code>ZADD key score member, ZRANGE key 0 9 REV WITHSCORES</code>], ['Events', <code>XADD key * field value, XREADGROUP …</code>], ['Time left', <code>TTL key</code>], ['Look around safely', <code>SCAN 0 MATCH user:* COUNT 100</code>]]} />
    <h2>Avoid in production</h2>
    <Table head={['Avoid', 'Because', 'Do this']} rows={[[<code>KEYS *</code>, 'Blocks everyone while it reads every key', <code>SCAN</code>], [<code>FLUSHALL</code>, 'Deletes everything, at once', 'Delete by pattern with SCAN and UNLINK'], [<><code>DEL</code> on a huge key</>, 'Blocks while freeing the memory', <code>UNLINK</code>], [<><code>HGETALL</code> or <code>SMEMBERS</code> on big keys</>, 'Slow, and a large reply', <><code>HSCAN</code>, <code>SSCAN</code>, or fetch only some fields</>], ['Open to the internet', 'Bots find it within hours', 'Private network, password (ACL), TLS']]} />
    <h2>Checklist before going live</h2>
    <ul><li>maxmemory and an eviction policy are set on purpose</li><li>Every cache key has a TTL, with jitter</li><li>Not reachable from the internet, password on, TLS on</li><li>The app works, slowly, without Redis, and Redis calls have short timeouts</li><li>One shared connection or a pool, not a new connection per request</li><li>Saving is switched on if losing the data would hurt</li><li>Alerts on memory, hit rate, evictions and slow commands</li></ul>
    <h2>Words to know</h2>
    <label><span className="small">Find a word</span><input id="gl" type="text" value={f} onChange={e => setF(e.target.value)} style={{ maxWidth: 360, display: 'block' }} /></label>
    {g.length ? <Table head={['Word', 'Meaning']} rows={g} /> : <p style={{ marginTop: 18 }}>No word matches “{f}”. Try a shorter one.</p>}
    <h2>Where to go next</h2>
    <ul><li><a href="https://redis.io/docs/latest/develop/data-types/" target="_blank" rel="noreferrer">Redis docs: data types</a></li><li><a href="https://redis.io/docs/latest/develop/reference/eviction/" target="_blank" rel="noreferrer">Redis docs: key eviction</a></li><li><a href="https://redis.io/docs/latest/operate/oss_and_stack/management/persistence/" target="_blank" rel="noreferrer">Redis docs: persistence</a></li><li><a href="https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html" target="_blank" rel="noreferrer">Martin Kleppmann: how to do distributed locking</a></li><li><a href="https://valkey.io/" target="_blank" rel="noreferrer">Valkey, the BSD-licensed fork</a></li></ul>
  </>
}
