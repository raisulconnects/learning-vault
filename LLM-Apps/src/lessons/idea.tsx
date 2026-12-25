import { useMemo, useRef, useState } from 'react'
import { encode, learnMerges, pick, rng, shape } from '../engine/tiny.ts'
import { ENGLISH, SHOP } from '../engine/texts.ts'
import { Btn, Code, Note, Scenarios, Slider, Stage, Table, Tabs, Trade, type NodeDef, type Q } from '../ui.tsx'
import { Writer } from '../Writer.tsx'

/* ========== What an LLM app is ========== */
const N: NodeDef[] = [
  { id: 'u', x: 11, y: 50, name: 'Customer', kind: 'user', idle: 'asks', phone: [50, 9] },
  { id: 'a', x: 39, y: 50, name: 'Your app', kind: 'app', idle: 'waits', phone: [30, 42] },
  { id: 'm', x: 86, y: 22, name: 'Model', kind: 'model', idle: 'remembers nothing', phone: [22, 88] },
  { id: 'd', x: 86, y: 78, name: 'Your data', kind: 'data', idle: 'orders, rules', phone: [80, 74] },
]
const W: [string, string][] = [['u', 'a'], ['a', 'm'], ['a', 'd']]
type Part = 'data' | 'rules' | 'check' | 'limit' | 'log'
const PARTS: [Part, string, string, string][] = [
  ['data', 'Look up the order first', 'The model has never seen your database', '“Your order should arrive soon!” It has no idea which order. It guessed.'],
  ['rules', 'Give it rules', 'What to do, what never to do', 'It promises a 50% discount, because the customer asked nicely.'],
  ['check', 'Check the answer', 'Right shape? Known order? Allowed action?', 'The answer has an order number that does not exist, and it goes straight to the customer.'],
  ['limit', 'Set limits', 'Length, time, money per user', 'One bored visitor sends 40,000 messages in a night. You pay for each one.'],
  ['log', 'Keep a record', 'Question, answer, cost, version', 'A customer complains about a strange answer from last week. You cannot find out what happened.'],
]
function Around() {
  const [on, setOn] = useState<Record<Part, boolean>>({ data: false, rules: false, check: false, limit: false, log: false })
  const miss = PARTS.filter(p => !on[p[0]])
  return <Stage title="What is missing?" hint="Switch parts of the app on, and see which problems go away.">
    <div className="g2"><div style={{ display: 'grid', gap: 8 }}>{PARTS.map(([id, t, d]) => <label className="check" key={id}><input type="checkbox" checked={on[id]} onChange={() => setOn({ ...on, [id]: !on[id] })} /><span><b>{t}</b><span className="small">{d}</span></span></label>)}</div>
      <div className="panel" aria-live="polite" style={{ minHeight: 330 }}><h3 style={{ marginBottom: 8 }}>{miss.length ? 'What can still happen' : 'Now it is an app'}</h3>{miss.length ? <ul style={{ margin: 0 }}>{miss.map(p => <li key={p[0]}>{p[3]}</li>)}</ul> : <p>The model did not change at all. Everything you added is normal software around it. That is most of the work, and it is work you already know.</p>}</div></div>
  </Stage>
}
export const Why = () => <>
  <p>Imagine you hire a very well-read assistant. They have read a large part of the internet and can write about almost anything. But they sit in a room with no phone and no computer. They have never seen your shop. And they forget you the moment you leave.</p>
  <p>That is a <b>large language model</b>, or <b>LLM</b>. You pass a note under the door, and a note comes back. It is only text in, text out. (Many models also read images or sound, but the idea is the same.)</p>
  <p>An <b>LLM app</b> is everything you build around that room: who may pass a note, what you write on it, what you attach, and what you do with the reply. Ana wants such a helper for her shop, lamp-shop. Follow one question through it.</p>
  <Scenarios label="Two versions of the same helper" items={{
    bare: { name: 'Only the model', title: 'Where is my lamp?', nodes: N, wires: W, steps: [
      { say: 'A customer asks: “Where is my lamp?” The app has nothing but a connection to a model.', moves: [{ from: 'u', to: 'a', label: 'where is my lamp?' }] },
      { say: 'The app sends the question on, just as it is.', moves: [{ from: 'a', to: 'm', label: 'the question' }], show: { a: 'forwards' }, off: ['d'] },
      { say: <>The model has no order, no name and no date. But its job is to continue the text in a likely way, so it writes something that <b>sounds</b> right.</>, moves: [{ from: 'm', to: 'a', label: 'arrives tomorrow!', tone: 'bad' }], show: { m: 'invents' }, off: ['d'] },
      { say: 'The customer is happy today and angry tomorrow. No error was logged anywhere. This is what makes these apps different: a wrong answer looks exactly like a right one.', moves: [{ from: 'a', to: 'u', label: 'arrives tomorrow!', tone: 'bad' }], hot: ['u'] },
    ] },
    app: { name: 'A real app', title: 'Where is my lamp?', nodes: N, wires: W, steps: [
      { say: 'Same question. But this customer is logged in, so the app knows who is asking.', moves: [{ from: 'u', to: 'a', label: 'where is my lamp?' }] },
      { say: 'Before it calls the model, the app looks up the order. This is a normal database query. No AI is needed for it.', moves: [{ from: 'a', to: 'd', label: 'orders of user 7' }], show: { a: 'looks it up' } },
      { say: 'The database answers with facts.', moves: [{ from: 'd', to: 'a', label: 'sent on Tuesday' }], show: { d: 'order 4417' } },
      { say: 'Now the app writes a fuller note: the rules, the facts and the question. This whole note is called the prompt.', moves: [{ from: 'a', to: 'm', label: 'rules + facts + question' }], show: { a: 'builds the prompt' } },
      { say: 'The model does what it is good at: it turns facts into a friendly, clear answer.', moves: [{ from: 'm', to: 'a', label: 'sent on Tuesday...' }], show: { m: 'writes' } },
      { say: 'The app checks the reply, saves a record and sends it on. The model was one step out of six.', moves: [{ from: 'a', to: 'u', label: 'a true answer' }], show: { a: 'checks, logs' } },
    ] },
  }} />
  <Around />
  <h2>What it is good at, and what it is not</h2>
  <Table head={['Give it to the model', 'Give it to normal code']} rows={[
    ['Understanding messy text: emails, reviews, notes', 'Exact sums, totals and taxes'],
    ['Writing, shortening, translating, changing the tone', 'Looking up a fact that is in your database'],
    ['Sorting things when the rules are hard to write down', 'Sorting things when a simple rule works'],
    ['Writing code or a plan that somebody checks', 'Deciding who is allowed to do what'],
  ]} />
  <Note title="Ask this before you add a model">Could an if-statement, a search or a form do this? Then use that. It is cheaper, faster, and gives the same answer every time. A model earns its place where language is messy.</Note>
  <Trade gain={['It handles input you never planned for', 'One tool for many language jobs, with no training of your own', 'A first version in an afternoon']} cost={['It can be wrong without any error', 'The same question can get different answers', 'You pay for each use, and wait seconds instead of milliseconds', 'Going from a nice demo to something you trust is most of the work']} />
