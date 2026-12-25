import { useState } from 'react'
import { checkShape, findJson, fit, parse, sum, type Field, type Msg, type Plan } from '../engine/tiny.ts'
import { Btn, Code, Note, Slider, Stage, Table, Tabs, Trade, type Q } from '../ui.tsx'

/* ========== Inside a request ========== */
const TALK: [string, string, number][] = [
  ['Hi, I am Ana. I need a lamp for my desk.', 'Hello Ana! Do you like warm or bright light?', 14],
  ['Warm, please.', 'Then the small brass lamp fits well.', 6],
  ['How tall is it?', 'It is 38 cm tall.', 7],
  ['What is my name?', '', 7],
]
const SYS = 'You help customers of lamp-shop. Be short and friendly.', SYST = 15
function Payload() {
  const [n, setN] = useState(0), [hist, setHist] = useState(true), [sent, setSent] = useState<number[]>([])
  const T = (i: number) => TALK[i][2], R = 13
  const roll = (upto: number) => { const m: { role: 'user' | 'assistant'; content: string; t: number }[] = []; for (let i = hist ? 0 : upto - 1; i < upto; i++) { m.push({ role: 'user', content: TALK[i][0], t: T(i) }); if (i < upto - 1) m.push({ role: 'assistant', content: TALK[i][1], t: R }) } return m }
  const msgs = n ? roll(n) : [], now = SYST + msgs.reduce((a, m) => a + m.t, 0)
  const answer = (i: number) => i === 3 ? (hist ? 'Your name is Ana.' : 'I’m sorry, you haven’t told me your name.') : !hist && i === 2 ? 'How tall is what? Tell me which lamp you mean.' : !hist && i === 1 ? 'Warm what? What are you looking for?' : TALK[i][1]
  const next = () => { const k = n + 1, m = roll(k); setN(k); setSent([...sent, SYST + m.reduce((a, x) => a + x.t, 0)]) }
  const reset = (h = hist) => { setHist(h); setN(0); setSent([]) }
  return <Stage title="What is really sent" hint="Send the messages one by one, and watch the request on the right." right={<Btn onClick={() => reset()}>Start again</Btn>}>
    <Tabs label="What the app sends" value={hist ? 'y' : 'n'} set={v => reset(v === 'y')} items={[['y', 'Send the whole chat each time'], ['n', 'Send only the new message']]} />
    <div className="g2"><div className="panel" style={{ minHeight: 392, display: 'flex', flexDirection: 'column', gap: 8 }}><h3>What the customer sees</h3>
      {TALK.slice(0, n).map((t, i) => <div key={i} style={{ display: 'grid', gap: 6 }}><span style={{ justifySelf: 'end', background: 'var(--ink)', color: 'var(--bg)', borderRadius: 10, padding: '5px 12px' }}>{t[0]}</span><span className={!hist && i > 0 ? 'bad' : ''} style={{ justifySelf: 'start', background: 'var(--stage)', borderRadius: 10, padding: '5px 12px' }}>{answer(i)}</span></div>)}
      {n < TALK.length && <div style={{ marginTop: 'auto' }}><Btn go onClick={next}>Send: “{TALK[n][0]}”</Btn></div>}</div>
      <div className="panel" style={{ minHeight: 392 }}><h3 style={{ marginBottom: 8 }}>Request number {n || '…'}</h3>
        {n ? <div style={{ display: 'grid', gap: 5, fontSize: 14 }}><Row role="system" text={SYS} />{msgs.map((m, i) => <Row key={i} role={m.role} text={m.content} fresh={i === msgs.length - 1} />)}</div> : <p className="small">Nothing sent yet.</p>}</div></div>
    <p aria-live="polite" style={{ margin: '14px 0 0', minHeight: 54 }}>{n ? <><b>This request: {now} input tokens. All requests so far: {sent.reduce((a, b) => a + b, 0)}.</b> {hist ? 'The old messages are sent, and paid for, again each time.' : 'Cheap. But the model has no idea what was said before.'}</> : 'Your app, not the model, keeps the chat.'}</p>
  </Stage>
}
const Row = ({ role, text, fresh }: { role: string; text: string; fresh?: boolean }) => <div style={{ display: 'grid', gridTemplateColumns: '78px 1fr', gap: 8, padding: '5px 8px', borderRadius: 7, background: fresh ? 'var(--sun)' : 'var(--stage)', color: fresh ? '#10241b' : undefined }}><b className="mono" style={{ fontSize: 13 }}>{role}</b><span>{text}</span></div>
export const Request = () => <>
  <p>Imagine a doctor with no memory at all, who is brilliant for ten minutes. Before each visit, you must hand over the complete file: who you are, what was said last time, what was tried. Forget a page, and for the doctor it never happened.</p>
  <p>Calling a model works like this. Each call is an ordinary HTTP request that stands alone. In technical words, the API is <b>stateless</b>. The feeling of a conversation is made by <b>your app</b>, which sends the whole file each time.</p>
  <Payload />
  <h2>The parts of a request</h2>
  <Table head={['Part', 'What it is for', 'Good to know']} rows={[
    [<code>model</code>, 'Which model answers', 'Write the exact name in one place in your code, so that you can change and test it'],
    [<code>system</code>, 'The standing instructions, from you as the developer', 'Users do not see it, but do not treat it as a secret. It can leak'],
    [<code>messages</code>, 'The conversation, in turns: user and assistant', 'You keep this list, and you send it again each time'],
    [<code>max_tokens</code>, 'The longest answer you allow', 'It is a hard cut, not a wish. The model does not aim for it'],
    [<code>tools</code>, 'Functions the model may ask you to run', 'A later lesson'],
  ]} />
  <h2>The parts of an answer</h2>
  <p>You get back the text, but also two things that beginners tend to ignore. <code>usage</code> says how many tokens you paid for. And <code>stop_reason</code> says <b>why</b> the model stopped. Always look at it:</p>
  <Table head={['stop_reason', 'Meaning', 'What you do']} rows={[
    [<code>end_turn</code>, 'It was finished', 'Use the answer'],
    [<code>max_tokens</code>, 'It was cut off in the middle', 'Do not use it as if it were complete. Allow more, or ask for less'],
    [<code>tool_use</code>, 'It wants you to run a function', 'Run it, and send the result back'],
    [<code>refusal</code>, 'It declined for safety reasons', 'Tell the user politely, and keep a record'],
  ]} />
  <Code title="A complete call" src={{ TypeScript: `import Anthropic from '@anthropic-ai/sdk'
const client = new Anthropic()              // reads the key from the environment

const history: Anthropic.MessageParam[] = []

export async function reply(text: string) {
  const messages: Anthropic.MessageParam[] = [...history, { role: 'user', content: text }]
  const res = await client.messages.create({
    model: 'claude-opus-5-6',
    max_tokens: 16000,
    system: 'You help customers of lamp-shop. Be short and friendly.',
    messages,
  })
  if (res.stop_reason !== 'end_turn') throw new Error('No complete answer: ' + res.stop_reason)
  history.push({ role: 'user', content: text }, { role: 'assistant', content: res.content })
  console.log(res.usage)                    // input_tokens, output_tokens
  return res.content.map(b => (b.type === 'text' ? b.text : '')).join('')
}`, Python: `import anthropic
client = anthropic.Anthropic()               # reads the key from the environment

history = []

def reply(text):
    messages = history + [{"role": "user", "content": text}]
    res = client.messages.create(
        model="claude-opus-5-6",
        max_tokens=16000,
        system="You help customers of lamp-shop. Be short and friendly.",
        messages=messages,
    )
    if res.stop_reason != "end_turn":
        raise RuntimeError(f"No complete answer: {res.stop_reason}")
    history.append({"role": "user", "content": text})
    history.append({"role": "assistant", "content": res.content})
    print(res.usage)                         # input_tokens, output_tokens
    return "".join(b.text for b in res.content if b.type == "text")` }} />
  <p>Other providers use slightly different names, but the same ideas: a model, instructions, a list of turns, a limit, and a reason for stopping. Some also offer to keep the conversation on their side. That saves you sending it, but you still pay for the tokens the model reads.</p>
  <Note title="The key never goes into the browser">A key in your front-end code can be read by every visitor, and then they spend your money. The browser talks to <b>your</b> server, and your server talks to the model.</Note>
  <Trade gain={['Every call is independent, so it is easy to repeat, test and spread over servers', 'You decide exactly what the model sees']} cost={['You must store and send the history yourself', 'Long chats get more expensive with each message', 'Forgetting to send something is a silent bug']} />
