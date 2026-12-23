import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'motion/react'
import { COURSE, PARTS } from './course.tsx'
import { Btn, Slider } from './ui.tsx'

/* Live model of one server. Containers are stamped from one image, each can only serve a few
   visitors at once, and a broken one is replaced by a fresh copy instead of being repaired. */
type Box = { ver: number; st: 'moving' | 'up' | 'broken'; p: number; busy: number }
type Dot = { leg: 'in' | 'queue' | 'work' | 'out' | 'lost'; p: number; slot: number; j: number }
const EACH = 4, WORK = .6, FLY = .5, MOVE = .9

function Live() {
  const cv = useRef<HTMLCanvasElement>(null)
  const [copies, setCopies] = useState(3), [rate, setRate] = useState(7), [ver, setVer] = useState(1)
  const [stat, setStat] = useState({ up: 0, wait: 0, lost: 0, roll: false })
  const cfg = useRef({ copies, rate, ver }); cfg.current = { copies, rate, ver }
  const hurt = useRef<(i?: number) => void>(() => {})
  const still = useReducedMotion()
  useEffect(() => {
    const c = cv.current!, g = c.getContext('2d')!
    let W = 0, H = 0, raf = 0, last = 0, acc = 0, t = 0, shown = 0, lost = 0
    let boxes: Box[] = [], dots: Dot[] = []
    const col: Record<string, string> = {}
    const paint = () => { const i = document.createElement('i'); document.body.append(i); for (const k of ['ink', 'bg', 'panel', 'line', 'box', 'image', 'host', 'bad', 'sun', 'on', 'soft']) { i.style.color = `var(--${k})`; col[k] = getComputedStyle(i).color } i.remove() }
    const size = () => { const r = c.getBoundingClientRect(), d = devicePixelRatio || 1; W = r.width; H = r.height; c.width = W * d; c.height = H * d; g.setTransform(d, 0, 0, d, 0, 0) }
    const ro = new ResizeObserver(size); ro.observe(c); size(); paint()
    const mo = new MutationObserver(paint); mo.observe(document.documentElement, { attributes: true })
    const mq = matchMedia('(prefers-color-scheme: dark)'); mq.addEventListener('change', paint)

    const small = () => W < 560
    const slot = (i: number) => { const s = small(), cols = s ? 2 : 4, bw = s ? 78 : 118, bh = s ? 42 : 66, gap = s ? 10 : 16, x0 = s ? W * .36 : W * .3; return { x: x0 + (i % cols) * (bw + gap) + bw / 2, y: H - (s ? 48 : 62) - bh / 2 - Math.floor(i / cols) * (bh + gap), bw, bh } }
    const crash = (i: number) => { const b = boxes[i]; if (b?.st !== 'up') return; b.st = 'broken'; b.p = 0; b.busy = 0; dots.forEach(d => { if (d.slot === i && (d.leg === 'in' || d.leg === 'work')) { d.leg = 'lost'; d.p = 0; lost++ } }) }
    hurt.current = i => { const k = i ?? boxes.findIndex(b => b.st === 'up'); if (k >= 0) crash(k) }

    const step = (dt: number) => {
      t += dt; const { copies, rate, ver } = cfg.current
      while (boxes.length < copies) boxes.push({ ver, st: 'moving', p: -boxes.length * .12, busy: 0 })
      // A copy that is no longer wanted finishes its visitors first.
      while (boxes.length > copies) { const i = boxes.length - 1; dots.forEach(d => { if (d.slot === i && (d.leg === 'in' || d.leg === 'work')) { d.leg = 'queue'; d.slot = -1 } }); boxes.pop() }
      boxes.forEach(b => {
        if (b.st === 'up') return
        b.p += dt / MOVE
        if (b.p >= 1) { if (b.st === 'broken') { b.st = 'moving'; b.ver = ver; b.p = 0 } else b.st = 'up' }
      })
      // Update one at a time, and only while all others are healthy and this one is idle enough.
      if (boxes.every(b => b.st === 'up')) { const i = boxes.findIndex(b => b.ver !== ver); if (i >= 0) { dots.forEach(d => { if (d.slot === i && (d.leg === 'in' || d.leg === 'work')) { d.leg = 'queue'; d.slot = -1 } }); Object.assign(boxes[i], { st: 'moving', p: 0, ver, busy: 0 }) } }
      acc += dt * rate
      while (acc >= 1) { acc--; if (dots.length < 130) dots.push({ leg: 'queue', p: 0, slot: -1, j: Math.random() - .5 }) }
      dots = dots.filter(d => {
        if (d.leg === 'queue') {
          let best = -1; boxes.forEach((b, i) => { if (b.st === 'up' && b.busy < EACH && (best < 0 || b.busy < boxes[best].busy)) best = i })
          if (best >= 0) { d.leg = 'in'; d.p = 0; d.slot = best; boxes[best].busy++ }
          return true
        }
        d.p += dt / (d.leg === 'work' ? WORK : FLY)
        if (d.p < 1) return true
        d.p = 0
        if (d.leg === 'in') { d.leg = 'work'; return true }
        if (d.leg === 'work') { d.leg = 'out'; if (boxes[d.slot]) boxes[d.slot].busy = Math.max(0, boxes[d.slot].busy - 1); return true }
        return false
      })
    }
    const crate = (x: number, y: number, w: number, h: number, fill: string, label: string) => {
      g.fillStyle = fill; g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, 5); g.fill()
      g.strokeStyle = col.on; g.globalAlpha *= .28; g.lineWidth = 2; g.beginPath()
      for (let i = 1; i < 8; i++) { g.moveTo(x - w / 2 + w * i / 8, y - h / 2 + 5); g.lineTo(x - w / 2 + w * i / 8, y + h / 2 - 5) } g.stroke(); g.globalAlpha /= .28
      g.fillStyle = fill; const lw = small() ? 34 : 46; g.fillRect(x - lw / 2, y - 11, lw, 22)
      g.fillStyle = col.on; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${small() ? 14 : 18}px "Familjen Grotesk Variable"`; g.fillText(label, x, y + 1)
    }
    const draw = () => {
      const s = small(), I = { x: s ? 52 : W * .12, y: s ? H * .62 : H * .56 }, V = { x: s ? W * .68 : W * .62, y: 34 }
      g.clearRect(0, 0, W, H)
      // the server
      const a = slot(0), z = slot(s ? 1 : 3)
      g.fillStyle = col.host; g.beginPath(); g.roundRect(a.x - a.bw / 2 - 14, H - (s ? 40 : 52), z.x - a.x + a.bw + 28, s ? 30 : 38, 8); g.fill()
      g.fillStyle = col.on; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 ${s ? 13 : 16}px "Atkinson Hyperlegible Next Variable"`; g.fillText(s ? 'One server' : 'One server running Docker', (a.x + z.x) / 2, H - (s ? 25 : 32))
      // the image: a stack of sheets
      const iw = s ? 76 : 138
      for (let i = 0; i < 4; i++) { const y = I.y + (s ? 14 : 20) * (1.5 - i), d = s ? 9 : 15; g.fillStyle = col.image; g.strokeStyle = col.panel; g.lineWidth = 2.5; g.beginPath(); g.moveTo(I.x - iw / 2, y); g.lineTo(I.x, y - d * 1.5); g.lineTo(I.x + iw / 2, y); g.lineTo(I.x, y + d * 1.5); g.closePath(); g.fill(); g.stroke() }
      g.fillStyle = col.ink; g.font = `700 ${s ? 14 : 18}px "Familjen Grotesk Variable"`; g.fillText('Image', I.x, I.y + (s ? 54 : 76)); g.font = `500 ${s ? 13 : 15}px "Atkinson Hyperlegible Next Variable"`; g.fillText(`version ${cfg.current.ver}`, I.x, I.y + (s ? 71 : 97))
      // empty places, then containers
      boxes.forEach((b, i) => {
        const p = slot(i)
        g.strokeStyle = col.line; g.lineWidth = 2; g.setLineDash([6, 5]); g.beginPath(); g.roundRect(p.x - p.bw / 2, p.y - p.bh / 2, p.bw, p.bh, 5); g.stroke(); g.setLineDash([])
        const fill = b.ver % 2 ? col.box : col.ink, k = Math.max(0, Math.min(1, b.p)), e = 1 - (1 - k) ** 3
        if (b.st === 'broken') { g.save(); g.globalAlpha = 1 - k; g.translate(p.x, p.y + k * 26); g.rotate(k * .25); crate(0, 0, p.bw, p.bh, col.bad, 'crash'); g.restore() }
        else if (b.st === 'up' || b.p > 0) { const m = b.st === 'up' ? 1 : e, z = .35 + .65 * m; crate(I.x + (p.x - I.x) * m, I.y + (p.y - I.y) * m - Math.sin(m * Math.PI) * 40, p.bw * z, p.bh * z, fill, 'v' + b.ver) }
      })
      // visitors
      let q = 0; const wi: number[] = [], r = s ? 4.5 : 6
      for (const d of dots) {
        const p = d.slot >= 0 ? slot(d.slot) : null
        let x = V.x, y = V.y; g.fillStyle = col.ink
        if (d.leg === 'queue') { const cols = s ? 16 : 30; x = V.x + (q % cols - cols / 2 + .5) * (r * 2 + 2); y = V.y + 18 + Math.floor(q / cols) * (r * 2 + 2); q++; if (y > V.y + 50) continue; g.fillStyle = col.bad }
        else if (p && d.leg === 'in') { x = V.x + d.j * 60 + (p.x - V.x - d.j * 60) * d.p; y = V.y + 14 + (p.y - p.bh / 2 - V.y - 14) * d.p }
        else if (p && d.leg === 'work') { const n = wi[d.slot] = (wi[d.slot] ?? -1) + 1; x = p.x + (n - 1.5) * (r * 2 + 4); y = p.y - p.bh / 2 + 2; g.fillStyle = col.sun }
        else if (p && d.leg === 'out') { x = p.x + d.j * 60; y = p.y - p.bh / 2 - d.p * 60; g.globalAlpha = 1 - d.p; g.fillStyle = col.box }
        else if (p) { x = p.x + d.j * 90; y = p.y - p.bh / 2 + d.p * 40; g.globalAlpha = 1 - d.p; g.fillStyle = col.bad }
        g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.globalAlpha = 1
      }
      g.fillStyle = col.ink; g.textAlign = 'center'; g.font = `700 ${s ? 15 : 19}px "Familjen Grotesk Variable"`; g.fillText('Visitors', V.x, V.y - 14)
      if (t - shown > .3) { shown = t; setStat({ up: boxes.filter(b => b.st === 'up').length, wait: q, lost, roll: boxes.some(b => b.ver !== cfg.current.ver) }) }
    }
    const click = (e: MouseEvent) => { const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; const i = boxes.findIndex((_, i) => { const p = slot(i); return Math.abs(x - p.x) < p.bw / 2 && Math.abs(y - p.y) < p.bh / 2 }); if (i >= 0) crash(i) }
    c.addEventListener('click', click)
    if (still) { for (let i = 0; i < 300; i++) step(.02); draw() }
    // With reduced motion the picture is redrawn calmly, twice a second.
    const timer = still ? setInterval(() => { for (let i = 0; i < 25; i++) step(.02); draw() }, 500) : 0
    if (!still) raf = requestAnimationFrame(function f(n) { const dt = Math.min(.05, (n - (last || n)) / 1000); last = n; step(dt); draw(); raf = requestAnimationFrame(f) })
    return () => { cancelAnimationFrame(raf); clearInterval(timer); ro.disconnect(); mo.disconnect(); mq.removeEventListener('change', paint); c.removeEventListener('click', click) }
  }, [still])
  const slow = stat.wait > 6
  return <div className="live">
    <canvas ref={cv} role="img" aria-label="Containers made from one image, serving visitors on one server" style={{ cursor: 'pointer' }} />
    <div className="row" style={{ gap: 24, marginTop: 10, alignItems: 'end' }}>
      <Slider label="Containers" value={copies} set={setCopies} min={1} max={8} show={String(copies)} /><Slider label="Traffic" value={rate} set={setRate} min={2} max={22} show={rate + ' visitors/s'} />
      <Btn onClick={() => hurt.current()}>Break a container</Btn><Btn go disabled={stat.roll} onClick={() => setVer(ver + 1)}>Ship version {ver + 1}</Btn>
    </div>
    <p style={{ margin: '14px 0 0', minHeight: 82 }}><b className={slow ? 'bad' : ''}>{stat.up} of {copies} running, {stat.wait} waiting, {stat.lost} lost in crashes.</b> {stat.roll ? 'Old copies are being swapped for new ones, one at a time.' : slow ? 'Too much work for these copies. Add containers with the slider.' : 'Click a container to break it. Nobody repairs it: a fresh copy of the same image takes its place.'}</p>
  </div>
}
const link = { textDecoration: 'none', display: 'inline-flex', alignItems: 'center' }
export function Home({ done }: { done: string[] }) {
  const next = COURSE.find(c => !done.includes(c.id)) ?? COURSE[0]
  return <>
    <h1>Learn Docker by watching it ship</h1>
    <p className="lead" style={{ marginBottom: 20 }}>Pack an app once, with everything it needs. Then run as many identical copies as you like, on any machine with Docker.</p>
    <div className="row"><a className="b go" style={link} href={'#' + next.id}>{done.length ? `Continue: ${next.title}` : 'Start the first lesson'}</a><a className="b" style={link} href="#playground">Open the playground</a></div>
    <Live />
    <h2>What you will learn</h2>
    <div className="map">{PARTS.map(p => <div key={p}><h3 style={{ marginBottom: 6 }}>{p}</h3>{COURSE.filter(c => c.part === p).map(c => <a key={c.id} href={'#' + c.id}><b>{c.title}</b><span>{c.lead}</span></a>)}</div>)}</div>
  </>
}
