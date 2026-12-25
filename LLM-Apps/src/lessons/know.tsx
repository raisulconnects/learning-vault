import { useMemo, useState } from 'react'
import { WordModel, keywordSearch, meaningSearch, words } from '../engine/tiny.ts'
import { CAPITALS, POLICY } from '../engine/texts.ts'
import { Btn, Code, Note, Scenarios, Slider, Stage, Table, Tabs, Trade, type NodeDef, type Q } from '../ui.tsx'

/* ========== Why models make things up ========== */
const PLACE = { france: 'Paris', kenya: 'Nairobi', australia: 'Canberra', atlantis: '' } as const
type Pl = keyof typeof PLACE
const cap = (s: string) => s[0].toUpperCase() + s.slice(1)
function Capitals() {
  const [c, setC] = useState<Pl>('france'), [src, setSrc] = useState(false), [out, setOut] = useState(false), [guess, setGuess] = useState('')
  const list = useMemo(() => { const m = new WordModel(CAPITALS); if (src) m.train('the capital of australia is canberra. the capital of france is paris. the capital of kenya is nairobi.', 40); return { m, l: m.next(words(`the capital of ${c} is`)) } }, [c, src])
  const known = list.m.known(words(`the capital of ${c} is`)), top = list.l[0], unsure = known < 3, says = out && unsure ? 'I don’t know' : cap(top.w), right = PLACE[c] ? says === PLACE[c] : says === 'I don’t know'
  const act = (f: () => void) => { f(); setGuess('') }
  return <Stage title="Ask the tiny model for a capital" hint="The same kind of model as before, trained on a few lines about cities. Nothing here is staged.">
    <Tabs label="Country" value={c} set={v => act(() => setC(v))} items={(Object.keys(PLACE) as Pl[]).map(k => [k, cap(k)] as const)} />
    <div className="g2"><div className="panel" style={{ minHeight: 318 }}><p style={{ fontSize: 20, marginBottom: 8 }}>The capital of {cap(c)} is <b className={guess ? right ? 'good' : 'bad' : ''}>{guess || '…'}</b></p>{!guess && <Btn go onClick={() => setGuess(says)}>Let it answer</Btn>}
      <div aria-live="polite">{guess && <p style={{ marginTop: 12 }}>{right ? (c === 'atlantis' ? 'Good. It has never seen Atlantis, and now it may say so.' : c === 'australia' ? 'Right, because the fact was in front of it.' : 'Right. It has seen this sentence several times.') : c === 'atlantis' ? 'Atlantis is a legend. The model has never seen the word. But after “is” there always came a city, so it writes a city.' : 'Wrong. The training text mentions Sydney four times and Canberra once. The popular word beat the right one.'}</p>}
        {guess && !right && <p>There was no error, no warning, and the sentence is perfect.</p>}</div></div>
      <div className="panel" style={{ minHeight: 318 }}><h3 style={{ marginBottom: 8 }}>What it sees inside</h3><div className="bars">{list.l.slice(0, 5).map(x => <div key={x.w}><span>{cap(x.w)}</span><i style={{ width: x.p * 100 + '%' }} /><span className="n">{Math.round(x.p * 100)}%</span></div>)}</div><p className="small" style={{ marginTop: 12 }}>It recognised the last {known === 1 ? 'word' : known + ' words'} of the question{unsure ? ` only. “${cap(c)}” means nothing to it.` : '.'}</p></div></div>
    <div className="g2" style={{ marginTop: 12 }}><label className="check"><input type="checkbox" checked={src} onChange={() => act(() => setSrc(!src))} /><span><b>Give it the facts</b><span className="small">Put a list of capitals in front of it</span></span></label><label className="check"><input type="checkbox" checked={out} onChange={() => act(() => setOut(!out))} /><span><b>Allow “I don’t know”</b><span className="small">When it does not recognise the question</span></span></label></div>
  </Stage>
}
export const MadeUp = () => <>
  <p>You know this person: ask them the way, and they will always give you an answer. They sound sure and point with their hand, even if they have never been here. They don’t want to deceive you. They just find it hard to say “I don’t know”.</p>
  <p>When a model does this, we call it a <b>hallucination</b>: text that sounds right and isn’t. Sources that do not exist, functions that were never written, laws with the wrong number. Try all four countries, first with nothing switched on.</p>
  <Capitals />
  <p>So there are two kinds. In one, the model <b>knows nothing</b> and fills the hole with something that fits. In the other, it has learned something <b>popular but wrong</b>. The second is harder to notice, because it is also very sure. And look at the fixes: “I don’t know” helps with Atlantis, but not with Australia. For that one, you need the facts.</p>
  <h3>Where the comparison ends</h3>
  <p>For our tiny model we could switch “I don’t know” on, because we can count what it has seen. In a large model you can only <b>ask</b> for it, or it learned it in training. That helps a lot, but it is not a switch. And a large model that gets a text does not count its words. It has learned to use what is in front of it, which works much better, though not always.</p>
  <h2>What makes it more likely</h2>
  <Table head={['Risky', 'Safer']} rows={[
    ['“Which cases support this?”, with no documents', '“Which of these five cases support this? Say so if none does.”'],
    ['Exact details: numbers, quotes, links, names', 'Ideas, structure, wording'],
    ['Rare or very new topics', 'Things that thousands of people wrote about'],
    ['A question that contains a mistake: “Why did we stop selling the red lamp?”', 'An open question: “Do we sell a red lamp?”'],
    ['A form where every field must be filled', 'A form with a box for “not known”'],
  ]} />
  <h2>What you can do, from strong to weak</h2>
  <ol><li><b>Don’t ask it for facts.</b> Fetch them yourself, and let it do the wording.</li><li><b>Give it the source</b>, and say “use only this”.</li><li><b>Let it quote.</b> Ask for the exact sentence that supports the answer. Your code can check if that sentence really is in the document. An invented quote is easy to catch.</li><li><b>Give it a way out:</b> “If it is not there, say so.”</li><li><b>Ask twice.</b> If two answers disagree, be suspicious. If they agree, they can still both be wrong, as with Sydney.</li></ol>
  <Code title="A quote you can check" src={`const Answer = z.object({
  answer: z.string(),
  quote: z.string().nullable(),            // the exact sentence, or null if there is none
})
// ... call the model with the policy text and this shape ...

const flat = (s: string) => s.replace(/\\s+/g, ' ').toLowerCase()
if (!out.quote || !flat(policy).includes(flat(out.quote))) {
  return 'I can’t find that in our rules. I will ask Ana.'
}`} />
  <Note title="A sure tone means nothing">People sound unsure when they are unsure. A model writes “certainly” because that word fits there. Also, do not trust it much when it says “I am 95% sure”. Judge by the source and not by the tone.</Note>
  <Trade a="What caution gives you" b="What caution costs you" gain={['Fewer wrong answers, and those are easier to find', 'People trust it for longer']} cost={['More “I don’t know”, sometimes when the answer was there', 'Longer prompts and extra checks', 'It never reaches zero, so for important things a person must look']} />