</>

/* ========== Context window ========== */
const LINES: [string, number][] = [['My order number is 4417.', 60], ['Do you have brass lamps?', 90], ['And in green?', 70], ['Tell me more about bulbs.', 160], ['Can I dim them?', 110], ['How do I clean brass?', 140], ['Do you ship to Norway?', 100], ['What does that cost?', 90], ['Do you do gift wrapping?', 80], ['How long does it take?', 90]]
const HIST: Msg[] = LINES.map(([text, tokens], i) => ({ id: i, who: 'user', text, tokens }))
function Window() {
  const [n, setN] = useState(3), [limit, setLimit] = useState(500), [plan, setPlan] = useState<Plan>('all'), [note, setNote] = useState(false), [ask, setAsk] = useState(false)
  const h = HIST.slice(0, n), extra: Msg[] = note ? [{ id: -2, who: 'note', text: 'Facts: order 4417', tokens: 15 }] : []
  const r = fit(h, limit - sum(extra), plan), sent = [...extra, ...r.sent], used = sum(sent), knows = note || r.sent.some(m => m.id === 0)
  const act = (f: () => void) => { f(); setAsk(false) }
  const msg = !r.ok ? 'The request is refused: it is too long for the window. The customer sees an error.' : knows ? 'Your order number is 4417.' : plan === 'summary' ? 'You mentioned an order, but I don’t have its number here. Could you tell me again?' : 'I’m sorry, I don’t see an order number in our conversation.'
  return <Stage title="Fill up the window" hint="Each message includes its answer. The first one holds a fact that matters." right={<Btn onClick={() => act(() => { setN(3); setLimit(500); setPlan('all'); setNote(false) })}>Reset</Btn>}>
    <Tabs label="When it is full" value={plan} set={p => act(() => setPlan(p))} items={[['all', 'Do nothing'], ['drop', 'Drop the oldest'], ['summary', 'Summarise the old part']]} />
    <label className="check" style={{ marginBottom: 14 }}><input type="checkbox" checked={note} onChange={() => act(() => setNote(!note))} /><span><b>Keep important facts apart</b><span className="small">Your app saves the order number, and always sends it at the top</span></span></label>
    <div className="row" style={{ gap: 24 }}><Slider label="Messages so far" value={n} set={v => act(() => setN(v))} min={1} max={LINES.length} show={String(n)} /><Slider label="Size of the window (tiny, for show)" value={limit} set={v => act(() => setLimit(v))} min={250} max={1000} step={50} show={limit + ' tokens'} /></div>
    <div style={{ position: 'relative', background: 'var(--panel)', borderRadius: 10, height: 74, marginTop: 12, overflow: 'hidden', border: `3px solid ${r.ok ? 'var(--model)' : 'var(--bad)'}`, display: 'flex' }} role="img" aria-label={`${used} of ${limit} tokens used`}>{sent.map(m => <div key={m.id} style={{ width: m.tokens / Math.max(limit, used) * 100 + '%', background: m.id === 0 || m.id === -2 ? 'var(--sun)' : m.who === 'note' ? 'var(--data)' : 'var(--text)', color: m.id === 0 || m.id === -2 ? '#10241b' : 'var(--on)', borderRight: '2px solid var(--panel)', fontSize: 13, lineHeight: 1.2, padding: '6px 5px', overflow: 'hidden' }}>{m.id === -2 ? 'facts' : m.who === 'note' ? 'summary' : m.id + 1}</div>)}</div>
    <p style={{ margin: '8px 0 14px', minHeight: 54 }}><b className={r.ok ? '' : 'bad'}>{used} of {limit} tokens.</b> {r.gone.length ? `Not sent any more: message${r.gone.length > 1 ? 's 1 to ' + r.gone.length : ' 1'}.` : 'Everything is sent.'} {n > 1 && 'The yellow part holds the order number.'}</p>
    <Btn go onClick={() => setAsk(true)}>Ask: “What was my order number?”</Btn>
    <div className="panel" aria-live="polite" style={{ marginTop: 12, minHeight: 62 }}>{ask ? <b className={r.ok && knows ? 'good' : 'bad'}>{msg}</b> : <span className="small">The answer appears here.</span>}</div>
  </Stage>
}
export const Context = () => <>
  <p>Think of a desk. Everything the model can use must lie on it: your rules, the chat, the documents, and the answer it is writing right now. What is not on the desk does not exist for it. And the desk has a fixed size.</p>
  <p>That desk is the <b>context window</b>, measured in tokens. Large models today often have room for hundreds of thousands of tokens, and some for a million. Ours is tiny, so that you can fill it.</p>
  <Window />
  <h3>Try this</h3>
  <ol><li>Leave “Do nothing” on and add messages until it breaks.</li><li>Switch to “Drop the oldest” and ask for the order number.</li><li>Switch to “Summarise”. A summary keeps the story, but often loses exact numbers.</li><li>Now keep the important fact apart. It costs 15 tokens, and it always works.</li></ol>
  <h2>A big window does not solve it</h2>
  <p>If a million tokens fit, why not send everything? Three reasons:</p>
  <ul><li><b>Money.</b> You pay for every token on the desk, in every request.</li><li><b>Time.</b> More to read means a longer wait before the first word.</li><li><b>Focus.</b> On a full desk, things get overlooked. Models tend to use a fact less well when it is buried in a lot of other text. This effect is often called <b>context rot</b>. Newer models are better at it, but not free of it.</li></ul>
  <p>So the skill is not to fill the window. It is to put the <b>right</b> things in it. People call this <b>context engineering</b>, and it matters more than clever wording.</p>
  <Table head={['Way', 'Good for', 'What you lose']} rows={[
    ['Send everything', 'Short chats', 'Money and speed, later it breaks'],
    ['Drop the oldest', 'Small talk, simple helpers', 'Early facts, without a warning'],
    ['Summarise (also called compaction)', 'Long chats and agents', 'Details. And the summary itself is written by a model, so it can be wrong'],
    ['Keep facts in a database', 'Names, order numbers, choices', 'You must decide what counts as a fact'],
    ['Search and add only what fits', 'Large collections of documents', 'If the search misses, the model never sees it (see the RAG lesson)'],
  ]} />
  <Note title="The answer needs room too">In many models, input and output share one window. If the desk is full of documents, there may be little space left to write, and the answer is cut off.</Note>
  <Trade a="What a large window gives you" b="What it costs you" gain={['Whole contracts or code files in one go', 'Less work to pick and cut']} cost={['Higher cost per request, again and again', 'Slower first word', 'Facts in the middle can be missed', 'It hides a weak design until the bill arrives']} />
