import { useRef, useState } from 'react'
import { cost, samePrefix, type Block } from '../engine/tiny.ts'
import { PRICED, PRICES } from '../engine/texts.ts'
import { Btn, Code, Note, Slider, Stage, Table, Tabs, Trade, useTick, type Q } from '../ui.tsx'

type Size = keyof typeof PRICES
const SIZES = Object.keys(PRICES) as Size[]
export const usd = (n: number) => n === 0 ? '$0' : n < .01 ? '$' + n.toFixed(5) : n < 100 ? '$' + n.toFixed(2) : '$' + Math.round(n).toLocaleString('en-US')
const num = (n: number) => n.toLocaleString('en-US')

/* ========== Speed ========== */
const STORY = 'The small brass lamp is a good choice for a desk. It gives a warm light, which is easy on the eyes in the evening. The arm can be moved, so the light falls just where you need it. Clean it now and then with a dry cloth, and it will stay beautiful for many years. If you like a brighter room, take the glass lamp instead. It hangs over a table and spreads its light evenly. Both come with a bulb and a two year guarantee. '.repeat(4).split(' ')
function Race() {
  const [inp, setInp] = useState(4000), [out, setOut] = useState(250), [think, setThink] = useState(0), [t, setT] = useState(0), [run, setRun] = useState(false)
  const from = useRef(0), RATE = 60, first = .4 + inp / 20000 + think / RATE, end = first + out / RATE
  const shown = Math.max(0, Math.min(out, Math.floor((t - first) * RATE))), wordsAt = (k: number) => STORY.slice(0, Math.round(k * .72)).join(' ')
  useTick(() => { const s = (performance.now() - from.current) / 1000; if (s >= end) { setT(end); setRun(false) } else setT(s) }, 60, run)
  const ch = (f: (n: number) => void) => (n: number) => { f(n); setRun(false); setT(0) }
  const box = (title: string, txt: string, wait: string, seen: number) => <div className="panel" style={{ height: 270, overflow: 'hidden', position: 'relative' }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><h3>{title}</h3><b className="mono" style={{ whiteSpace: 'nowrap' }}>{seen.toFixed(1)} s</b></div><p className="small" style={{ margin: '2px 0 8px' }}>until the customer sees something</p><p style={{ fontSize: 16 }}>{txt || <span style={{ color: 'var(--soft)' }}>{wait}</span>}</p></div>
  const wait = !t ? 'Press start.' : t < .4 + inp / 20000 ? 'Reading the prompt…' : think ? 'Thinking…' : 'Writing…'
  return <Stage title="The same answer, shown in two ways" hint="In real time. The speeds are typical, invented values: 60 tokens a second.">
    <div className="g2">{box('All at once', t >= end ? wordsAt(out) : '', t >= first ? 'Writing, but you can’t see it…' : wait, end)}{box('Streaming', wordsAt(shown), wait, first)}</div>
    <div className="meter" style={{ height: 12, margin: '14px 0 6px', display: 'flex' }} aria-hidden>{([[.4 + inp / 20000, 'var(--text)'], [think / RATE, 'var(--data)'], [out / RATE, 'var(--model)']] as const).map(([s, c], i) => { const before = i === 0 ? 0 : i === 1 ? .4 + inp / 20000 : first, done = Math.max(0, Math.min(1, s ? (t - before) / s : 0)); return <span key={i} style={{ width: s / end * 100 + '%', height: '100%' }}><i style={{ display: 'block', height: '100%', width: done * 100 + '%', background: c }} /></span> })}</div>
    <p className="small" style={{ marginBottom: 12 }}>Reading {(.4 + inp / 20000).toFixed(1)} s{think ? `, thinking ${(think / RATE).toFixed(1)} s` : ''}, writing {(out / RATE).toFixed(1)} s. Total: {end.toFixed(1)} s in both cases.</p>
    <div className="row" style={{ gap: 24 }}><Slider label="Prompt" value={inp} set={ch(setInp)} min={0} max={100000} step={2000} show={num(inp) + ' tokens'} /><Slider label="Thinking" value={think} set={ch(setThink)} min={0} max={600} step={60} show={num(think) + ' tokens'} /><Slider label="Answer" value={out} set={ch(setOut)} min={30} max={500} step={10} show={num(out) + ' tokens'} /></div>
    <div className="row" style={{ marginTop: 12 }}><Btn go onClick={() => { from.current = performance.now(); setT(.001); setRun(true) }}>{run ? 'Start again' : 'Start the race'}</Btn></div>
  </Stage>
}
export const Speed = () => <>
  <p>You order in a restaurant. In one place, everything comes together after 25 minutes. In the other, bread comes after two minutes, then the soup, then the rest. The kitchen may need the same time. But the second place <b>feels</b> much faster.</p>
  <p>A normal database query takes a few milliseconds. An answer from a model takes seconds. You can’t hide that, but you can understand where the time goes, and serve the bread first.</p>
  <Race />
  <h2>Where the time goes</h2>
  <ol><li><b>Reading.</b> The model must read your whole prompt before it can write one token. Reading is fast, as many tokens are handled at once.</li><li><b>Thinking.</b> If the model works out its answer first, those tokens are written one by one too. You wait for them, even if you never see them.</li><li><b>Writing.</b> One token after the other. <b>Twice the length takes twice the time.</b></li></ol>
  <p>Two words you will hear: <b>time to first token</b> (TTFT) is how long nothing happens. <b>Tokens per second</b> is how quickly the text then flows. Streaming improves only the first impression. The end comes at the same moment.</p>
  <Table head={['It feels slow because', 'What helps', 'What it costs']} rows={[
    ['Nothing happens for a long time', 'Streaming, and a sign that something is going on', 'You show text before you could check it'],
    ['The answer is long', 'Ask for a shorter one. This is the best trick of all', 'Less detail'],
    ['The prompt is long', 'Prompt caching, or sending less', 'Some planning'],
    ['The model thinks a lot', 'A lower effort setting for easy tasks', 'Worse on hard questions'],
    ['The model is large', 'A smaller model for the easy part', 'You must test if it is good enough'],
    ['There are five calls, one after another', 'Run those that don’t need each other at the same time', 'More complex code'],
    ['Nobody is waiting for it', 'Do it in the background, or as a cheaper batch', 'The result comes later'],
  ]} />
  <Code title="Streaming" src={{ TypeScript: `const stream = client.messages.stream({
  model: 'claude-opus-5-6',
  max_tokens: 64000,
  messages,
})
stream.on('text', text => res.write(text))   // send each piece on to the browser
const full = await stream.finalMessage()       // the complete answer, to check and to save
if (full.stop_reason !== 'end_turn') markAsIncomplete()`, Python: `with client.messages.stream(
    model="claude-opus-5-6",
    max_tokens=64000,
    messages=messages,
) as stream:
    for text in stream.text_stream:
        send_to_browser(text)               # each piece as it comes
    full = stream.get_final_message()        # the complete answer, to check and to save` }} />
  <Note title="Once shown, it can’t be taken back">With streaming, the customer reads the first sentence while the model is still writing the last. If you need to check an answer before anyone sees it, for example a price or a promise, don’t stream that part. Show a progress message instead.</Note>
  <h2>Look at the slow ones, not at the average</h2>
  <p>If 95 answers take 2 seconds and 5 take 30, the average is 3.4 seconds. It looks fine, but one customer in twenty has left. Measure the <b>95th percentile</b> (p95): the time that 95 of 100 requests stay under. Set a time limit too, and decide what the user sees when it is reached.</p>
  <Trade a="What streaming gives you" b="What it costs you" gain={['It feels quick, even when it isn’t', 'The user can stop a bad answer early, which saves money']} cost={['No check before the text is seen', 'Broken connections in the middle need care', 'It does nothing for work in the background, or for JSON your code reads']} />
</>

/* ========== Cost ========== */
function Bill() {
  const [m, setM] = useState<Size>('large'), [req, setReq] = useState(2000), [inp, setInp] = useState(3000), [out, setOut] = useState(300), [c, setC] = useState(0), [batch, setBatch] = useState(false)
  const month = (s: Size) => cost(PRICES[s], { input: inp * (1 - c), read: inp * c, output: out }) * req * 30 * (batch ? .5 : 1)
  const p = PRICES[m], k = req * 30 * (batch ? .5 : 1) / 1e6, parts: [string, number, string][] = [['Prompt, full price', inp * (1 - c) * p.input * k, 'var(--text)'], ['Prompt, from the cache', inp * c * p.read * k, 'var(--data)'], ['Answers', out * p.output * k, 'var(--model)']]
  const all = month(m)
  return <Stage title="Your monthly bill" hint={`Claude list prices from ${PRICED}, in US dollars. Prices change, so look them up before you decide.`}>
    <Tabs label="Model" value={m} set={setM} items={SIZES.map(s => [s, PRICES[s].name] as const)} />
    <div className="row" style={{ gap: '10px 24px' }}><Slider label="Requests per day" value={req} set={setReq} min={100} max={50000} step={100} show={num(req)} /><Slider label="Prompt" value={inp} set={setInp} min={100} max={50000} step={100} show={num(inp) + ' tokens'} /><Slider label="Answer" value={out} set={setOut} min={10} max={4000} step={10} show={num(out) + ' tokens'} /><Slider label="Part of the prompt from the cache" value={c} set={setC} min={0} max={.95} step={.05} show={Math.round(c * 100) + '%'} /></div>
    <label className="check" style={{ margin: '12px 0' }}><input type="checkbox" checked={batch} onChange={() => setBatch(!batch)} /><span><b>Nobody is waiting: send it as a batch</b><span className="small">Half the price, and the answers come later</span></span></label>
    <div className="g2"><div className="panel" aria-live="polite"><span className="small">Per month</span><div className="big" style={{ fontSize: 46 }}>{usd(all)}</div><span className="small">{usd(all / req / 30)} per request</span>
      <div style={{ display: 'flex', height: 26, borderRadius: 6, overflow: 'hidden', margin: '14px 0 10px' }}>{parts.map(([n, v, col]) => <i key={n} style={{ width: v / all * 100 + '%', background: col }} />)}</div>{parts.map(([n, v, col]) => <div key={n} style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 15 }}><i style={{ width: 12, height: 12, borderRadius: 3, background: col }} /><span style={{ marginRight: 'auto' }}>{n}</span><b>{usd(v)}</b></div>)}</div>
      <div className="panel"><h3 style={{ marginBottom: 10 }}>The same work on each model</h3><div className="bars">{SIZES.map(s => <div key={s}><span>{PRICES[s].name}</span><i style={{ width: month(s) / month('large') * 100 + '%', background: s === m ? 'var(--model)' : 'var(--soft)' }} /><span className="n">{usd(month(s))}</span></div>)}</div><p className="small" style={{ marginTop: 14 }}>A cheaper model is only cheaper if it does the job. A wrong answer that a person must fix can cost more than a thousand good ones.</p></div></div>
  </Stage>
}
function Snowball() {
  const [n, setN] = useState(10), T = 150, each = Array.from({ length: n }, (_, i) => 500 + T * 2 * i + T), total = each.reduce((a, b) => a + b, 0), max = 500 + T * 2 * 39 + T
  return <Stage title="Why long chats get expensive" hint="Rules of 500 tokens, and 150 tokens for each question and each answer.">
    <Slider label="Messages from the user" value={n} set={setN} min={1} max={40} show={String(n)} />
    <div style={{ display: 'flex', alignItems: 'end', gap: 3, height: 170, background: 'var(--panel)', borderRadius: 12, padding: 14, marginTop: 10 }} role="img" aria-label={`Input tokens per message, up to ${num(each[n - 1])}`}>{each.map((t, i) => <i key={i} style={{ flex: 1, maxWidth: 34, height: t / max * 100 + '%', background: 'var(--text)', borderRadius: '4px 4px 0 0' }} />)}</div>
    <p aria-live="polite" style={{ margin: '12px 0 0' }}><b>Message {n} alone sends {num(each[n - 1])} tokens. The whole chat has sent {num(total)}.</b> {n > 1 && <>Without the repetition it would be {num(500 + n * T * 2 - T)}.</>}</p>
  </Stage>
}
export const Cost = () => <>
  <p>A taxi meter runs while you drive. With a normal website you pay for the server, and one more visitor costs nearly nothing. With an LLM app the meter runs for <b>every</b> message. Success makes it more expensive.</p>
  <p>The sum itself is easy: tokens in, times the price for input, plus tokens out, times the price for output. Prices are given for a million tokens. Move the sliders and find out what really drives the bill.</p>
  <Bill />
  <Snowball />
  <p>This is the trap from “Inside a request” in numbers. Every message sends the old ones again. So twice as many messages cost about <b>four</b> times as much input. Caching softens this a lot, and a summary of the old part helps too.</p>
  <h2>How to save, in this order</h2>
  <ol><li><b>Don’t call the model</b> when a simple rule or a saved answer will do.</li><li><b>Cache the prompt.</b> It changes nothing in the answers. The next lesson shows how.</li><li><b>Send less.</b> Five good paragraphs beat fifty random ones, in quality too.</li><li><b>Ask for shorter answers.</b> Output is the expensive part.</li><li><b>Use a batch</b> when nobody is waiting.</li><li><b>Then</b> try less thinking or a smaller model, and test if the quality holds.</li></ol>
  <p>The first five cost you nothing in quality. The last one is a real trade, so make it with numbers and not with a feeling.</p>
  <Note title="Count the cost per solved problem">A cheap model that needs three tries, or leaves work for a person, is not cheap. Divide the whole cost, people included, by the number of customers who were really helped.</Note>
  <h2>Before you go live</h2>
  <ul><li>Set a <b>spending limit</b> at the provider, and an alert well below it.</li><li>Limit each user: messages per day, and the length of the input.</li><li>Save <code>usage</code> with every request, together with the feature it belongs to. Otherwise you will see a large bill and not know why.</li><li>Put a limit on every loop. An agent that calls itself all night is an expensive bug.</li></ul>
  <Trade a="Renting a model by the token" b="What to watch" gain={['No graphics cards, no fixed costs', 'Start with a few cents', 'Better models without any work from you']} cost={['The bill grows with every user', 'Prices and models change, and you must follow', 'With very high, steady traffic, running an open model yourself may be cheaper. But then you run it']} />