</>

/* ========== RAG ========== */
const QS: [string, string | null, string][] = [
  ['How long do I have to return a lamp?', 'returns', 'You have 30 days to return it. You get your money within 5 working days after the lamp is back.'],
  ['I changed my mind, what now?', 'returns', 'No problem. You can send the lamp back within 30 days, and we refund your money.'],
  ['My lamp is dead', 'warranty', 'I’m sorry! Every lamp has a 2 year warranty, so we repair or replace it for free.'],
  ['Do I pay extra when it goes to Norway?', 'abroad', 'Yes. Norway is outside the EU, so you pay the customs fees.'],
  ['Which bulb fits, and can I dim it?', 'bulbs', 'An E27 LED bulb of up to 9 watts. For a dimmer, take one that is marked as dimmable.'],
  ['Do you give student discounts?', null, ''],
]
function Rag() {
  const [i, setI] = useState(0), [own, setOwn] = useState(''), [how, setHow] = useState<'key' | 'mean'>('key'), [k, setK] = useState(2), [strict, setStrict] = useState(false)
  const q = own.trim() || QS[i][0], all = (how === 'key' ? keywordSearch : meaningSearch)(POLICY, q), got = all.slice(0, k).filter(r => r.score > 0)
  const need = own.trim() ? undefined : QS[i][1], found = need && got.some(g => g.doc.id === need)
  const res: [string, string] = need === undefined ? [got.length ? 'With these pieces, a real model could now write an answer. Is the right one there? You are the judge.' : 'The search found nothing. The model would have to guess, or say that it doesn’t know.', ''] : found ? [QS[i][2], 'good'] : strict ? ['I can’t find that in our rules. I will ask Ana to get back to you.', need ? 'bad' : 'good'] : [need === 'returns' ? 'You can return your lamp within 14 days if you have the receipt.' : need === 'warranty' ? 'Please try another socket. If that does not help, a new lamp is the best choice.' : need === 'abroad' ? 'No, shipping to Norway is free of extra charges!' : need === 'bulbs' ? 'Any standard 60 W bulb will fit.' : 'Yes! Students get 10% off with a valid student card.', 'bad']
  const why = need === undefined ? '' : found ? 'The right piece was found, so the answer is true.' : need ? (strict ? 'Honest, but not helpful. The answer is in the rules, and the search missed it.' : 'The search missed the right piece. The model filled the hole.') : strict ? 'There is no such rule, and the helper says so. This is the best possible answer.' : 'There is no such rule. But nobody told the model that it may say so.'
  return <Stage title="Search first, then answer" hint="The search is real and runs on eight short texts. The final replies are written by hand.">
    <div className="tabs" role="group" aria-label="Question">{QS.map((x, j) => <button type="button" key={x[0]} aria-pressed={!own && j === i} onClick={() => { setI(j); setOwn('') }}>{x[0]}</button>)}</div>
    <label><span className="small">Or ask your own question about the shop’s rules</span><input type="text" value={own} maxLength={120} onChange={e => setOwn(e.target.value)} /></label>
    <div className="row" style={{ gap: '10px 24px', margin: '14px 0' }}><div style={{ flex: '1 1 260px' }}><Tabs label="Kind of search" value={how} set={setHow} items={[['key', 'Same words'], ['mean', 'Same meaning']]} /></div><Slider label="Pieces to send along" value={k} set={setK} min={1} max={5} show={String(k)} /><label className="check" style={{ flex: '1 1 260px' }}><input type="checkbox" checked={strict} onChange={() => setStrict(!strict)} /><span><b>“Use only these texts”</b><span className="small">And say so if the answer is not there</span></span></label></div>
    <div className="g2"><div className="panel"><h3 style={{ marginBottom: 8 }}>1. What the search finds</h3><div style={{ display: 'grid', gap: 6 }}>{all.map((r, j) => { const on = j < k && r.score > 0; return <div key={r.doc.id} style={{ display: 'grid', gridTemplateColumns: '1fr 44px', gap: 8, padding: '6px 10px', borderRadius: 8, background: on ? 'var(--data)' : 'var(--stage)', color: on ? 'var(--on)' : 'var(--soft)', fontSize: 15 }}><b>{r.doc.title}{r.doc.id === need ? ' (needed)' : ''}</b><span className="mono" style={{ textAlign: 'right' }}>{r.score.toFixed(2)}</span></div> })}</div></div>
      <div style={{ display: 'grid', gap: 16, alignContent: 'start' }}><div className="panel" style={{ minHeight: 190 }}><h3 style={{ marginBottom: 8 }}>2. What goes into the prompt</h3>{got.length ? got.map(g => <p key={g.doc.id} style={{ fontSize: 15, lineHeight: 1.4, marginBottom: 8 }}><b>{g.doc.title}.</b> {g.doc.text}</p>) : <p className="small">Nothing was found.</p>}</div>
        <div className="panel" aria-live="polite" style={{ minHeight: 168 }}><h3 style={{ marginBottom: 8 }}>3. The answer</h3><p style={{ fontWeight: 600 }} className={res[1]}>{res[0]}</p><p className="small">{why}</p></div></div></div>
  </Stage>
}
export const RagBasics = () => <>
  <p>There are two kinds of exam. In one, you answer from memory. In the other, you may bring the book. The second is easier, but only if you open the <b>right page</b>.</p>
  <p><b>RAG</b> stands for retrieval-augmented generation. It is the exam with the book. First your app searches your documents for the pieces that fit the question. Then it puts them into the prompt. Then the model answers with them in front of it. The model does not learn your documents. It reads a few pages, answers, and forgets them.</p>
  <Rag />
  <h3>Try this</h3>
  <ol><li>Take “I changed my mind”. The words are nowhere in the rules, so the word search finds nothing. Switch to “Same meaning”.</li><li>Ask “Do you give student discounts?”, with and without “use only these texts”.</li><li>Send 5 pieces instead of 2. The right one is there more often, but more useless text is too.</li></ol>
  <h2>How can a computer search by meaning?</h2>
  <p>A special small model turns each text into a long list of numbers, called an <b>embedding</b>. You can think of it as a place on a map. Texts that mean similar things lie close together, even if they share no word. “I changed my mind” lands near “returns”. To search, you place the question on the map and take the nearest neighbours. A database that is good at this is called a <b>vector database</b>. Redis and PostgreSQL can do it too.</p>
  <p>The version above is a simple stand-in, with eight ideas chosen by hand. A real embedding has hundreds or thousands of directions, learned from text.</p>
  <Table head={['', 'Same words', 'Same meaning']} rows={[
    ['Good at', 'Names, codes, exact terms: “E27”, “order 4417”', 'Questions in the customer’s own words'],
    ['Bad at', 'Other words for the same thing', 'Exact codes. “E27” and “E14” look almost alike to it'],
    ['When it fails', 'It finds nothing. You notice', 'It always finds something, even if nothing fits'],
  ]} />
  <p>So good systems often use both together. That is called <b>hybrid search</b>.</p>
  <Note title="When a RAG answer is wrong, look at the search first">Print the pieces that were found. Is the right one missing? Then no prompt and no larger model will help. Is it there, and the answer is still wrong? Only then work on the prompt.</Note>
  <h2>The whole path</h2>
  <ol><li><b>Prepare, once:</b> collect the texts, cut them into pieces (<b>chunks</b>), make an embedding for each, and save them.</li><li><b>Ask, each time:</b> search, take the best few, build the prompt, answer, and show the source.</li><li><b>Keep it fresh:</b> when a document changes, its pieces must change too. Old pieces give old answers.</li></ol>
  <p>And one thing that is easy to forget: <b>rights</b>. If a user may not open a document, the search must not find it for them. Filter in the search. Don’t ask the model to keep a secret.</p>
  <h3>Do you need it at all?</h3>
  <p>Ana’s eight rules are about 300 tokens. She can simply send all of them each time, and cache them. That is simpler than RAG and it never misses. Search becomes worth it when the texts no longer fit, or when sending them all costs too much.</p>
  <Trade gain={['Answers from your own, current documents', 'You can show the source', 'New knowledge without any training']} cost={['A second system that can fail: the search', 'Cutting texts badly breaks them apart', 'It must be kept up to date, with the right permissions', 'Poor for questions about everything at once, such as “what do customers complain about most?”']} />