</>

/* ========== One word at a time ========== */
export const NextWord = () => <>
  <p>Your phone suggests the next word while you type. A language model does the same thing, only far, far better. It looks at all the text so far and asks one question: <b>what is likely to come next?</b> It adds that piece, and then asks again.</p>
  <p>That is really all it does. There is no plan written down somewhere, and no answer waiting to be read out. The answer grows, piece by piece, and every new piece depends on the ones before.</p>
  <p>Below is a real language model. It is tiny: it learned from about 70 short sentences on lamps, and it runs here in the page. Let it write, or choose the words yourself.</p>
  <Stage title="A tiny model, writing" hint="The grey words are the prompt. The rest is made up on the spot."><Writer text={SHOP} start="the lamp" /></Stage>
  <h3>Try these three things</h3>
  <ul><li>Set <b>how many words it looks back</b> to “none”. It knows which words are common, but nothing about order. You get word soup.</li><li>Set it to 3. Now the sentences hold together. More context makes a better guess.</li><li>Press a strange word yourself, and let it go on. It does not object. It simply continues from whatever stands there.</li></ul>
  <h2>So how does a big one get so good?</h2>
  <p>Our tiny model <b>counts</b>. It looks at up to three words, and remembers what followed them. A real model does not keep such a list. It has billions of numbers, called <b>weights</b> or <b>parameters</b>, and it calculates the chances from them. It also looks at the whole text at once, not at three words.</p>
  <p>The trick that lets it do so is called <b>attention</b>. For every new piece, the model works out which earlier parts matter most right now. In “Ana gave the lamp to Tom because <b>he</b> asked”, attention links “he” to “Tom”. The design built on this is the <b>transformer</b>, and nearly all big models use it.</p>
  <Table head={['', 'Our tiny model', 'A large model']} rows={[
    ['Learned from', 'About 70 short sentences', 'A large part of the public internet, books and code'],
    ['Looks back', '3 words', 'Hundreds of thousands of words'],
    ['How it knows', 'A list of counts', 'Billions of learned numbers'],
    ['A sentence it never saw', 'It gets lost quickly', 'It handles it well, because it learned patterns and not only sentences'],
    ['What it does each time', 'Gives chances for the next word', 'Gives chances for the next token'],
  ]} />
  <h2>How a model is made</h2>
  <ol><li><b>Pretraining.</b> It reads huge amounts of text and practises guessing the next piece, over and over. This takes months and a great deal of money. At the end it can continue any text, but it is not yet helpful. Asked a question, it might answer with five more questions.</li><li><b>Learning to assist.</b> It gets examples of good answers, and then feedback on its own answers. This is where it learns to follow instructions, to be polite, and to refuse some things.</li><li><b>Thinking first.</b> Many newer models are also trained to write notes to themselves before they answer. This helps with hard problems. You wait longer, and you pay for the notes too.</li></ol>
  <p>After that, the weights are frozen. When you use a model, <b>it does not learn from you</b>. It knows nothing that happened after its training, unless you put it in the prompt. The date where its knowledge ends is called the <b>knowledge cutoff</b>.</p>
  <Note title="“It only predicts the next word” is true, and misleading">To guess well what comes next in a detective story, it helps to work out who did it. Good guessing forces a model to pick up a lot about the world. But nothing in this process checks if a sentence is <b>true</b>. Keep both halves in mind.</Note>
  <Trade gain={['One simple mechanism does translation, code, summaries and chat', 'It works on sentences nobody wrote before']} cost={['Likely is not the same as true', 'It cannot take back a piece it has written, only continue from it', 'Its knowledge stops at a date', 'Long answers take longer, because they come piece by piece']} />
