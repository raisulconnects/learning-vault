import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'motion/react'
import { COURSE, PARTS } from './course.tsx'
import { Btn, Slider } from './ui.tsx'

/* Live model: each dot is one request. It asks Redis, and on a miss goes on to the
   database, which can only handle a few at a time. The rest pile up. */
type D = { leg: 'toR' | 'backR' | 'toD' | 'queue' | 'work' | 'backD'; p: number; born: number; miss: boolean; j: number }
const DB_SLOTS = 3, DB_TIME = .75, TRAVEL = .55

function Live() {
  const cv = useRef<HTMLCanvasElement>(null)
  const [hit, setHit] = useState(85), [rate, setRate] = useState(12), [on, setOn] = useState(true)
  const [stat, setStat] = useState({ wait: 0, q: 0 })
  const cfg = useRef({ hit, rate, on }); cfg.current = { hit, rate, on }
  const still = useReducedMotion()
  useEffect(() => {
    const c = cv.current!, g = c.getContext('2d')!
    let ds: D[] = [], last = 0, acc = 0, t = 0, raf = 0, W = 0, H = 0, waits: number[] = [], shown = 0
    let col: Record<string, string> = {}
    const paint = () => { const probe = document.createElement('i'); document.body.append(probe); for (const k of ['ink', 'bg', 'panel', 'line', 'redis', 'app', 'db', 'on', 'soft']) { probe.style.color = `var(--${k})`; col[k] = getComputedStyle(probe).color } probe.remove() }
    const size = () => { const r = c.getBoundingClientRect(), d = devicePixelRatio || 1; W = r.width; H = r.height; c.width = W * d; c.height = H * d; g.setTransform(d, 0, 0, d, 0, 0) }
    const ro = new ResizeObserver(size); ro.observe(c); size(); paint()
    const mo = new MutationObserver(paint); mo.observe(document.documentElement, { attributes: true })
    const mq = matchMedia('(prefers-color-scheme: dark)'); mq.addEventListener('change', paint)
    const step = (dt: number) => {
      t += dt; acc += dt * cfg.current.rate
      while (acc >= 1) { acc--; if (ds.length < 260) ds.push({ leg: cfg.current.on ? 'toR' : 'toD', p: 0, born: t, miss: Math.random() * 100 >= cfg.current.hit, j: Math.random() - .5 }) }
      let busy = ds.filter(d => d.leg === 'work').length
      ds = ds.filter(d => {
        if (d.leg === 'queue') { if (busy < DB_SLOTS) { d.leg = 'work'; d.p = 0; busy++ } return true }
        d.p += dt / (d.leg === 'work' ? DB_TIME : TRAVEL)
        if (d.p < 1) return true
        d.p = 0
        if (d.leg === 'toR') { if (!cfg.current.on) d.miss = true; d.leg = 'backR' }
        else if (d.leg === 'backR') { if (!d.miss) { waits.push(t - d.born); return false } d.leg = 'toD' }
        else if (d.leg === 'toD') d.leg = 'queue'
        else if (d.leg === 'work') d.leg = 'backD'
        else { waits.push(t - d.born); return false }
        return true
      })
      waits = waits.slice(-40)
    }
    const draw = () => {
      const s = W < 560, bw = s ? 84 : 150, bh = s ? 54 : 76, A = { x: bw / 2 + 4, y: H / 2 }, R = { x: W * .66, y: H * .2 }, B = { x: W * .66, y: H * .78 }
      const qn = ds.filter(d => d.leg === 'queue').length, r = s ? 5 : 7
      g.clearRect(0, 0, W, H); g.lineCap = 'round'
      for (const [n, dim] of [[R, !cfg.current.on], [B, false]] as const) { g.strokeStyle = col.line; g.lineWidth = s ? 16 : 26; g.globalAlpha = dim ? .35 : 1; g.beginPath(); g.moveTo(A.x, A.y); g.lineTo(n.x, n.y); g.stroke() }
      g.globalAlpha = 1
      let qi = 0, wi = 0
      for (const d of ds) {
        const target = d.leg === 'toR' || d.leg === 'backR' ? R : B
        const k = d.leg === 'toR' || d.leg === 'toD' ? d.p : 1 - d.p, lane = (d.leg.startsWith('to') ? -1 : 1) * (s ? 4 : 6) + d.j * 4
        let x = A.x + (target.x - A.x) * k, y = A.y + (target.y - A.y) * k + lane
        if (d.leg === 'queue') { const cols = s ? 6 : 14; x = B.x + bw / 2 + 16 + (qi % cols) * (r * 2 + 2); y = B.y + bh / 2 - r - Math.floor(qi / cols) * (r * 2 + 2); qi++; if (x > W - 4) continue }
        if (d.leg === 'work') { x = B.x - bw / 2 + 18 + wi++ * (r * 2 + 6); y = B.y + bh / 2 + r + 8 }
        g.fillStyle = d.leg === 'backR' && !d.miss ? col.redis : d.leg === 'queue' || d.leg === 'work' || d.leg === 'backD' ? col.db : col.app
        g.beginPath(); g.arc(x, y, r, 0, 7); g.fill()
      }
      const box = (n: { x: number; y: number }, name: string, sub: string, k: string) => {
        g.fillStyle = k; g.beginPath(); g.roundRect(n.x - bw / 2, n.y - bh / 2, bw, bh, 12); g.fill()
        g.fillStyle = col.on; g.textAlign = 'center'; g.font = `700 ${s ? 15 : 21}px "Familjen Grotesk Variable"`; g.fillText(name, n.x, n.y - (s ? 2 : 3))
        g.font = `500 ${s ? 11.5 : 14.5}px "Atkinson Hyperlegible Next Variable"`; g.fillText(sub, n.x, n.y + (s ? 14 : 19))
      }
      box(A, 'Your app', 'asks', col.app)
      box(R, 'Redis', cfg.current.on ? 'in memory' : 'switched off', cfg.current.on ? col.redis : col.soft)
      box(B, 'Database', qn > 30 ? 'overloaded!' : qn > 4 ? 'getting busy' : 'on disk', col.db)
      if (t - shown > .4) { shown = t; setStat({ wait: waits.length ? waits.reduce((a, b) => a + b, 0) / waits.length : 0, q: qn }) }
    }
    if (still) { for (let i = 0; i < 400; i++) step(.02); draw(); setStat({ wait: waits.reduce((a, b) => a + b, 0) / (waits.length || 1), q: ds.filter(d => d.leg === 'queue').length }) }
    else raf = requestAnimationFrame(function f(n) { const dt = Math.min(.05, (n - (last || n)) / 1000); last = n; step(dt); draw(); raf = requestAnimationFrame(f) })
    return () => { cancelAnimationFrame(raf); ro.disconnect(); mo.disconnect(); mq.removeEventListener('change', paint) }
  }, still ? [still, hit, rate, on] : [still])
  const calm = stat.q <= 4
  return <div className="live">
    <canvas ref={cv} role="img" aria-label="Requests moving between your app, Redis and the database" />
    <div className="row" style={{ gap: 24, marginTop: 10, alignItems: 'end' }}>
      <Slider label="Answers found in Redis" value={hit} set={setHit} min={0} max={99} show={hit + '%'} /><Slider label="Traffic" value={rate} set={setRate} min={2} max={24} show={rate + ' requests/s'} />
      <Btn go={on} onClick={() => setOn(!on)}>{on ? 'Switch Redis off' : 'Switch Redis on'}</Btn>
    </div>
    <p style={{ margin: '14px 0 0', minHeight: 54 }}><b className={calm ? '' : 'bad'}>{stat.q} waiting at the database, average trip {stat.wait.toFixed(1)}s in slow motion.</b> {calm ? 'The database copes. Now switch Redis off.' : 'The database can only do a few at once, so requests pile up. This is the problem Redis solves.'}</p>
  </div>
}
export function Home({ done }: { done: string[] }) {
  const next = COURSE.find(c => !done.includes(c.id)) ?? COURSE[0]
  return <>
    <h1>Learn Redis by watching it move</h1>
    <p className="lead" style={{ marginBottom: 20 }}>Each dot below is someone waiting for an answer. Redis replies from memory. The database is careful, and slow.</p>
    <div className="row"><a className="b go" style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center' }} href={'#' + next.id}>{done.length ? `Continue: ${next.title}` : 'Start the first lesson'}</a><a className="b" style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center' }} href="#playground">Open the playground</a></div>
    <Live />
    <h2>What you will learn</h2>
    <div className="map">{PARTS.map(p => <div key={p}><h3 style={{ marginBottom: 6 }}>{p}</h3>{COURSE.filter(c => c.part === p).map(c => <a key={c.id} href={'#' + c.id}><b>{c.title}</b><span>{c.lead}</span></a>)}</div>)}</div>
  </>
}