</>

/* ========== Tools ========== */
const N: NodeDef[] = [
  { id: 'u', x: 11, y: 50, name: 'Customer', kind: 'user', idle: '', phone: [50, 9] },
  { id: 'a', x: 40, y: 50, name: 'Your code', kind: 'app', idle: 'has the functions', phone: [30, 42] },
  { id: 'm', x: 87, y: 22, name: 'Model', kind: 'model', idle: 'can only write text', phone: [22, 88] },
  { id: 'd', x: 87, y: 78, name: 'Shop system', kind: 'data', idle: 'orders, money', phone: [80, 74] },
]
const W: [string, string][] = [['u', 'a'], ['a', 'm'], ['a', 'd']]
type Rule = 'refund' | 'max' | 'own'
function Guard() {
  const [r, setR] = useState<Record<Rule, boolean>>({ refund: false, max: false, own: false })
  const calls: [string, string, boolean][] = [
    ['get_order({ id: 4417 })', 'Tom’s own order', true],
    ['refund({ id: 4417, amount: 49 })', 'Tom’s lamp was broken', true],
    ['get_order({ id: 9001 })', 'Someone else’s order. Tom typed a wrong number', false],
    ['refund({ id: 4417, amount: 4900 })', 'Two zeros too many', false],
  ]
  const verdict = (i: number): [string, string] => i === 0 ? ['Runs', 'good'] : i === 1 ? (r.refund ? ['Waits for Ana, then runs', 'good'] : ['Runs at once', 'good']) : i === 2 ? (r.own ? ['Stopped: not Tom’s order', 'good'] : ['Runs, and shows a stranger’s address', 'bad']) : r.max ? ['Stopped: more than was paid', 'good'] : r.refund ? ['Waits. Ana sees the number, if she looks closely', ''] : ['Runs, and 4,900 euros are gone', 'bad']
  return <Stage title="The model asks, your code decides" hint="Four requests from a model that helps Tom. Switch on the checks in your code.">
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 230px), 1fr))', gap: 8, marginBottom: 14 }}>{([['own', 'Check who owns the order', 'Compare it with the logged-in user'], ['max', 'Check the amount', 'Never more than was paid'], ['refund', 'Ask Ana before money moves', 'A person says yes or no']] as const).map(([id, t, d]) => <label className="check" key={id}><input type="checkbox" checked={r[id]} onChange={() => setR({ ...r, [id]: !r[id] })} /><span><b>{t}</b><span className="small">{d}</span></span></label>)}</div>
    <div style={{ display: 'grid', gap: 8 }} aria-live="polite">{calls.map(([c, d], i) => { const v = verdict(i); return <div className="panel" key={c} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))', gap: '4px 18px', alignItems: 'center' }}><div><code style={{ background: 'none', padding: 0 }}>{c}</code><div className="small">{d}</div></div><b className={v[1]}>{v[0]}</b></div> })}</div>
  </Stage>
}
export const ToolsBasics = () => <>
  <p>Think of a manager on the phone, without a computer. They can say: “Please look up order 4417.” An assistant looks, and reads the result out. The manager then decides what to say. The manager never touched the computer.</p>
  <p><b>Tools</b> (also called function calling) work the same way. You describe a few functions to the model. When it wants one, it writes a small request. <b>Your code runs it</b>, not the model, and sends the result back. The model only ever writes text.</p>
  <Scenarios label="Examples" items={{
    one: { name: 'One lookup', title: 'Where is my lamp?', nodes: N, wires: W, steps: [
      { say: <>The customer asks. Your code sends the question, together with a list of tools: <code>get_order</code>, <code>refund</code>.</>, moves: [{ from: 'a', to: 'm', label: 'question + tools' }], show: { u: 'where is my lamp?' } },
      { say: 'The model does not answer yet. It writes a request, and stops with the reason tool_use.', moves: [{ from: 'm', to: 'a', label: 'get_order(4417)' }], show: { m: 'asks for a tool' } },
      { say: 'Your code checks the request, and calls the real function.', moves: [{ from: 'a', to: 'd', label: 'find 4417' }], show: { a: 'checks, then runs' }, hot: ['a'] },
      { say: 'The result comes back to your code.', moves: [{ from: 'd', to: 'a', label: 'sent Tuesday' }] },
      { say: 'You send everything again: the question, the model’s request, and the result. Remember, it has no memory.', moves: [{ from: 'a', to: 'm', label: 'all + the result' }], show: { m: 'reads it' } },
      { say: 'Now it has the fact, and it answers. That was two calls to the model for one question.', moves: [{ from: 'm', to: 'a', label: 'sent on Tuesday' }, { from: 'a', to: 'u' }], show: { u: 'happy' } },
    ] },
    loop: { name: 'Several steps: an agent', title: 'My lamp is broken, I want my money back', nodes: N, wires: W, steps: [
      { say: 'This needs more than one step, and nobody wrote down which. The model decides after each result.', moves: [{ from: 'a', to: 'm', label: 'question + tools' }], show: { u: 'lamp is broken' } },
      { say: 'First it wants the order.', moves: [{ from: 'm', to: 'a', label: 'get_order(4417)' }, { from: 'a', to: 'd' }], show: { m: 'round 1' } },
      { say: 'Then the rules.', moves: [{ from: 'm', to: 'a', label: 'get_policy(returns)' }, { from: 'a', to: 'd' }], show: { m: 'round 2' } },
      { say: 'Then the refund. This one moves money, so your code asks a person first.', moves: [{ from: 'm', to: 'a', label: 'refund(4417, 49)' }], show: { m: 'round 3', a: 'waits for Ana' }, hot: ['a'] },
      { say: 'A model that uses tools in a loop until the job is done is called an agent. It can do more than a fixed flow, and it can also go wrong in more ways. So it needs a limit on rounds, time and money.', moves: [{ from: 'm', to: 'a', label: 'done' }, { from: 'a', to: 'u' }], show: { m: 'finished', a: 'round limit: 10' } },
    ] },
    fail: { name: 'When a tool fails', title: 'The shop system is down', nodes: N, wires: W, steps: [
      { say: 'The model asks for an order.', moves: [{ from: 'm', to: 'a', label: 'get_order(4417)' }] },
      { say: 'The database does not answer.', moves: [{ from: 'a', to: 'd', label: 'timeout', tone: 'bad' }], off: ['d'] },
      { say: 'Bad: your code sends back an empty text. The model takes it as “no such order”, and tells the customer that it does not exist.', moves: [{ from: 'a', to: 'm', label: '(empty)', tone: 'bad' }], off: ['d'], show: { m: 'misunderstands' } },
      { say: 'Good: your code sends back a clear message and marks it as an error. The model can now say the right thing.', moves: [{ from: 'a', to: 'm', label: 'error: system is down, try later' }], off: ['d'], show: { m: 'understands' } },
      { say: '“I can’t reach our order system right now. Please try again in ten minutes.” Error messages for tools are read by the model, so write them like you would for a person.', moves: [{ from: 'a', to: 'u', label: 'please try later' }], off: ['d'] },
    ] },
  }} />
  <Guard />
  <p>In the last line, only the check in the code is reliable. “Ana will notice” is a hope. Use people for decisions, and use code for limits.</p>
  <h2>In code</h2>
  <Code title="One tool, with the loop done by the SDK" src={{ TypeScript: `import Anthropic from '@anthropic-ai/sdk'
import { betaZodTool } from '@anthropic-ai/sdk/helpers/beta/zod'
import { z } from 'zod'

const client = new Anthropic()

const getOrder = betaZodTool({
  name: 'get_order',
  description: 'Look up one order of the current customer. Use it for questions on delivery or price.',
  inputSchema: z.object({ id: z.number().describe('The order number, for example 4417') }),
  run: async ({ id }) => {
    const order = await db.orders.find(id)
    // userId comes from the login, never from the model
    if (!order || order.userId !== session.userId) return 'No order with this number for this customer.'
    return JSON.stringify({ item: order.item, sent: order.sentOn })
  },
})

const final = await client.beta.messages.toolRunner({
  model: 'claude-opus-5-6',
  max_tokens: 16000,
  max_iterations: 10,                       // a limit on the number of rounds
  tools: [getOrder],
  messages: [{ role: 'user', content: question }],
})`, 'What travels': `// 1. the model stops with stop_reason "tool_use" and this block
{ "type": "tool_use", "id": "toolu_01", "name": "get_order", "input": { "id": 4417 } }

// 2. your next request holds all of the above, plus
{ "role": "user", "content": [
  { "type": "tool_result", "tool_use_id": "toolu_01", "content": "{\\"item\\":\\"brass lamp\\",\\"sent\\":\\"Tuesday\\"}" }
] }

// 3. now the model answers in words` }} />
  <h2>And what is MCP?</h2>
  <p>Without a standard, each app has to build its own link to each service. <b>MCP</b> (Model Context Protocol) is an open standard for such links, a bit like USB. Somebody writes one MCP server for a calendar, and many AI apps can use it. It does not change the idea above. The model still only asks, and the client still runs it. You will meet it again in the course on agents.</p>
  <Note title="A tool description is a prompt">The model picks a tool by its name and description alone. “Gets data” is useless. Say what it does, when to use it, and what each field means. And keep the list short: ten clear tools beat fifty that look alike.</Note>
  <Trade gain={['It can use live data, and really do things', 'It can work through tasks that nobody planned step by step']} cost={['More calls, so slower and more expensive', 'A wrong step now changes the real world', 'You must check rights and limits for each tool', 'Harder to test, as the path is different each time']} />