</>

/* ========== Tokens ========== */
const SAMPLES: Record<string, string> = { English: 'the shop sells lamps for the home and for the office.', 'Rare words': 'unquestionably, the electroluminescent chandelier flickered.', German: 'die lampe steht auf dem tisch und leuchtet am abend.', Bengali: 'বাতিটি টেবিলের উপর রাখা আছে।', Code: 'const total = items.map(i => i.price * i.qty)', Numbers: 'order 4417-8829-1053, paid 1,249.50 on 2026-12-24' }
let merges: ReturnType<typeof learnMerges> | undefined
const learned = () => merges ??= learnMerges(ENGLISH + SHOP, 520)
function Splitter() {
  const [t, setT] = useState(SAMPLES.English)
  const m = useMemo(learned, []), toks = useMemo(() => encode(t.slice(0, 400), m), [t, m])
  const w = t.trim() ? t.trim().split(/\s+/).length : 0
  return <Stage title="Type something and watch it break into tokens" hint="A real tokenizer that learned from two pages of simple English. The big ones learned from far more text, so they split less.">
    <div className="tabs" role="group" aria-label="Examples">{Object.keys(SAMPLES).map(k => <button type="button" key={k} aria-pressed={t === SAMPLES[k]} onClick={() => setT(SAMPLES[k])}>{k}</button>)}</div>
    <label><span className="small">Your text</span><input type="text" value={t} maxLength={400} onChange={e => setT(e.target.value)} /></label>
    <div className="panel" style={{ marginTop: 14, minHeight: 112, lineHeight: 1.9 }}>{toks.map((x, i) => <span className="tok" key={i}>{x}</span>)}</div>
    <div className="row" style={{ gap: 34, marginTop: 14 }} aria-live="polite">{([[w, w === 1 ? 'word' : 'words'], [toks.length, toks.length === 1 ? 'token' : 'tokens'], [w ? (toks.length / w).toFixed(1) : '0', 'tokens per word']] as const).map(([n, l]) => <div key={l}><div className="big">{n}</div><span className="small">{l}</span></div>)}</div>
  </Stage>
}
function Learn() {
  const [n, setN] = useState(0), m = useMemo(learned, [])
  const s = 'the lamp stands on the kitchen table', toks = encode(s, m.slice(0, n)), last = m[n - 1]
  return <Stage title="How it learned the pieces" hint="It starts with single letters. Then it glues together the two pieces that stand side by side most often, again and again.">
    <Slider label="Gluing steps done" value={n} set={setN} min={0} max={m.length} show={`${n} of ${m.length}`} />
    <div className="panel" style={{ minHeight: 92, marginTop: 10, lineHeight: 1.9 }}>{toks.map((x, i) => <span className="tok" key={i}>{x}</span>)}</div>
    <p style={{ margin: '12px 0 0', minHeight: 54 }} aria-live="polite"><b>{toks.length} pieces.</b> {last ? <>The last step glued <code>{last[0].replace(' ', '␣')}</code> and <code>{last[1].replace(' ', '␣')}</code> together. (␣ is a space.)</> : 'Nothing is glued yet, so every letter is its own piece.'}</p>
  </Stage>
}
export const Tokens = () => <>
  <p>Think of toy bricks. You could build every word from single-letter bricks, but that is slow. You could have one brick for each word on earth, but the box would never close. So you take something in between: whole bricks for common words, and small bricks to build the rare ones.</p>
  <p>Those bricks are <b>tokens</b>. A model never sees letters or words. It sees a row of numbers, one for each token. This matters to you for a very practical reason: <b>tokens are the unit you pay in, wait for, and run out of.</b></p>
  <Splitter />
  <p>Look at the differences. Common English words are one token each. Rare words fall apart. Languages that were rare in the training text need more pieces to say the same thing, so <b>the same sentence can cost more in one language than in another</b>. Real tokenizers have the same effect, though less strongly than this small one.</p>
  <Learn />
  <h2>Numbers to keep in your head</h2>
  <Table head={['Text', 'Roughly this many tokens']} rows={[['One English word', '1.3 to 1.8, depending on the model'], ['One page of English text', '700 to 900'], ['A short chat message', '20 to 60'], ['A 300-page book', '200,000 or more']]} />
  <p>These are rough values for planning. Each model family has its own tokenizer, and they differ a lot. Anthropic says that its newer models make about 30% more tokens from the same text than its older ones. So never reuse a count from another model. Ask the provider to count:</p>
  <Code title="Count before you send" src={{ TypeScript: `import Anthropic from '@anthropic-ai/sdk'
const client = new Anthropic()

const { input_tokens } = await client.messages.countTokens({
  model: 'claude-opus-5-6',
  messages: [{ role: 'user', content: text }],
})
console.log(input_tokens)`, Python: `import anthropic
client = anthropic.Anthropic()

count = client.messages.count_tokens(
    model="claude-opus-5-6",
    messages=[{"role": "user", "content": text}],
)
print(count.input_tokens)` }} />
  <h2>Strange mistakes that tokens explain</h2>
  <ul><li><b>Counting letters.</b> Ask how many times a letter is in a word, and a model can get it wrong. It saw one or two bricks, not the letters on them.</li><li><b>Long numbers.</b> A number may be cut in odd places, which makes sums harder. Let code do the sums.</li><li><b>Length.</b> “Write exactly 100 words” gives about 100. It does not count words while writing.</li></ul>
  <Note title="Input and output have different prices">Tokens you send are cheaper than tokens the model writes. On many price lists, output costs about five times as much. A long prompt with a short answer can be cheaper than a short prompt with a long answer.</Note>
  <Trade gain={['Any text fits, even words that were invented today', 'Common words are handled quickly']} cost={['Costs are hard to guess by eye', 'Some languages cost more than others', 'Weak at spelling, counting and long numbers']} />
