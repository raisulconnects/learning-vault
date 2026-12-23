import { useState } from 'react'
import { Btn, Code, Note, Scenario, Slider, Stage, Table, Trade, type NodeDef } from '../ui.tsx'

const N: NodeDef[] = [{ id: 'u', x: 10, y: 50, phone: [50, 8], name: 'Ana', kind: 'user' }, { id: 'a', x: 36, y: 50, phone: [50, 34], name: 'Your app', kind: 'app' }, { id: 'l', x: 67, y: 12, phone: [15, 65], name: 'Limits', kind: 'redis', idle: 'budget:ana' }, { id: 'm', x: 89, y: 32, phone: [31, 91], name: 'Chat memory', kind: 'redis', idle: '12 messages' }, { id: 's', x: 89, y: 61, phone: [69, 91], name: 'Answer cache', kind: 'redis', idle: 'by meaning' }, { id: 'v', x: 67, y: 86, phone: [85, 65], name: 'Documents', kind: 'redis', idle: 'vectors' }, { id: 'ai', x: 36, y: 90, phone: [85, 12], name: 'AI model', kind: 'ai', idle: 'slow, paid' }]
export const AiApp = () => <>
  <p>An AI model has three awkward habits. It is <b>slow</b> (seconds). It is <b>expensive</b> (you pay per token). And it is <b>forgetful</b>: the model itself remembers nothing between two requests, so your app has to send everything it should know, every time.</p>
  <p>Redis helps with all three, which is why it turns up in so many AI systems. Follow one chat message. The four red boxes are all <b>one Redis</b>, doing four jobs.</p>
  <Scenario title="One message to a support chatbot" height={400} nodes={N} wires={[['u', 'a'], ['a', 'l'], ['a', 'm'], ['a', 's'], ['a', 'v'], ['a', 'ai']]} steps={[
    { say: 'Ana asks a shop’s chatbot a question.', moves: [{ from: 'u', to: 'a', label: 'Can I return it?' }], show: { u: 'Can I return it?', a: 'New message' } },
    { say: 'First, protect the wallet. Has Ana used up her daily token budget? This is the rate limiter from before.', moves: [{ from: 'a', to: 'l', label: 'budget left?' }], show: { l: '4,100 of 20,000 used' } },
    { say: 'What does “it” mean? The model cannot know. The app loads the last messages of this chat from Redis: Ana was asking about a lamp.', moves: [{ from: 'm', to: 'a', label: 'last 12 messages', phoneAt: .68 }], show: { m: '“…the brass lamp”', a: 'it = brass lamp' } },
    { say: 'Did someone already ask the same thing in other words? The app looks for an answer with a similar meaning. Not this time. When it is found, you skip every step below.', moves: [{ from: 'a', to: 's', label: 'similar question?', phoneAt: .32 }], show: { s: 'No match' } },
    { say: 'Next, find facts. The question becomes a list of numbers (a vector) and Redis returns the closest paragraphs from the shop’s documents. This is called RAG, retrieval-augmented generation.', moves: [{ from: 'v', to: 'a', label: 'top 3 paragraphs' }], show: { v: 'Return policy, page 2' } },
    { say: 'Only now does the app call the model, with the question, the chat and the facts. This is the slow and paid step.', moves: [{ from: 'a', to: 'ai', label: 'question + facts' }], show: { ai: 'Thinking, 2 s', a: 'Waiting' }, hot: ['ai'] },
    { say: 'The answer streams back to Ana.', moves: [{ from: 'ai', to: 'a' }, { from: 'a', to: 'u', label: 'Yes, 30 days' }], show: { u: 'Yes, within 30 days', ai: 'Done' } },
    { say: 'Finally the app updates Redis: add to the chat, store the answer for the next person, count the tokens. A few quick writes.', moves: [{ from: 'a', to: 'm', label: 'save chat' }, { from: 'a', to: 's' }, { from: 'a', to: 'l' }], show: { m: '14 messages', s: '1 new answer', l: '5,300 of 20,000 used', a: 'Done' }, hot: ['m', 's', 'l'] }]} />
  <h2>What to use for each AI job</h2>
  <Table head={['Job', 'Redis type', 'Why Redis fits', 'Think twice if']} rows={[
    ['Chat history', 'List or stream, with a TTL', 'Read on every message, must be fast', 'You must keep chats for years. Then also save them in a database.'],
    ['Reuse answers', 'Vector index and strings', 'Saves whole model calls', 'Answers are personal or change by the minute'],
    ['Reuse embeddings', 'String or hash, key = hash of the text', 'Same text gives the same vector, so it is safe', 'Texts almost never repeat'],
    ['Search your documents (RAG)', 'Vector set or query engine', 'Fast, close to your other data', 'Tens of millions of vectors on a small budget'],
    ['Agent steps', 'Stream', 'Survives a crash, can be resumed', 'Runs last for days and need strict guarantees'],
    ['Token budgets', 'Counter with a TTL', 'Atomic, shared by all servers', 'It is for billing. Then record it in a database as well.'],
    ['Stream an answer to the browser', 'Stream', 'Page reload? Carry on where it stopped', 'Your app is a single small server'],
  ]} />
  <h2>Two kinds of memory for an agent</h2>
  <div className="g2"><div className="panel" style={{ background: 'var(--stage)' }}><h3>Short-term: this conversation</h3><p>The last messages and the current task. Read them all, in order, and let them expire after some quiet hours.</p><code>LRANGE chat:91 -20 -1</code></div>
    <div className="panel" style={{ background: 'var(--stage)' }}><h3>Long-term: what I know about you</h3><p>Facts such as “Ana is vegetarian”. You store each with a vector and fetch only the few that fit the question.</p><code>VSIM memory:ana …</code></div></div>
  <Code title="Short-term chat memory" src={{ JavaScript: `const key = \`chat:\${chatId}\`
await redis.multi()
  .rPush(key, JSON.stringify({ role: 'user', text }))
  .lTrim(key, -50, -1)          // keep the newest 50
  .expire(key, 60 * 60 * 24)    // forget after a quiet day
  .exec()

const history = (await redis.lRange(key, -20, -1)).map(s => JSON.parse(s))`, Python: `key = f"chat:{chat_id}"
with r.pipeline(transaction=True) as p:
    p.rpush(key, json.dumps({"role": "user", "text": text}))
    p.ltrim(key, -50, -1)         # keep the newest 50
    p.expire(key, 60 * 60 * 24)   # forget after a quiet day
    p.execute()

history = [json.loads(s) for s in r.lrange(key, -20, -1)]` }} />
  <Note title="Don’t mix this up with prompt caching">Many AI providers can cache the start of your prompt on their side. That makes repeated long prompts cheaper, but the model still runs. A cache in Redis skips the model call altogether. They work well together.</Note>
  <Trade gain={['Faster answers and fewer paid calls', 'One system for memory, search, limits and queues', 'State is shared, so any server can continue a chat']} cost={['Chats are personal data: set TTLs, access rules and a way to delete them', 'Vectors use a lot of RAM', 'For a prototype, Postgres alone may be plenty']} />