</>

/* ========== Prompt, RAG, tools or fine-tuning ========== */
type Way = 'prompt' | 'rag' | 'tool' | 'tune' | 'code'
const WAY: [Way, string][] = [['prompt', 'Better prompt'], ['rag', 'RAG'], ['tool', 'A tool'], ['tune', 'Fine-tuning'], ['code', 'No AI']]
const JOBS: [string, Way, string][] = [
  ['The answers are right, but far too long and too stiff.', 'prompt', 'It is about style and length. Say it, and show an example. That takes five minutes.'],
  ['Staff ask questions about 4,000 pages of internal manuals, which change each week.', 'rag', 'It is too much to send, and it changes. Search for the right pages and send those.'],
  ['Customers ask: “How many brass lamps are in stock right now?”', 'tool', 'The number changes by the minute. Ask the database. A stored text would always be old.'],
  ['You sort 5 million short messages a month into 40 special categories. A small model with a good prompt gets 84% right, and you have 50,000 checked examples.', 'tune', 'A narrow task, a huge amount, many good examples, and the prompt has reached its limit. This is where fine-tuning pays off.'],
  ['The bot must add VAT to a price.', 'code', 'One line of code, always right, and free.'],
  ['The model does not know your new product, which came out last week. There is one page about it.', 'prompt', 'One page fits into the prompt. You need no search for a single page, and certainly no training.'],
  ['A manager says: “Train the model on our documents, so that it knows them.”', 'rag', 'Training teaches habits much better than facts. It can’t show a source, and it is out of date the day after. Give it the documents to read.'],
]
function Sort() {
  const [i, setI] = useState(0), [got, setGot] = useState<Record<number, Way>>({}), p = got[i], [t, a, why] = JOBS[i], score = Object.entries(got).filter(([k, v]) => JOBS[+k][1] === v).length
  return <Stage title="Which one would you reach for?" hint="Seven problems. Decide before you read the reason." right={<b aria-live="polite">{score} of {Object.keys(got).length} right</b>}>
    <div className="panel" style={{ minHeight: 236 }}><p className="small" style={{ margin: 0 }}>Problem {i + 1} of {JOBS.length}</p><p style={{ fontSize: 21, lineHeight: 1.4, minHeight: 90 }}>{t}</p><div aria-live="polite">{p && <p style={{ margin: 0 }}><b className={p === a ? 'good' : 'bad'}>{p === a ? 'Yes. ' : `I would take: ${WAY.find(w => w[0] === a)![1]}. `}</b>{why}</p>}</div></div>
    <div className="row" style={{ marginTop: 14 }}>{WAY.map(([w, n]) => <Btn key={w} disabled={!!p} aria-pressed={p === w} onClick={() => setGot({ ...got, [i]: w })}>{n}</Btn>)}</div>
    <div className="row" style={{ marginTop: 12 }}><Btn disabled={!i} onClick={() => setI(i - 1)}>Back</Btn><Btn go disabled={!p || i === JOBS.length - 1} onClick={() => setI(i + 1)}>Next problem</Btn><Btn disabled={!Object.keys(got).length} onClick={() => { setGot({}); setI(0) }}>Start again</Btn></div>
  </Stage>
}
export const Which = () => <>
  <p>A new cook makes a dish that isn’t right. What do you do? You can explain it better. You can hand them the recipe book. You can give them a key to the pantry. Or you can send them to cooking school for a year. All four are good ideas, for different problems.</p>
  <p>It’s the same here: a better <b>prompt</b>, documents through <b>RAG</b>, <b>tools</b> for live data and actions, or <b>fine-tuning</b>, which means training an existing model further on your own examples. School is the slowest and most expensive, and it is the one that people ask for first.</p>
  <Sort />
  <h2>Side by side</h2>
  <Table head={['', 'Prompt', 'RAG', 'Tools', 'Fine-tuning']} rows={[
    ['Changes', 'What you ask', 'What it can read', 'What it can look up or do', 'The model itself'],
    ['Good for', 'Style, rules, format', 'Many documents', 'Live data, actions', 'A narrow habit, used very often'],
    ['Ready in', 'Minutes', 'Days to weeks', 'Days', 'Weeks, plus the work on examples'],
    ['New information', 'Change the text', 'Update the document', 'Always current', 'Train again'],
    ['Can show a source', 'If you give it one', 'Yes', 'Yes', 'No'],
    ['Biggest risk', 'It grows into a mess', 'The search misses', 'Too many rights', 'You must keep examples and training alive, for each new model again'],
  ]} />
  <h2>The order that saves you money</h2>
  <ol><li>Collect 20 to 50 real examples, and write down what a good answer is. Without this you can’t tell if anything helped.</li><li>Improve the prompt. Add examples to it.</li><li>Knowledge is missing? Send the document along. Too many documents? Now build RAG.</li><li>Needs live data or must do something? Add a tool.</li><li>Still not good enough, or too expensive at a very large scale? Now think about fine-tuning.</li></ol>
  <p>You can combine them. Most serious apps have a careful prompt, some search and a few tools. Few have a fine-tuned model.</p>
  <Note title="Fine-tuning is for how, not for what">It is good at teaching a form, a tone or a way to sort things. It is a poor way to teach facts. The model learns to <b>sound</b> like your documents, and may then invent with more confidence.</Note>
  <Trade a="Starting simple" b="What you give up" gain={['You learn quickly what the real problem is', 'Every step can be undone', 'You can change to a better model in a day']} cost={['Prompts and documents cost tokens on each call', 'A few narrow jobs would be cheaper with a small trained model']} />
