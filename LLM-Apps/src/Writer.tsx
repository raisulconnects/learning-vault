import { useMemo, useRef, useState } from 'react'
import { WordModel, join, pick, rng, shape, words } from './engine/tiny.ts'
import { Btn, Slider, useTick } from './ui.tsx'

/** The tiny word model at work: it shows its chances, then adds one word. You can also choose for it. */
export function Writer({ text, start, look: fixedLook, controls = true, max = 60, onWords }: { text: string; start: string; look?: number; controls?: boolean; max?: number; onWords?: (made: string[]) => void }) {
  const model = useMemo(() => new WordModel(text), [text])
  const first = useMemo(() => words(start), [start])
  const [made, setMade] = useState<string[]>([]), [run, setRun] = useState(false), [temp, setTemp] = useState(.8), [look0, setLook] = useState(3)
  const random = useRef(rng(Date.now()))
  const look = fixedLook ?? look0, all = [...first, ...made], full = made.length >= max
  const list = useMemo(() => shape(model.next(all, look), temp), [model, all.join(' '), look, temp])
  const put = (m: string[]) => { setMade(m); onWords?.(m) }
  const add = (w: string) => { if (!full) put([...made, w]) }
  useTick(() => { if (full) setRun(false); else add(pick(list, random.current)) }, 420, run)
  const top = list.slice(0, 6), rest = 1 - top.reduce((a, c) => a + c.p, 0)
  return <div>
    <div className="g2" style={{ alignItems: 'stretch' }}>
      <div className="paper" style={{ minHeight: 236 }}><span style={{ color: 'var(--soft)' }}>{join(first)}</span>{' '}
        {made.length > 0 && <>{join(all).slice(join(first).length).trimStart().split(' ').map((w, i, l) => <span key={i} style={i === l.length - 1 ? { background: 'var(--sun)', color: '#10241b', borderRadius: 4, padding: '0 4px' } : undefined}>{w}{i < l.length - 1 ? ' ' : ''}</span>)}</>}
        {full && <span className="small" style={{ display: 'block', marginTop: 10 }}>That is enough for one page. Start again to write another.</span>}</div>
      <div className="panel"><p className="small" style={{ margin: '0 0 8px' }}>Chance of each next word. Press one to choose it yourself.</p>
        <div className="bars">{Array.from({ length: 6 }, (_, i) => top[i]).map((c, i) => c ? <button type="button" key={i} disabled={full} onClick={() => { setRun(false); add(c.w) }}><span>{c.w}</span><i style={{ width: c.p * 100 + '%' }} /><span className="n">{Math.round(c.p * 100)}%</span></button> : <div key={i} />)}</div>
        <p className="small" style={{ margin: '8px 0 0' }}>All other words together: {Math.max(0, Math.round(rest * 100))}%</p></div>
    </div>
    <div className="row" style={{ marginTop: 14 }}>
      <Btn go disabled={full} onClick={() => setRun(!run)}>{run ? 'Pause' : 'Let it write'}</Btn>
      <Btn disabled={run || full} onClick={() => add(pick(list, random.current))}>Add one word</Btn>
      <Btn disabled={!made.length} onClick={() => { setRun(false); put([]) }}>Start again</Btn>
    </div>
    {controls && <div className="row" style={{ gap: 24, marginTop: 14 }}>
      <Slider label="Temperature: how daring it is" value={temp} set={setTemp} min={0} max={3} step={.1} show={temp.toFixed(1)} />
      {fixedLook === undefined && <Slider label="How many words it looks back" value={look0} set={setLook} min={0} max={3} show={look0 === 0 ? 'none' : String(look0)} />}
    </div>}
  </div>
}