</>

/* ---------- semantic cache ---------- */
type Pt = { t: string; x: number; y: number }
const SAVED: (Pt & { a: string })[] = [
  { t: 'How do I reset my password?', x: 22, y: 26, a: 'Click “Forgot password” on the login page.' }, { t: 'How do I cancel my order?', x: 63, y: 30, a: 'Open Orders and press Cancel.' },
  { t: 'What are your opening hours?', x: 26, y: 78, a: 'Every day from 9 to 18.' }, { t: 'Do you ship to Norway?', x: 80, y: 74, a: 'Yes, in 5 to 7 days.' }]
const ASK: (Pt & { right: number | null })[] = [
  { t: 'I forgot my password, help', x: 27, y: 31, right: 0 }, { t: 'When are you open?', x: 31, y: 73, right: 2 }, { t: 'How do I track my order?', x: 71, y: 40, right: null }, { t: 'Can I get this sent to Oslo?', x: 74, y: 66, right: 3 }, { t: 'Tell me a joke', x: 47, y: 57, right: null }]
const sim = (a: Pt, b: Pt) => Math.max(0, 1 - Math.hypot(a.x - b.x, a.y - b.y) / 100)
function SemMap() {
  const [q, setQ] = useState(0), [th, setTh] = useState(90)
  const ask = ASK[q]
  const best = SAVED.map((s, i) => ({ s, i, v: sim(ask, s) })).sort((a, b) => b.v - a.v)[0]
  const hit = best.v * 100 >= th, good = hit ? best.i === ask.right : ask.right === null
  const tally = ASK.map(k => { const b = SAVED.map((s, i) => [sim(k, s), i]).sort((a, b) => b[0] - a[0])[0]; return b[0] * 100 < th ? 'miss' : b[1] === k.right ? 'hit' : 'wrong' })
  return <Stage title="A map of meaning" hint="Closer together means more similar. A sketch: real embeddings have hundreds or thousands of directions, not two.">
    <div className="g2" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,340px),1fr))' }}>
      <div className="panel" style={{ position: 'relative', aspectRatio: '1', padding: 0, overflow: 'hidden' }} role="img" aria-label={`The closest saved question is ${best.s.t}, similarity ${best.v.toFixed(2)}`}>
        <span style={{ position: 'absolute', left: ask.x + '%', top: ask.y + '%', width: 2 * (100 - th) + '%', aspectRatio: '1', transform: 'translate(-50%,-50%)', borderRadius: '50%', background: 'color-mix(in oklab,var(--sun) 40%,transparent)', border: '2px solid var(--sun)', transition: 'all .3s' }} />
        {SAVED.map((s, i) => <span key={s.t} style={{ position: 'absolute', left: s.x + '%', top: s.y + '%' }}><i className="dot k-redis" style={{ outline: hit && i === best.i ? '4px solid var(--ink)' : 'none' }} /><span className="small" style={{ position: 'absolute', width: 120, left: -60, bottom: 10, textAlign: 'center', color: 'var(--ink)', lineHeight: 1.2, fontSize: 13 }}>{s.t}</span></span>)}
        <i className="dot k-app" style={{ left: ask.x + '%', top: ask.y + '%', width: 22, height: 22, margin: -11, transition: 'all .4s' }} />
      </div>
      <div><p style={{ marginBottom: 8 }}><b>Pick a new question</b> (the blue dot)</p><div className="kv">{ASK.map((a, i) => <Btn key={a.t} aria-pressed={i === q} style={{ textAlign: 'left', ...(i === q ? { background: 'var(--app)', borderColor: 'var(--app)', color: 'var(--on)' } : {}) }} onClick={() => setQ(i)}>{a.t}</Btn>)}</div>
        <div style={{ marginTop: 18 }}><Slider label="How similar must it be?" value={th} set={setTh} min={70} max={99} show={(th / 100).toFixed(2)} /></div></div>
    </div>
    <div className="panel" style={{ marginTop: 16, minHeight: 124 }} aria-live="polite"><h3 className={good ? 'good' : 'bad'}>{hit ? good ? 'Hit: instant answer, no model call' : 'Wrong hit: a confident answer to a different question' : good ? 'Miss, and rightly so: ask the model' : 'Missed chance: a good answer was there, but the rule is too strict'}</h3>
      <p>Closest saved question: “{best.s.t}”, similarity {best.v.toFixed(2)}. {hit && <>Ana sees: “{best.s.a}”</>}</p></div>
    <p style={{ margin: '14px 0 0' }}>With this setting, of the five questions: <b>{tally.filter(x => x === 'hit').length} reused correctly</b>, <b>{tally.filter(x => x === 'miss').length} sent to the model</b>, <b className={tally.includes('wrong') ? 'bad' : ''}>{tally.filter(x => x === 'wrong').length} answered wrongly</b>.</p>
  </Stage>
}
function Money() {
  const [n, setN] = useState(20000), [h, setH] = useState(30), [c, setC] = useState(10)
  const all = n * 30 * c / 1000, save = all * h / 100
  const usd = (x: number) => '$' + Math.round(x).toLocaleString()
  return <Stage title="What could it save?" hint="Put in your own numbers. The starting values are made up. Embedding and Redis costs are not included."><div className="row" style={{ gap: 24, marginBottom: 18 }}><Slider label="Questions per day" value={n} set={setN} min={1000} max={200000} step={1000} show={n.toLocaleString()} /><Slider label="Answered from the cache" value={h} set={setH} min={0} max={80} show={h + '%'} /><Slider label="Cost of one model call" value={c} set={setC} min={1} max={100} show={'$' + (c / 1000).toFixed(3)} /></div>
    <div className="g3"><div className="panel"><span className="small">Model bill per month, no cache</span><div className="big">{usd(all)}</div></div><div className="panel"><span className="small">With the cache</span><div className="big">{usd(all - save)}</div></div><div className="panel"><span className="small">Saved</span><div className="big good">{usd(save)}</div></div></div></Stage>
}
function VecMem() {
  const [m, setM] = useState(1), [d, setD] = useState(1536)
  const gb = (b: number) => { const g = m * 1e6 * d * b / 1e9; return g < 1 ? Math.round(g * 1000) + ' MB' : g.toFixed(1) + ' GB' }
  return <Stage title="How much memory do vectors need?" hint="Numbers only. The search index, IDs and text come on top."><div className="row" style={{ gap: 24, marginBottom: 18 }}><Slider label="Vectors stored" value={m} set={setM} min={.1} max={50} step={.1} show={m.toFixed(1) + ' million'} /><Slider label="Numbers in each vector" value={d} set={setD} min={256} max={3072} step={256} show={String(d)} /></div>
    <div className="g3">{([['Full precision', 4, '4 bytes per number'], ['8-bit', 1, '1 byte, nearly as accurate. The default for vector sets.'], ['Binary', 1 / 8, '1 bit, tiny but rough']] as const).map(([a, b, t]) => <div className="panel" key={a}><h3>{a}</h3><div className="big">{gb(b)}</div><span className="small">{t}</span></div>)}</div></Stage>
}
export const Semantic = () => <>
  <p>A normal cache needs the exact same key. But people rarely type the same sentence twice: “I forgot my password” and “How do I reset my password?” want the same answer.</p>
  <p>An <b>embedding model</b> turns a sentence into a long list of numbers, like coordinates on a map where similar meanings sit close together. A <b>semantic cache</b> looks for a saved question near the new one.</p>
  <SemMap />
  <Note title="Try this">Choose “How do I track my order?” and slowly lower the slider. At about 0.87 it matches “How do I cancel my order?”. The words are close, but the answer is wrong. That is the central trade-off: a loose rule saves more money and gives more wrong answers.</Note>
  <h2>Is it worth it?</h2>
  <Money />
  <p>Hit rates differ a lot. A help desk that hears the same 200 questions can do very well. A coding assistant, where nearly each request is new, may see almost none. Log your real questions for a week and measure before you build it.</p>
  <h2>How to do it safely</h2>
  <ul><li><b>Start strict,</b> check a sample of hits by hand, then loosen little by little.</li><li><b>Never share personal answers.</b> “Where is my order?” has a different answer for each person. Put the user or company into the key, or don’t cache it.</li><li><b>Clear it when facts change.</b> New return policy? Old answers must go. Always set a TTL.</li><li><b>Keep models apart.</b> Vectors from different embedding models cannot be compared. Changing the model means starting again.</li><li><b>Try exact match first.</b> A plain GET on the hash of the text is cheaper and never wrong in this way.</li></ul>
  <Code title="Vector sets in Redis 8 (tiny vectors, just to show the shape)" src={`VADD questions VALUES 3 0.12 0.80 0.35 q:reset-password
VADD questions VALUES 3 0.90 0.10 0.22 q:cancel-order

VSIM questions VALUES 3 0.15 0.77 0.36 WITHSCORES COUNT 1
# 1) "q:reset-password"
# 2) a score from 0 to 1, where 1 means identical direction

GET answer:q:reset-password    # the text itself, stored with a TTL`} />
  <h2>The hidden price: RAM</h2>
  <VecMem />
  <Table head={['Your situation', 'A sensible choice']} rows={[['You already use Postgres, under a million or so vectors', 'pgvector. One system less.'], ['You already use Redis, and speed matters', 'Redis vector sets, or the query engine if you filter by many fields'], ['Hundreds of millions of vectors', 'A dedicated vector database that keeps most data on disk'], ['A few hundred documents', 'Just compare them all in memory. No database needed.']]} />
  <Trade gain={['Repeat questions are answered in milliseconds', 'Lower model bill', 'Works even when the words differ']} cost={['Can return a wrong answer with full confidence', 'Each question still needs an embedding call', 'Needs tuning, checking and cleaning']} />
</>
