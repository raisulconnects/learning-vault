import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { motion, AnimatePresence, useReducedMotion } from 'motion/react'
import { sorted, type MiniRedis } from './engine/miniRedis.ts'

/** Calls fn every ms while on, always with the latest closure. */
export function useTick(fn: () => void, ms: number, on = true) {
  const f = useRef(fn)
  useEffect(() => { f.current = fn })
  useEffect(() => { if (!on) return; const t = setInterval(() => f.current(), ms); return () => clearInterval(t) }, [ms, on])
}
/** setTimeout that is cleaned up when the lesson closes. */
export function useLater() {
  const ts = useRef(new Set<number>())
  const clear = useCallback(() => { ts.current.forEach(clearTimeout); ts.current.clear() }, [])
  useEffect(() => clear, [clear])
  const later = useCallback((fn: () => void, ms: number) => { const t = window.setTimeout(() => { ts.current.delete(t); fn() }, ms); ts.current.add(t) }, [])
  return { later, clear }
}

export function useNarrow() {
  const [n, set] = useState(() => matchMedia('(max-width: 600px)').matches)
  useEffect(() => { const m = matchMedia('(max-width: 600px)'), f = () => set(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  return n
}

export const Btn = ({ go, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { go?: boolean }) =>
  <button type="button" {...p} className={'b' + (go ? ' go' : '')} />

export function Tabs<T extends string>({ items, value, set, label }: { items: readonly (readonly [T, string])[]; value: T; set: (v: T) => void; label: string }) {
  return <div className="tabs" role="group" aria-label={label}>{items.map(([id, name]) =>
    <button type="button" key={id} aria-pressed={id === value} onClick={() => set(id)}>{name}</button>)}</div>
}
export const Slider = ({ label, value, set, min, max, step = 1, show }: { label: string; value: number; set: (n: number) => void; min: number; max: number; step?: number; show: string }) =>
  <label className="sl">{label}<output>{show}</output><input type="range" aria-valuetext={show} {...{ min, max, step, value }} onChange={e => set(+e.target.value)} /></label>

export const Stage = ({ title, hint, right, children }: { title: string; hint?: ReactNode; right?: ReactNode; children: ReactNode }) =>
  <section className="stage" aria-label={title}><div className="hd"><div><h3>{title}</h3>{hint && <p className="hint">{hint}</p>}</div>{right}</div>{children}</section>
export const Note = ({ title, children }: { title: string; children: ReactNode }) => <aside className="note"><b className="t">{title}</b><p>{children}</p></aside>
export const Trade = ({ gain, cost, a = 'What you gain', b = 'What it costs you' }: { gain: ReactNode[]; cost: ReactNode[]; a?: string; b?: string }) =>
  <div className="trade">{([[a, gain], [b, cost]] as const).map(([t, l]) => <div key={t}><h3>{t}</h3><ul>{l.map((x, i) => <li key={i}>{x}</li>)}</ul></div>)}</div>
export const Table = ({ head, rows }: { head: string[]; rows: ReactNode[][] }) =>
  <div className="tw"><table style={{ minWidth: head.length > 3 ? 760 : head.length > 2 ? 560 : 0 }}><thead><tr>{head.map(h => <th key={h}>{h}</th>)}</tr></thead>
    <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody></table></div>

/** One or more snippets of the same idea, e.g. { JavaScript: '...', Python: '...' } */
export function Code({ title, src }: { title: string; src: string | Record<string, string> }) {
  const all = typeof src === 'string' ? { '': src } : src
  const names = Object.keys(all)
  const [on, setOn] = useState(names[0])
  const [msg, setMsg] = useState('Copy')
  const { later } = useLater()
  const text = (all[on] ?? all[names[0]]).trim()
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setMsg('Copied') } catch { setMsg('Select the text to copy') }
    later(() => setMsg('Copy'), 1800)
  }
  return <div className="code"><div className="bar"><span>{title}</span>
    {names.length > 1 && names.map(n => <button type="button" key={n} aria-pressed={n === on} onClick={() => setOn(n)}>{n}</button>)}
    <button type="button" onClick={copy}>{msg}</button></div>
    <pre tabIndex={0}>{text.split('\n').map((l, i) => {
      const m = l.match(/^(.*?)((?:^|\s)(?:#|\/\/|--) .*)$/)
      return <div key={i}>{m ? <>{m[1]}<span className="cm">{m[2]}</span></> : l || ' '}</div>
    })}</pre></div>
}

/* ---------- Scenario: a step-by-step animated diagram ---------- */
export type Kind = 'app' | 'redis' | 'db' | 'ai' | 'user'
export type NodeDef = { id: string; x: number; y: number; name: string; kind: Kind; idle?: string; phone?: [number, number] }
export type Move = { from: string; to: string; label?: string; tone?: 'bad' | 'quiet'; at?: number; phoneAt?: number }
export type Step = { say: ReactNode; moves?: Move[]; show?: Record<string, string>; off?: string[]; hot?: string[] }

export function Scenario({ title, nodes: defs, wires, steps, height = 320, phoneWidth = 30 }: { title: string; nodes: NodeDef[]; wires: [string, string][]; steps: Step[]; height?: number; phoneWidth?: number }) {
  // Phones are tall, so the diagram is turned on its side: left-to-right becomes top-to-bottom.
  const narrow = useNarrow(), edge = phoneWidth / 2
  const nodes = !narrow ? defs : defs.map(n => { const [x, y] = n.phone ?? [n.y, n.x]; return { ...n, x: Math.max(edge, Math.min(100 - edge, x)), y } })
  const [i, setI] = useState(0)
  const [play, setPlay] = useState(false)
  const still = useReducedMotion()
  const step = steps[i]
  const last = i === steps.length - 1
  useTick(() => { if (last) setPlay(false); else setI(i + 1) }, 4200, play)
  const at = (id: string) => nodes.find(n => n.id === id)!
  // Box contents carry forward from earlier steps until a step changes them.
  const show = Object.assign({}, ...steps.slice(0, i + 1).map(s => s.show ?? {})) as Record<string, string>
  const active = (a: string, b: string) => step.moves?.some(m => (m.from === a && m.to === b) || (m.from === b && m.to === a))
  const go = (n: number) => { setPlay(false); setI(n) }
  return <Stage title={title}>
    <div className="flow" style={{ height: narrow ? 500 : height }}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
        {wires.map(([a, b]) => <line key={a + b} x1={at(a).x} y1={at(a).y} x2={at(b).x} y2={at(b).y} vectorEffect="non-scaling-stroke"
          stroke={active(a, b) ? 'var(--ink)' : 'var(--line)'} strokeWidth={active(a, b) ? 3 : 2} />)}
      </svg>
      {nodes.map(n => <div key={n.id} className={`node k-${n.kind}${step.off?.includes(n.id) ? ' off' : ''}${step.hot?.includes(n.id) ? ' hot' : ''}`} style={{ left: n.x + '%', top: n.y + '%', width: narrow ? phoneWidth + '%' : undefined }}>
        <b>{n.name}</b><div>{show[n.id] ?? n.idle ?? ''}</div></div>)}
      {step.moves?.map((m, j) => {
        const a = at(m.from), b = at(m.to), t = (narrow ? m.phoneAt : undefined) ?? m.at ?? .5
        const pos = (k: number) => ({ left: a.x + (b.x - a.x) * k + '%', top: a.y + (b.y - a.y) * k + '%' })
        return <div key={`${i}-${j}`}>
          {!still && <motion.i className={`dot k-${a.kind}`} initial={pos(0)} animate={pos(1)} transition={{ duration: 1.3, repeat: Infinity, repeatDelay: .35, ease: 'easeInOut' }} />}
          {m.label && <span className={'chip ' + (m.tone ?? '')} style={{ ...pos(t), marginTop: !narrow && Math.abs(a.y - b.y) < 4 ? -62 : 0 }}>{still ? `to ${b.name}: ` : ''}{m.label}</span>}
        </div>
      })}
    </div>
    <div className="say" aria-live="polite">{step.say}</div>
    <div className="row">
      <Btn go onClick={() => { if (last) setI(0); setPlay(!play || last) }}>{play && !last ? 'Pause' : last ? 'Play again' : 'Play'}</Btn>
      <Btn disabled={i === 0} onClick={() => go(i - 1)}>Back</Btn>
      <Btn disabled={last} onClick={() => go(i + 1)}>Next step</Btn>
      <div className="pips">{steps.map((_, j) => <button type="button" key={j} className={j <= i ? 'on' : ''} aria-label={`Step ${j + 1} of ${steps.length}`} aria-current={j === i ? 'step' : undefined} onClick={() => go(j)} />)}</div>
    </div>
  </Stage>
}
/** Several scenarios that share one stage. */
export function Scenarios({ label, items }: { label: string; items: Record<string, { name: string; after?: ReactNode } & React.ComponentProps<typeof Scenario>> }) {
  const ids = Object.keys(items)
  const [id, set] = useState(ids[0])
  const { name: _, after, ...s } = items[id]
  return <div><Tabs label={label} value={id} set={set} items={ids.map(k => [k, items[k].name] as const)} /><Scenario key={id} {...s} />{after}</div>
}

/* ---------- Draws what is really inside the practice engine ---------- */
export function KeyView({ db, only, showTtl = true }: { db: MiniRedis; only?: string; showTtl?: boolean }) {
  const still = useReducedMotion()
  const pop = still ? {} : { layout: true, initial: { scale: .5, opacity: 0 }, animate: { scale: 1, opacity: 1 }, exit: { scale: .5, opacity: 0 } }
  const list = db.entries().filter(e => !only || e.key === only)
  if (!list.length) return <p className="small">{only ? `The key ${only} does not exist right now. Redis deletes a collection when it becomes empty.` : 'Nothing stored yet. Run a SET command and it will appear here.'}</p>
  return <div className="kv">{list.map(({ key, val, ttl }) => <div className="panel" key={key}>
    <div className="key">{key}<span>{val.type === 'zset' ? 'sorted set' : val.type}{showTtl && ttl !== null && `, expires in ${Math.ceil(ttl / 1000)}s`}</span></div>
    {val.type === 'string' && <span className="cell">{val.v || '(empty)'}</span>}
    {val.type === 'hash' && [...val.v].map(([f, v]) => <div className="cells" key={f} style={{ marginBottom: 5 }}><span className="cell alt">{f}</span><motion.span key={v} className="cell" {...pop}>{v}</motion.span></div>)}
    {val.type === 'list' && <div className="cells"><span className="small">left</span><AnimatePresence initial={false}>{val.v.map((v, i, a) =>
      <motion.span className="cell" key={v + ':' + a.slice(i).filter(x => x === v).length} {...pop}>{v}</motion.span>)}</AnimatePresence><span className="small">right</span></div>}
    {val.type === 'set' && <div className="cells"><AnimatePresence initial={false}>{[...val.v].map(v => <motion.span className="cell bubble" key={v} {...pop}>{v}</motion.span>)}</AnimatePresence></div>}
    {val.type === 'zset' && (() => { const l = sorted(val.v).reverse(), max = Math.max(1, ...l.map(x => x[1])); return l.map(([m, s], i) =>
      <motion.div className="zr" key={m} layout={!still}><span>{i + 1}</span><span>{m}</span><i style={{ width: Math.max(0, Math.min(100, s / max * 100)) + '%' }}>{s}</i></motion.div>) })()}
    {val.type === 'stream' && val.v.slice(-6).map(e => <div className="cells" key={e.id} style={{ marginBottom: 5 }}><span className="cell alt">{e.id}</span><span className="cell">{e.fields.map(f => f.join(': ')).join(', ')}</span></div>)}
  </div>)}</div>
}

/* ---------- Quiz ---------- */
export type Q = { q: string; options: string[]; answer: number; why: string }
export function Quiz({ items }: { items: Q[] }) {
  const [picked, pick] = useState<Record<number, number>>({})
  return <>{items.map((x, i) => {
    const p = picked[i], done = p !== undefined
    return <div className="q" key={i}><h3>{x.q}</h3>
      <div className="opts">{x.options.map((o, j) => <button type="button" key={j} disabled={done} onClick={() => pick({ ...picked, [i]: j })}
        className={!done ? '' : j === x.answer ? 'right' : j === p ? 'wrong' : ''}>{o}</button>)}</div>
      <div aria-live="polite">{done && <p className="why"><b>{p === x.answer ? 'Right. ' : 'Not quite. '}</b>{x.why}</p>}</div></div>
  })}</>
}