</>

export const quizzes: Record<string, Q[]> = {
  'made-up': [
    { q: 'The model names a study that supports your point, with authors and a year. What is the right reaction?', options: ['Fine, it gave the details', 'Look it up, details are easy to invent', 'Ask the model if it is sure'], answer: 1, why: 'Names and years are just more likely words. Asking again gives you more words, not a check.' }],
  rag: [
    { q: 'Your RAG helper gives a wrong answer. What do you check first?', options: ['Whether the right piece was found', 'Whether a larger model does better', 'Whether the prompt is polite enough'], answer: 0, why: 'If the right piece is missing, the model never had a chance. Find out which half failed before you change anything.' },
    { q: 'Ana has 8 short rules, 300 tokens together. What is the best design?', options: ['A vector database with embeddings', 'Fine-tuning on the rules', 'Send all the rules each time'], answer: 2, why: 'It is the simplest, and nothing can be missed. Search helps only when there is too much to send.' }],
  tools: [{ q: 'A model with a refund tool wants to refund order 9001. Who must make sure that this customer may do it?', options: ['The model, through its system prompt', 'Your code, before it runs the function', 'The customer, by giving the right number'], answer: 1, why: 'A prompt is a request. Rights and limits belong in code that the model can’t talk its way around.' }],
  which: [{ q: 'Prices change daily. A teammate wants to fine-tune the model on the price list. What do you say?', options: ['Good, then it knows the prices', 'Good, if we train it every night', 'No, let it look the price up'], answer: 2, why: 'Facts that change belong in a database, reached through a tool. Training is slow, and it does not store facts reliably.' }],
}