</>

/* ========== Prompt caching ========== */
type Item = { id: string; name: string; tokens: number; each: 'never' | 'user' | 'always'; d: string }
const ITEMS: Item[] = [
  { id: 'time', name: 'Date and time', tokens: 20, each: 'always', d: 'new each second' },
  { id: 'rules', name: 'Rules', tokens: 1500, each: 'never', d: 'the same for all' },
  { id: 'user', name: 'Customer’s name', tokens: 20, each: 'user', d: 'new for each customer' },
  { id: 'book', name: 'Product handbook', tokens: 8000, each: 'never', d: 'the same for all' },
  { id: 'q', name: 'Question', tokens: 60, each: 'always', d: 'always new' },
]
const PEOPLE = ['Tom', 'Tom', 'Mia', 'Mia', 'Ali']
function Order() {
  const [ids, setIds] = useState(ITEMS.map(i => i.id)), [n, setN] = useState(0)
  const items = ids.map(id => ITEMS.find(i => i.id === id)!)
  const req = (k: number): Block[] => items.map(i => ({ id: i.id, tokens: i.tokens, key: i.each === 'never' ? 'x' : i.each === 'user' ? PEOPLE[k] : String(k) }))
  // What may be reused is the longest beginning shared with any earlier request.
  const hit = (k: number) => Math.max(0, ...Array.from({ length: k }, (_, j) => samePrefix(req(j), req(k))))
  const tok = (k: number, a: number, b: number) => items.slice(a, b).reduce((s, i) => s + i.tokens, 0)
  const p = PRICES.large, price = (k: number) => { const h = hit(k); return cost(p, { input: 0, read: tok(k, 0, h), write: tok(k, h, items.length), output: 0 }) }
  const plain = cost(p, { input: tok(0, 0, items.length), output: 0 }), rows = Array.from({ length: n }, (_, k) => k), spent = rows.reduce((s, k) => s + price(k), 0)
  const move = (i: number, d: number) => { const x = [...ids];[x[i], x[i + d]] = [x[i + d], x[i]]; setIds(x); setN(0) }
  const best = () => { setIds(['rules', 'book', 'user', 'time', 'q']); setN(0) }
  const color = { never: 'var(--model)', user: 'var(--data)', always: 'var(--text)' }
  return <Stage title="Put the prompt in a good order" hint="Move the blocks, then send five requests. Everything after the first change must be read again." right={<Btn onClick={best}>Show the best order</Btn>}>
    <div className="g2"><div style={{ display: 'grid', gap: 7, alignContent: 'start' }}>{items.map((it, i) => <div key={it.id} className="panel" style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '7px 8px 7px 12px', borderLeft: `8px solid ${color[it.each]}` }}><span style={{ flex: 1, lineHeight: 1.25 }}><b>{it.name}</b><br /><span className="small">{num(it.tokens)} tokens, {it.d}</span></span><Btn aria-label={`Move ${it.name} up`} disabled={!i} onClick={() => move(i, -1)}>Up</Btn><Btn aria-label={`Move ${it.name} down`} disabled={i === items.length - 1} onClick={() => move(i, 1)}>Down</Btn></div>)}</div>
      <div className="panel" style={{ minHeight: 372 }}><div style={{ display: 'grid', gap: 9 }}>{PEOPLE.map((who, k) => { const h = k < n ? hit(k) : 0; return <div key={k} style={{ opacity: k < n ? 1 : .35 }}><div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}><span>Request {k + 1}, from {who}</span><b>{k < n ? usd(price(k)) : ''}</b></div><div style={{ display: 'flex', height: 20, borderRadius: 5, overflow: 'hidden', gap: 2 }}>{items.map((it, i) => <i key={it.id} style={{ flex: `${Math.max(it.tokens, 380)} 0 0`, background: k >= n ? 'var(--line)' : i < h ? 'var(--model)' : 'var(--bad)' }} />)}</div></div> })}</div>
        <p className="small" style={{ margin: '10px 0 0' }}>Green: taken from the cache. Red: read again at full price or more.</p>
        <p aria-live="polite" style={{ margin: '8px 0 0', minHeight: 54 }}>{n ? <><b>{usd(spent)} for {n} {n === 1 ? 'prompt' : 'prompts'}.</b> Without a cache: {usd(plain * n)}. {n > 1 && (spent < plain * n ? `You save ${Math.round((1 - spent / plain / n) * 100)}%.` : 'You pay extra and win nothing.')}</> : 'Nothing sent yet.'}</p></div></div>
    <div className="row" style={{ marginTop: 14 }}><Btn go disabled={n === PEOPLE.length} onClick={() => setN(n + 1)}>Send request {Math.min(n + 1, PEOPLE.length)}</Btn><Btn disabled={n === PEOPLE.length} onClick={() => setN(PEOPLE.length)}>Send all five</Btn><Btn disabled={!n} onClick={() => setN(0)}>Clear the cache</Btn></div>
  </Stage>
}
export const Caching = () => <>
  <p>You read a 300-page book aloud to a friend, and then they ask a question. For the next question you start again on page 1. Silly? That is what an app does without a cache: the model reads your complete handbook again for each question.</p>
  <p>With <b>prompt caching</b>, the provider keeps the work done for the <b>beginning</b> of your prompt. If the next request begins in exactly the same way, that part is taken from the cache. It is much cheaper, and the first word comes sooner.</p>
  <p>There is one rule, and everything follows from it: <b>it works from the start up to the first difference.</b> One changed letter, and all that comes after it must be read again. Ana’s developer has put the time at the very top. Send the five requests, then repair the order.</p>
  <Order />
  <h2>What it costs</h2>
  <p>On Claude, writing to the cache costs 1.25 times the normal input price. Reading from it costs between 0.025 and 0.1 times, depending on the model. In the picture, Opus 5.6 reads at 0.05. So a second use already pays for it. The cache is kept for five minutes after its last use, or for an hour at a higher writing price. Other providers have similar offers with other rules, and some do it without being asked.</p>
  <Code title="Switch it on" src={{ TypeScript: `const res = await client.messages.create({
  model: 'claude-opus-5-6',
  max_tokens: 16000,
  system: [
    { type: 'text', text: RULES + HANDBOOK, cache_control: { type: 'ephemeral' } },  // keep up to here
  ],
  messages: [{ role: 'user', content: \`Customer: \${name}. Now: \${now}. \${question}\` }],  // changes, so last
})
console.log(res.usage.cache_read_input_tokens)       // 0 again and again? Something changes at the top`, Python: `res = client.messages.create(
    model="claude-opus-5-6",
    max_tokens=16000,
    system=[{
        "type": "text",
        "text": RULES + HANDBOOK,
        "cache_control": {"type": "ephemeral"},      # keep up to here
    }],
    messages=[{"role": "user", "content": f"Customer: {name}. Now: {now}. {question}"}],
)
print(res.usage.cache_read_input_tokens)             # 0 again and again? Something changes at the top` }} />
  <h2>Things that quietly break the cache</h2>
  <ul><li>The time, a random id or the user’s name near the top.</li><li>A list of tools in a different order each time.</li><li>JSON whose fields change places between two requests.</li><li>Editing or deleting old messages in a chat, instead of only adding new ones.</li><li>Changing the model. Each model has its own cache.</li><li>A prompt that is too short. There is a minimum length, often around one to a few thousand tokens.</li></ul>
  <p>None of these gives an error. The app works, and only the bill is higher. So look at the number of tokens read from the cache, and set an alarm for when it drops.</p>
  <Note title="Do not mix up two kinds of cache">A <b>prompt cache</b> saves reading. The model still writes a fresh answer each time. An <b>answer cache</b>, for example in Redis, gives the saved answer to the same question again, with no model at all. That one can be out of date. The Redis course has a lesson on it.</Note>
  <Table head={['', 'Prompt cache', 'Answer cache']} rows={[['What is saved', 'The work of reading the beginning', 'The finished answer'], ['Does the answer change?', 'No, the quality is the same', 'It is old, or it fits only a similar question'], ['Who looks after it', 'The provider', 'You'], ['Best for', 'Long rules, documents, long chats', 'Questions that many people ask in the same way']]} />
  <Trade gain={['Much cheaper input when prompts share a long beginning', 'The first word comes sooner', 'No loss in quality']} cost={['You must plan the order of your prompt', 'Writing costs a little more, so single requests lose', 'It breaks without any message']} />
</>

export const quizzes: Record<string, Q[]> = {
  speed: [{ q: 'You turn on streaming. What changes?', options: ['The whole answer is ready sooner', 'The user sees the first words sooner', 'It uses fewer tokens'], answer: 1, why: 'The work is the same. Only the empty wait at the start gets shorter. To finish sooner, make the answer shorter.' }],
  cost: [{ q: 'The bill is too high. The prompt has 6,000 tokens, of which 5,500 are the same each time. What first?', options: ['Move to the smallest model', 'Shorten the answers to one sentence', 'Cache the part that stays the same'], answer: 2, why: 'It cuts most of the input cost and does not touch the quality. The other two change what the customer gets.' }],
  caching: [{ q: 'Your rules are cached, but cache_read_input_tokens is always 0. The system prompt begins with “Today is 24 December, 14:03:22”. Why?', options: ['The time changes the beginning, so nothing after it matches', 'System prompts can’t be cached', 'The cache needs an hour to start'], answer: 0, why: 'Only an identical beginning counts. Move the time to the end, or use only the date if that is enough.' }],
}