</>

/* ========== Prompts ========== */
type P = 'role' | 'who' | 'rules' | 'data' | 'miss' | 'ex'
const PIECE: [P, string, string, string][] = [
  ['role', 'Say what the job is', 'Not “be an expert”, but what to do', 'You write replies to customers of lamp-shop, an online shop for lamps.'],
  ['who', 'Say who reads it, and how long', 'Length and tone', 'The reader is a customer, not a technician. Write at most 3 short sentences.'],
  ['rules', 'Give the reason for a rule', 'It then also fits cases you forgot', 'Never promise a delivery date, because we depend on the courier.'],
  ['data', 'Mark where the data is', 'Tags keep facts and orders apart', '<order>\nBrass lamp, sent on Tuesday, courier: DHL\n</order>'],
  ['miss', 'Say what to do when unsure', 'Give it a way out', 'If the answer is not in <order>, say that you will pass the question on to Ana.'],
  ['ex', 'Show an example', 'The strongest way to show style', '<example>\nQ: Can I still change the colour?\nA: Hi! It is already packed, so I can’t change it. You can return it for free within 30 days.\n</example>'],
]
function Builder() {
  const [on, setOn] = useState<P[]>([]), [q, setQ] = useState<'when' | 'bulb'>('when')
  const h = (p: P) => on.includes(p)
  const reply = q === 'when'
    ? !h('data') ? (h('miss') ? 'Hi! I can’t see your order here, so I will pass your question on to Ana.' : h('rules') ? 'Your order is being processed and is on its way! The courier decides the exact day.' : 'Your order is being processed and will arrive in 2 to 3 business days!')
      : h('rules') ? (h('ex') ? 'Hi! Your brass lamp left us on Tuesday with DHL. I can’t promise a day, but DHL can tell you where it is.' : 'Your brass lamp was sent on Tuesday with DHL. We can’t promise an exact delivery date, as that depends on the courier.')
        : 'Your brass lamp was sent on Tuesday with DHL and will arrive by Friday.'
    : h('miss') ? (h('ex') ? 'Hi! I don’t have the bulb details here, so I will ask Ana to get back to you.' : 'I don’t have information about the bulb. I will pass your question on to Ana.') : 'Yes, a 60 W bulb works perfectly with this lamp!'
  const long = !h('who'), pre = !h('role') ? 'Dear Sir or Madam, thank you for reaching out to us today! ' : '', post = long ? ' Please don’t hesitate to contact us if you have any further questions. We value your business and are always here to help you with all of your lighting needs!' : ''
  const tests: [string, boolean][] = q === 'when'
    ? [['Says when it was sent, from the real order', h('data')], ['Promises no date', h('rules') || (!h('data') && h('miss'))], ['Short', !long], ['Sounds like lamp-shop', h('role') && (h('ex') || h('who'))]]
    : [['Does not invent an answer', h('miss')], ['Says what happens next', h('miss')], ['Short', !long], ['Sounds like lamp-shop', h('role') && (h('ex') || h('who'))]]
  return <Stage title="Build a prompt, piece by piece" hint="The replies are written by hand to show typical behaviour. A real model varies." right={<div className="row"><Btn onClick={() => setOn([])}>None</Btn><Btn onClick={() => setOn(PIECE.map(p => p[0]))}>All</Btn></div>}>
    <Tabs label="Question from the customer" value={q} set={setQ} items={[['when', '“When does my lamp arrive?”'], ['bulb', '“Can I use a 60 W bulb?”']]} />
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 230px), 1fr))', gap: 8 }}>{PIECE.map(([id, t, d]) => <label className="check" key={id}><input type="checkbox" checked={h(id)} onChange={() => setOn(h(id) ? on.filter(x => x !== id) : [...on, id])} /><span><b>{t}</b><span className="small">{d}</span></span></label>)}</div>
    <div className="g2" style={{ marginTop: 14 }}><div className="panel" style={{ minHeight: 340 }}><h3 style={{ marginBottom: 8 }}>The prompt</h3><div className="mono" style={{ whiteSpace: 'pre-wrap', lineHeight: 1.5, display: 'grid', gap: 10 }}>{PIECE.filter(p => h(p[0])).map(p => <span key={p[0]}>{p[3]}</span>)}<span style={{ color: 'var(--text)' }}>{q === 'when' ? 'When does my lamp arrive?' : 'Can I use a 60 W bulb?'}</span></div></div>
      <div className="panel" aria-live="polite" style={{ minHeight: 340 }}><h3 style={{ marginBottom: 8 }}>A typical reply</h3><p>{pre}{reply}{post}</p><ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>{tests.map(([t, ok]) => <li key={t} className={ok ? 'good' : 'bad'}><b>{ok ? 'Yes: ' : 'No: '}</b>{t}</li>)}</ul></div></div>
  </Stage>
}
export const Prompts = () => <>
  <p>You hand a task to a new colleague on their first day. They are clever and willing, but they know nothing about your shop. If you say “answer this customer”, you get something polite and generic. If you say what the job is, who reads it, and what to do when unsure, you get something useful.</p>
  <p>A prompt is that hand-over note. There are no magic words. Test yours with this question: <b>could a smart person who has never been here do the job with only this note?</b></p>
  <Builder />
  <p>Notice the bulb question. The model does not know, and without a way out it says yes. In this case that answer is not only wrong, it could be dangerous. The line “if you don’t know, do this” is often the most useful line in the whole prompt.</p>
  <h2>What works, and what is mostly superstition</h2>
  <Table head={['Works', 'Why']} rows={[
    ['Say what you want, not only what you don’t want', '“Write in plain sentences” is easier to follow than “no lists”'],
    ['Give the reason', 'A model can apply a reason to a case you did not think of'],
    ['Show two or three examples, all different', 'Examples beat descriptions. But the model copies everything in them, also what you did not intend'],
    ['Put documents in tags, such as <policy>…</policy>', 'It can tell your words from the words it should read'],
    ['Let it think before it answers', 'Good for hard questions. Many models have a setting for this'],
  ]} />
  <Table head={['Less useful than people say', 'Why']} rows={[
    ['IMPORTANT!!! NEVER EVER', 'Newer models follow calm instructions well. Shouting can make them overdo it'],
    ['“You are a world-class expert with 30 years of experience”', 'A role helps with tone. It does not add knowledge'],
    ['A prompt of four pages, grown over a year', 'Old rules start to contradict each other. Clean it up like code'],
    ['Asking “are you sure?”', 'It may give up a right answer just to agree with you'],
  ]} />
  <Note title="A prompt is code">Keep it in Git, not in a chat window. Give it a version. Change one thing at a time. And test it on more than the one example you have in your head. The lesson on evals shows how.</Note>
  <Code title="A prompt that holds up" src={`You write replies to customers of lamp-shop, an online shop for lamps.
The reader is a customer, not a technician. Write at most 3 short sentences.

Never promise a delivery date, because we depend on the courier.
If the answer is not in <order>, say that you will pass the question on to Ana.

<order>
{order as JSON}
</order>

<question>
{the customer's text}
</question>`} />
  <Trade gain={['The cheapest and fastest thing you can change', 'No training, no new system, instant results']} cost={['A long prompt costs tokens on every call', 'A change that fixes one case can break another', 'A prompt tuned for one model may do worse on the next', 'It is a request, not a guarantee. Rules that must hold belong in code']} />