</>

/* ========== Why answers change ========== */
const ASK = {
  fact: { q: 'The capital of France is…', l: [['Paris', .96], ['a', .015], ['the', .01], ['Lyon', .008], ['not', .007]] },
  name: { q: 'A good name for a lamp shop is…', l: [['Glow', .24], ['Lumen', .21], ['Bright', .17], ['Ember', .14], ['Halo', .1], ['Wick', .08], ['Moth', .06]] },
  sort: { q: 'This review is (positive or negative): “Nice lamp, but it broke”', l: [['negative', .58], ['positive', .37], ['mixed', .05]] },
} as const
type A = keyof typeof ASK
function Draws() {
  const [a, setA] = useState<A>('name'), [t, setT] = useState(1), [top, setTop] = useState(1), [n, setN] = useState<Record<string, number>>({})
  const r = useRef(rng(Date.now())), base = ASK[a].l.map(([w, p]) => ({ w: w as string, p: p as number })), list = shape(base, t, top)
  const total = Object.values(n).reduce((x, y) => x + y, 0)
  const ask = (k: number) => { const m = { ...n }; for (let i = 0; i < k; i++) { const w = pick(list, r.current); m[w] = (m[w] ?? 0) + 1 } setN(m) }
  const change = (f: () => void) => { f(); setN({}) }
  return <Stage title="Ask the same question 100 times" hint="The chances are invented, the drawing is real.">
    <Tabs label="Question" value={a} set={v => change(() => setA(v))} items={[['name', 'Creative'], ['sort', 'Judgement'], ['fact', 'Fact']]} />
    <p style={{ fontSize: 19, margin: '4px 0 14px' }}><b>{ASK[a].q}</b></p>
    <div className="g2"><div className="panel" style={{ minHeight: 320 }}><h3 style={{ marginBottom: 8 }}>The chances</h3><div className="bars">{list.map(c => <div key={c.w}><span>{c.w}</span><i style={{ width: c.p * 100 + '%', background: 'var(--text)' }} /><span className="n">{(c.p * 100).toFixed(c.p < .1 && c.p > 0 ? 1 : 0)}%</span></div>)}</div></div>
      <div className="panel" aria-live="polite" style={{ minHeight: 320 }}><h3 style={{ marginBottom: 8 }}>What {total} {total === 1 ? 'try' : 'tries'} gave</h3><div className="bars">{list.map(c => <div key={c.w}><span>{c.w}</span><i style={{ width: (total ? (n[c.w] ?? 0) / total * 100 : 0) + '%' }} /><span className="n">{n[c.w] ?? 0}</span></div>)}</div></div></div>
    <div className="row" style={{ gap: 24, margin: '14px 0' }}><Slider label="Temperature" value={t} set={v => change(() => setT(v))} min={0} max={2} step={.1} show={t.toFixed(1)} /><Slider label="Top-p: keep only the best" value={top} set={v => change(() => setTop(v))} min={.1} max={1} step={.05} show={Math.round(top * 100) + '%'} /></div>
    <div className="row"><Btn go onClick={() => ask(1)}>Ask once</Btn><Btn onClick={() => ask(100)}>Ask 100 times</Btn><Btn disabled={!total} onClick={() => setN({})}>Clear</Btn></div>
  </Stage>
}
export const Random = () => <>
  <p>Ask a friend for a good name for a shop on Monday, and again on Friday. You will get two answers, and both can be fine. Ask them for the capital of France, and you get the same one every time.</p>
  <p>Models behave like that too. They do not produce a word, they produce <b>chances</b>. Then something like a dice roll picks one. When one word has nearly all the chance, the dice hardly matter. When many words are possible, each run takes another path. And because every word changes what comes next, one different word early on can lead to a very different text.</p>
  <Draws />
  <h3>What the two controls do</h3>
  <ul><li><b>Temperature</b> makes the chances steeper or flatter. At 0 it always takes the best one. High values give the outsiders a real chance.</li><li><b>Top-p</b> throws away the unlikely end of the list before the dice are rolled. At 80% it keeps the best words that together make up 80%.</li></ul>
  <p>Now set the question to “Judgement”. At temperature 1, one time in three or so the review is called positive. At 0 it is always “negative”. That looks better, but look closer: the model is still just as <b>unsure</b>. You only stopped seeing it.</p>
  <Note title="Temperature 0 does not mean correct">It means “always the most likely answer”. If the most likely answer is wrong, you now get it wrong every time. And on real services even 0 does not promise the very same text on each call, as many requests are calculated together on many machines.</Note>
  <h2>These controls are going away in places</h2>
  <p>You will meet <code>temperature</code> in nearly every tutorial. But several of the newest models no longer accept it. With Claude Opus 5.6, for example, a request that sets it is refused with an error. There you steer with clear instructions, with examples, and with an <b>effort</b> setting for how much the model should think. So check the page of the model you use before you copy a setting from a blog post.</p>
  <h2>How to live with changing answers</h2>
  <Table head={['You need', 'Do this']} rows={[
    ['The same answer for the same question', 'Save the first answer and reuse it (a cache)'],
    ['An answer from a fixed list', 'Force the shape of the answer, as in the lesson “Answers your code can use”'],
    ['To know how sure it is', 'Ask several times and compare. If the answers differ, let a person look'],
    ['Tests that do not break each day', 'Do not compare the exact text. Check what must be true about it'],
    ['Variety, such as ten names', 'Ask for ten in one request, and say they must differ'],
  ]} />
  <Trade gain={['Fresh ideas, natural language', 'You can ask again and get a second opinion']} cost={['A bug may show up in one of twenty tries', 'Normal “equals” tests do not work', 'One good result in a demo proves very little']} />
