import { useState } from 'react'
import { longestCopy, words } from '../engine/tiny.ts'
import { CAPITALS, RECIPES, SEA, SHOP } from '../engine/texts.ts'
import { Btn, Note, Stage } from '../ui.tsx'
import { Writer } from '../Writer.tsx'

const TEXTS = { Lamps: [SHOP, 'the lamp'], Cooking: [RECIPES, 'heat the'], 'The sea': [SEA, 'the captain'], Capitals: [CAPITALS, 'the capital of'], 'Sea and cooking': [SEA + RECIPES, 'the sailors'] } as const
type T = keyof typeof TEXTS
const clean = (s: string) => s.trim().replace(/\n+/g, '\n')
export const Playground = () => {
  const [draft, setDraft] = useState(clean(SHOP)), [text, setText] = useState(clean(SHOP)), [start, setStart] = useState('the lamp'), [n, setN] = useState(0), [made, setMade] = useState<string[]>([])
  const learn = (t: string, s = start) => { setText(t); setStart(s); setMade([]); setN(n + 1) }
  const ws = words(text), copy = longestCopy([...words(start), ...made], text), few = words(draft).length < 20
  return <>
    <p>Here is the tiny model again, and this time you decide what it reads. Paste an email, a poem, your own notes. Everything stays in this page. Nothing is sent anywhere.</p>
    <Stage title="1. What it reads" hint="A few hundred words are enough. Simple sentences that share many words work best.">
      <div className="tabs" role="group" aria-label="Example texts">{(Object.keys(TEXTS) as T[]).map(k => <button type="button" key={k} aria-pressed={text === clean(TEXTS[k][0])} onClick={() => { const t = clean(TEXTS[k][0]); setDraft(t); learn(t, TEXTS[k][1]) }}>{k}</button>)}</div>
      <label><span className="small">Training text</span><textarea rows={7} maxLength={20000} value={draft} onChange={e => setDraft(e.target.value)} /></label>
      <div className="row" style={{ marginTop: 10, alignItems: 'end' }}><label style={{ flex: '1 1 220px' }}><span className="small">How the text should begin</span><input type="text" maxLength={80} value={start} onChange={e => { setStart(e.target.value); setMade([]); setN(n + 1) }} /></label><Btn go disabled={few || clean(draft) === text} onClick={() => learn(clean(draft))}>Train on this text</Btn></div>
      <p className="small" style={{ margin: '10px 0 0' }} aria-live="polite">{few ? 'Please give it at least 20 words.' : clean(draft) !== text ? 'You changed the text. Press “Train on this text” to use it.' : `Trained on ${ws.length} words, ${new Set(ws).size} of them different.`}</p>
    </Stage>
    <Stage title="2. What it writes"><Writer key={n} text={text} start={start || 'the'} onWords={setMade} max={80} /></Stage>
    <Stage title="3. Did it copy?" hint="The longest piece that stands word for word in the training text."><div className="panel" aria-live="polite" style={{ minHeight: 84 }}>{made.length < 5 ? <span className="small">Let it write at least five words.</span> : <><b>{copy.length} words in a row:</b> “{copy.join(' ')}”</>}</div></Stage>
    <h2>Experiments worth ten minutes</h2>
    <ol>
      <li><b>Copying or creating?</b> Set it to look back 3 words, with temperature 0. It repeats long pieces of its text. Now set the temperature to 1.5. It gets more original, and makes less sense.</li>
      <li><b>Too little to read.</b> Train it on three sentences. It can only repeat them. This is called <b>overfitting</b>: it learned the text by heart, and not the language.</li>
      <li><b>Two worlds.</b> Choose “Sea and cooking”, and let it write. At a shared word such as “the”, it can jump from the ship into the frying pan.</li>
      <li><b>Going in circles.</b> Set the temperature to 0 and wait. It will often say the same thing again and again. Large models can do this too, when they always take the most likely word.</li>
      <li><b>What you feed is what you get.</b> Change every “warm” to “cold” in the lamp text and train again. Its opinions come from its reading.</li>
    </ol>
    <Note title="What this model can’t show you">It only counts words that stand side by side. It has no idea what a lamp is, and it can’t follow an instruction. Large models learned patterns that go much deeper. But the loop is the same: look, give chances, pick one, repeat.</Note>
  </>
}