</>

/* ========== Structured output ========== */
const F: Field[] = [{ name: 'item', type: 'string' }, { name: 'price', type: 'number' }, { name: 'urgent', type: 'string', oneOf: ['yes', 'no'] }]
const REPLY: Record<string, [string, string]> = {
  good: ['Clean', '{"item": "brass lamp", "price": 49, "urgent": "no"}'],
  chat: ['Chatty', 'Sure! Here is the data you asked for:\n\n{"item": "brass lamp", "price": 49, "urgent": "no"}\n\nLet me know if you need anything else.'],
  type: ['Wrong type', '{"item": "brass lamp", "price": "49 euros", "urgent": "not really"}'],
  miss: ['Something missing', '{"item": "brass lamp", "urgent": "no"}'],
  cut: ['Cut off', '{"item": "brass lamp", "price": 49, "urg'],
  lie: ['Perfect shape, wrong value', '{"item": "brass lamp", "price": 4900, "urgent": "no"}'],
}
type S = 'raw' | 'find' | 'shape' | 'sense'
function Gate() {
  const [k, setK] = useState('good'), [on, setOn] = useState<Record<S, boolean>>({ raw: true, find: false, shape: false, sense: false })
  const txt = REPLY[k][1], p = parse(on.find ? findJson(txt) : txt), bad = p.ok ? checkShape(p.value, F) : [], price = p.ok ? (p.value as { price?: unknown }).price : 0
  const steps: [string, boolean | null, string][] = [['Read it as JSON', p.ok, p.ok ? 'It is valid JSON.' : p.why]]
  if (on.shape) steps.push(['Check fields and types', p.ok ? !bad.length : null, !p.ok ? 'Not reached.' : bad.join('. ') || 'All fields are there, with the right types.'])
  const okShape = p.ok && !(on.shape && bad.length)
  if (on.sense) steps.push(['Check against the shop', okShape ? price === 49 : null, !okShape ? 'Not reached.' : price === 49 ? 'The price matches the catalogue.' : `The catalogue says 49, the reply says ${JSON.stringify(price) ?? 'nothing'}.`])
  const passed = steps.every(s => s[1]), truth = k === 'good' || k === 'chat'
  const end = passed ? truth ? ['Saved, and correct', 'good'] : ['Saved, but wrong. Nobody will notice today', 'bad'] : truth ? ['Rejected, although the data was fine', 'bad'] : ['Stopped. Try again, or ask a person', 'good']
  return <Stage title="The gate between the model and your database" hint="Real checks run on each reply. Choose a reply, then switch checks on.">
    <Tabs label="Reply from the model" value={k} set={setK} items={Object.keys(REPLY).map(x => [x, REPLY[x][0]] as const)} />
    <pre className="panel mono" style={{ minHeight: 150, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{txt}</pre>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 230px), 1fr))', gap: 8, margin: '12px 0' }}>{([['find', 'Cut the JSON out of the text', 'Ignores friendly words around it'], ['shape', 'Check the shape', 'Fields, types, allowed words'], ['sense', 'Check the meaning', 'Compare with your own data']] as const).map(([id, t, d]) => <label className="check" key={id}><input type="checkbox" checked={on[id]} onChange={() => setOn({ ...on, [id]: !on[id] })} /><span><b>{t}</b><span className="small">{d}</span></span></label>)}</div>
    <div className="panel" aria-live="polite" style={{ minHeight: 214 }}>{steps.map(([t, ok, d]) => <div key={t} style={{ display: 'grid', gridTemplateColumns: 'minmax(110px, 190px) 1fr', gap: 12, padding: '7px 0', borderBottom: '1px solid var(--line)' }}><b>{t}</b><span className={ok === null ? 'small' : ok ? 'good' : 'bad'}>{d}</span></div>)}<p className={end[1]} style={{ fontSize: 20, fontWeight: 700, margin: '14px 0 0' }}>{end[0]}</p></div>
  </Stage>
}
export const Structured = () => <>
  <p>When you ask a person for their address, “oh, near the station, you can’t miss it” is a fine answer. When a <b>form</b> asks, it needs street, number and city, each in its own box. Your code is like the form.</p>
  <p>Often you don’t want a nice text at all. You want to read an email, and get an object: which lamp, what price, is it urgent. The usual format is <b>JSON</b>. The trouble is that a model writes text that <i>looks</i> like JSON. Most of the time it is. Your code meets the other times too.</p>
  <Gate />
  <p>Go through all six replies with all checks on. The last one is the important one. It is perfect JSON with the right types, and it is wrong. <b>Only a check against your own data finds it.</b></p>
  <h2>Let the provider force the shape</h2>
  <p>You do not have to beg for JSON in the prompt. The large providers offer <b>structured outputs</b>: you send a description of the shape, called a <b>JSON schema</b>, and at each step the model may only pick tokens that fit it. The chatty text, the wrong types and the missing fields then nearly disappear. A cut-off or refused answer can still happen, so keep looking at the stop reason.</p>
  <Code title="Read an email into an object" src={{ TypeScript: `import Anthropic from '@anthropic-ai/sdk'
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod'
import { z } from 'zod'

const Order = z.object({
  item: z.string(),
  price: z.number(),
  urgent: z.enum(['yes', 'no']),
})

const client = new Anthropic()
const res = await client.messages.parse({
  model: 'claude-opus-5-6',
  max_tokens: 16000,
  messages: [{ role: 'user', content: 'Read the order from this email:\\n' + email }],
  output_config: { format: zodOutputFormat(Order) },
})
if (res.stop_reason !== 'end_turn' || !res.parsed_output) throw new Error('No usable answer')

const order = res.parsed_output              // typed as { item, price, urgent }
const lamp = await db.lamps.findByName(order.item)
if (!lamp || lamp.price !== order.price) await askAPerson(order)   // the check only you can do`, Python: `import anthropic
from typing import Literal
from pydantic import BaseModel

class Order(BaseModel):
    item: str
    price: float
    urgent: Literal["yes", "no"]

client = anthropic.Anthropic()
res = client.messages.parse(
    model="claude-opus-5-6",
    max_tokens=16000,
    messages=[{"role": "user", "content": "Read the order from this email:\\n" + email}],
    output_format=Order,
)
if res.stop_reason != "end_turn" or res.parsed_output is None:
    raise RuntimeError("No usable answer")

order = res.parsed_output                    # an Order object
lamp = db.find_lamp(order.item)
if lamp is None or lamp.price != order.price:
    ask_a_person(order)                      # the check only you can do` }} />
  <h2>Design a shape that is easy to fill</h2>
  <ul><li>Give each field a clear name and a short description.</li><li>Use a fixed list of words where you can: <code>low</code>, <code>medium</code>, <code>high</code>.</li><li><b>Allow “not known”.</b> If the price is not in the email, and the shape demands a number, the model must invent one. You forced it to.</li><li>Keep it small. Two simple calls are often better than one with forty fields.</li></ul>
  <Note title="Valid is not the same as true">A schema checks the shape of an answer, like a form that accepts only digits in the phone field. It cannot know if that is your phone number.</Note>
  <Trade gain={['The model becomes a normal part of your program', 'Errors show up at the gate, not weeks later in the data']} cost={['You must plan the shape, and change it with care', 'A strict shape leaves no place for “it depends”, unless you add one', 'It can hide doubt: a wrong value looks as tidy as a right one']} />