</>

export const quizzes: Record<string, Q[]> = {
  why: [
    { q: 'A customer asks the helper where their parcel is. What should happen first?', options: ['The app looks up the order in the database', 'The model is asked where the parcel is', 'The model is trained on all the orders'], answer: 0, why: 'The model cannot know it. Your code fetches the facts, and the model puts them into words.' },
    { q: 'Which job is a poor fit for a language model?', options: ['Turning an angry email into a short summary', 'Adding up the VAT of 300 invoices', 'Guessing the topic of a support message'], answer: 1, why: 'Sums need to be exact, and code does them perfectly and for free. The other two are about messy language.' }],
  'next-word': [
    { q: 'You chat with a model for an hour and correct it often. Tomorrow, in a new chat, does it know better?', options: ['Yes, it learns from each chat', 'Yes, if you were clear enough', 'No, its weights do not change when you use it'], answer: 2, why: 'Using a model does not train it. Some apps store notes and add them to the next prompt, which looks like memory. That is the app, not the model.' },
    { q: 'What does a language model produce at each step?', options: ['Chances for the next token', 'A full sentence, which it then checks', 'The best match from its training text'], answer: 0, why: 'One token is picked from those chances, added to the text, and the process starts again.' }],
  tokens: [{ q: 'Your app gets the same message in English and in a language that was rare in the training text. What do you expect?', options: ['The same cost, as the meaning is the same', 'More tokens for the second one, so a higher cost', 'Fewer tokens, because rare words are skipped'], answer: 1, why: 'Rare text is built from more and smaller pieces. You pay for each piece, and each takes room.' }],
  random: [{ q: 'A support bot sometimes invents a refund rule. A teammate wants to set the temperature to 0. Does that fix it?', options: ['Yes, 0 switches invention off', 'Yes, but the answers get slower', 'No, it may now give the wrong rule every time'], answer: 2, why: 'Temperature changes how the dice fall, not what the model knows. Put the real rule in the prompt instead.' }],
}