</>

export const quizzes: Record<string, Q[]> = {
  request: [
    { q: 'In your chat app, the model forgets what was said one message ago. What is the most likely bug?', options: ['The model is too small', 'Only the newest message is sent', 'The temperature is too high'], answer: 1, why: 'The API remembers nothing between calls. If you do not send the earlier turns, they never happened.' },
    { q: 'An answer ends in the middle of a sentence. What do you look at first?', options: ['The stop reason', 'The system prompt', 'The version of the SDK'], answer: 0, why: 'max_tokens as stop reason means it hit your limit. Raise it, or ask for a shorter answer.' }],
  context: [{ q: 'A helper forgets the customer’s allergy in long chats. The best fix?', options: ['A model with a larger window', 'Asking users to repeat it now and then', 'Save it as a fact, and send it with every request'], answer: 2, why: 'A larger window delays the problem and raises the cost. A fact that matters should not depend on luck.' }],
  prompts: [{ q: 'The bot invents answers when the document doesn’t cover a question. Which line helps most?', options: ['“You are the best support agent in the world.”', '“If it is not in the document, say so and offer to ask Ana.”', '“NEVER make mistakes!!!”'], answer: 1, why: 'It gives the model something else to do. The other two do not say what to do in that case.' }],
  structured: [{ q: 'You use structured outputs. The reply fits the schema perfectly. What do you still need?', options: ['Nothing, the schema guarantees it', 'A second prompt that asks for JSON', 'A check of the values against your own data'], answer: 2, why: 'The schema guards the shape. Only your data knows if lamp 4417 exists and costs 49.' }],
}
