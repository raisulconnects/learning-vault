import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { MiniDocker, type Container, type Image, type Layer, type Page } from '../engine/miniDocker.ts'
import { Btn, Code, Note, Stage, useLater, useNarrow, useTick, type Q } from '../ui.tsx'

/* ---------- recipes ---------- */
/** Remove what would get in the way, so a recipe works from any starting point. */
const clear = (d: MiniDocker, names: string[], ports: number[] = []) => {
  const c = d.containers.filter(x => names.includes(x.name) || (x.state === 'running' && x.ports.some(p => ports.includes(p.host)))).map(x => x.name)
  return c.length ? [`docker rm -f ${c.join(' ')}`] : []
}
const ORDER = 'docker exec db sh -c "echo one desk lamp > /var/lib/postgresql/orders.txt"'
const READ = 'docker exec db cat /var/lib/postgresql/orders.txt'
const DB = 'docker run -d --name db -e POSTGRES_PASSWORD=secret postgres:18'
const SAFE = 'docker run -d --name db -e POSTGRES_PASSWORD=secret -v shop-data:/var/lib/postgresql postgres:18'
const RECIPES: { name: string; list: (d: MiniDocker) => string[]; after: ReactNode }[] = [
  { name: 'First container', list: d => [...clear(d, ['hello']), 'docker run --name hello hello-world', 'docker ps', 'docker ps -a'],
    after: <>The program printed its text and ended, so the container stopped. <code>docker ps</code> hides stopped containers, <code>docker ps -a</code> shows them.</> },
  { name: 'Web server on port 8080', list: d => [...clear(d, ['web'], [8080]), 'docker run -d --name web -p 8080:80 nginx', 'docker ps', 'curl localhost:8080'],
    after: <>nginx listens on port 80 inside its container. <code>-p 8080:80</code> joins your port 8080 to it. Press “Open localhost:8080”.</> },
  { name: 'Database that forgets', list: d => [...clear(d, ['db']), DB, ORDER, READ, 'docker rm -f db', DB, READ],
    after: <>The second database never saw the order. The old file still sits in a store with a random name, but no container points to it, so for the shop it is lost.</> },
  { name: 'Database that remembers', list: d => [...clear(d, ['db']), SAFE, ORDER, 'docker rm -f db', SAFE, READ],
    after: <>Same accident, happy ending. The order lives in the volume <code>shop-data</code>, and the new container was given the same volume.</> },
  { name: 'Port clash', list: d => [...clear(d, ['web', 'web2'], [8080, 8081]), 'docker run -d --name web -p 8080:80 nginx', 'docker run -d --name web2 -p 8080:80 nginx', 'docker run -d --name web2 -p 8081:80 nginx', 'docker ps'],
    after: <>One port on your computer can lead to one container only. Both still use port 80 inside, which is fine, because each has its own network space.</> },
  { name: 'Clean up', list: d => [...(d.containers.length ? ['docker rm -f $(docker ps -aq)'] : []), 'docker system prune -a -f', 'docker volume ls'],
    after: <>Containers and images are gone. Volumes are still there: Docker does not throw data away unless you ask for it by name or with <code>docker volume prune</code>.</> },
]

/* ---------- the picture ---------- */
type Branch = { layer: Layer; kids: Branch[]; ends: Image[]; users: number }
/** Images that start with the same layers share a trunk, exactly like on disk. */
function grow(images: Image[]): Branch[] {
  const root: Branch[] = []
  for (const img of images) {
    let level = root, node: Branch | undefined
    for (const l of img.layers) {
      node = level.find(b => b.layer.id === l.id)
      if (!node) level.push(node = { layer: l, kids: [], ends: [], users: 0 })
      node.users++; level = node.kids
    }
    node?.ends.push(img)
  }
  return root
}
const mb = (n: number) => n >= 1000 ? (n / 1000).toFixed(1) + ' GB' : n >= 1 ? Math.round(n) + ' MB' : 'tiny'
const pop = { initial: { opacity: 0, scale: .8 }, animate: { opacity: 1, scale: 1 }, exit: { opacity: 0, scale: .8 }, transition: { duration: .3 } }

const leaves = (b: Branch): number => Math.max(1, b.ends.length + b.kids.reduce((n, k) => n + leaves(k), 0))
function Stack({ b }: { b: Branch }) {
  const shared = b.users > 1, n = leaves(b), wide = n * 104 + (n - 1) * 6
  return <motion.div layout="position" {...pop} style={{ flex: `${n} 0 ${wide}px`, minWidth: wide, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', gap: 4 }}>
    <div style={{ display: 'flex', gap: 6, alignItems: 'flex-end' }}>
      <AnimatePresence initial={false}>
        {b.ends.map(i => <motion.div key={i.id} {...pop} style={{ flex: '1 1 104px', minWidth: 104, fontSize: 13.5, fontWeight: 700, lineHeight: 1.3, overflowWrap: 'anywhere', color: 'var(--image)' }}>{i.tags.length ? i.tags.join(', ') : 'image without a name'}</motion.div>)}
        {b.kids.map(k => <Stack key={k.layer.id} b={k} />)}
      </AnimatePresence>
    </div>
    <div style={{ background: 'var(--image)', color: 'var(--on)', borderRadius: 6, padding: '4px 8px', fontSize: 13, lineHeight: 1.3, outline: shared ? '3px solid var(--sun)' : undefined, margin: shared ? 3 : 0 }}>
      {b.layer.text}, {mb(b.layer.mb)}{shared && <b style={{ display: 'block' }}>Stored once, used by {b.users} images</b>}
    </div>
  </motion.div>
}

const stateOf = (c: Container) => c.state === 'running' ? 'Running' : c.state === 'restarting' ? `Crashed (code ${c.exitCode}), trying again` : c.exitCode === 0 ? 'Stopped, finished well (code 0)' : c.exitCode === 137 ? (c.oom ? 'Killed: out of memory (code 137)' : 'Killed (code 137)') : `Stopped with an error (code ${c.exitCode})`
function Card({ c }: { c: Container }) {
  const on = c.state === 'running', bad = !on && c.exitCode !== 0, own = [...c.files.keys()]
  return <motion.div layout="position" {...pop} data-n={'c:' + c.id} className={'k-' + (on ? 'box' : 'host')} style={{ background: 'var(--panel)', border: `3px ${on ? 'solid' : 'dashed'} var(--k)`, borderRadius: 12, overflow: 'hidden', position: 'relative', zIndex: 1, transition: 'border-color .3s' }}>
    <b style={{ display: 'block', background: 'var(--k)', color: 'var(--on)', font: '700 15px/1.2 var(--head)', padding: '5px 9px', overflowWrap: 'anywhere', transition: 'background .3s' }}>{c.name}</b>
    <div style={{ padding: '6px 9px', fontSize: 13.5, lineHeight: 1.4, overflowWrap: 'anywhere' }}>
      <div>from {c.image}</div>
      <div className={bad ? 'bad' : ''} style={{ fontWeight: 600 }}>{stateOf(c)}</div>
      {own.length > 0 && <div>Own files: <span className="mono" style={{ fontSize: 13 }}>{own.slice(0, 3).join(', ')}{own.length > 3 ? ` and ${own.length - 3} more` : ''}</span></div>}
    </div>
  </motion.div>
}

type Line = { id: string; d: string; kind: 'port' | 'store'; on: boolean }
const Label = ({ children }: { children: ReactNode }) => <div style={{ font: '700 15px var(--head)', minHeight: 20 }}>{children}</div>
const Empty = ({ children }: { children: ReactNode }) => <span className="small" style={{ fontSize: 14 }}>{children}</span>

function Machine({ d, narrow }: { d: MiniDocker; narrow: boolean }) {
  const root = useRef<HTMLDivElement>(null), [lines, setLines] = useState<Line[]>([])
  const open = d.containers.filter(c => c.state === 'running' && c.network !== 'none').flatMap(c => c.ports.map(p => ({ c, p })))
  const measure = useCallback(() => {
    const el = root.current
    if (!el) return
    // Offsets ignore transforms, so the lines point at where boxes will rest, not where they are mid-move.
    const box = (n: string) => {
      const e = el.querySelector<HTMLElement>(`[data-n="${n}"]`)
      if (!e) return null
      let x = 0, y = 0, o: HTMLElement | null = e
      while (o && o !== el) { x += o.offsetLeft; y += o.offsetTop; o = o.offsetParent as HTMLElement | null }
      return { left: x, right: x + e.offsetWidth, y: y + e.offsetHeight / 2 }
    }
    const next: Line[] = []
    const join = (id: string, a: string, b: string, kind: Line['kind'], on: boolean, shift = 0) => {
      const p = box(a), q = box(b)
      if (p && q) { const m = (p.right + q.left) / 2; next.push({ id, kind, on, d: `M${p.right} ${p.y + shift} C${m} ${p.y + shift} ${m} ${q.y} ${q.left} ${q.y}` }) }
    }
    for (const c of d.containers) {
      if (c.state === 'running' && c.network !== 'none') for (const p of c.ports) join(`p${c.id}${p.host}`, 'p:' + p.host, 'c:' + c.id, 'port', true)
      c.mounts.forEach((m, i) => join(`m${c.id}${m.target}`, 'c:' + c.id, `${m.type === 'volume' ? 'v' : 'h'}:${m.name}`, 'store', c.state === 'running', i * 12))
    }
    setLines(old => JSON.stringify(old) === JSON.stringify(next) ? old : next)
  }, [d])
  // Measured after every draw, and again when a leaving box is really gone. Equal results change nothing.
  useLayoutEffect(measure)
  useEffect(() => { const o = new ResizeObserver(measure); if (root.current) o.observe(root.current); return () => o.disconnect() }, [measure])

  const nets = d.networks.filter(n => !n.builtIn), loose = d.containers.filter(c => !nets.some(n => n.name === c.network))
  const col: CSSProperties = { display: 'grid', gap: 12, alignContent: 'start' }
  // Volumes follow the order of the containers that use them, so the lines rarely cross.
  const shown = [...loose, ...nets.flatMap(n => d.containers.filter(c => c.network === n.name))]
  const place = (name: string) => { const i = shown.findIndex(c => c.mounts.some(m => m.name === name)); return i < 0 ? 99 : i }
  open.sort((a, b) => shown.indexOf(a.c) - shown.indexOf(b.c))
  const folders = [...new Set(d.containers.flatMap(c => c.mounts.filter(m => m.type === 'bind').map(m => m.name)))]
  const store = (key: string, name: string, sub: string, paths: string[]) => {
    // Like ls: a folder shows once, however much is in it.
    const files = [...new Set(paths.map(p => p.replace(/\/.*/, '/')))]
    return <motion.div key={key} layout="position" {...pop} data-n={key} style={{ position: 'relative', zIndex: 1, background: 'var(--data)', color: 'var(--on)', borderRadius: '22px 22px 10px 10px', padding: narrow ? '9px 8px' : '9px 12px', fontSize: 13.5, lineHeight: 1.35, overflowWrap: 'anywhere' }}>
      <b style={{ display: 'block', font: '700 15px/1.2 var(--head)' }}>{name}</b>{sub && <div>{sub}</div>}
      <div className="mono" style={{ fontSize: 13 }}>{files.length ? files.slice(0, 4).join(', ') + (files.length > 4 ? ` and ${files.length - 4} more` : '') : 'empty'}</div>
    </motion.div>
  }
  return <div ref={root} style={{ position: 'relative' }}>
    <svg aria-hidden style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
      {lines.map(l => <motion.path key={l.id} fill="none" strokeWidth={4} strokeLinecap="round" stroke={l.kind === 'port' ? 'var(--ink)' : 'var(--data)'} initial={{ d: l.d, opacity: 0 }} animate={{ d: l.d, opacity: l.on ? 1 : .35 }} transition={{ duration: .3 }} />)}
    </svg>
    <div style={{ display: 'grid', gridTemplateColumns: narrow ? '54px minmax(0,1fr) 88px' : '78px minmax(0,1fr) minmax(0,.8fr)', columnGap: narrow ? 16 : 40, minHeight: 250, marginBottom: 22 }}>
      <div style={col}><Label>Ports</Label><AnimatePresence initial={false} onExitComplete={measure}>
        {open.map(({ c, p }) => <motion.div key={p.host} layout="position" {...pop} data-n={'p:' + p.host} title={`Leads to port ${p.container} in ${c.name}`} style={{ position: 'relative', zIndex: 1, background: 'var(--ink)', color: 'var(--bg)', borderRadius: 8, padding: '5px 8px', fontSize: 13, lineHeight: 1.3 }}><b className="mono" style={{ display: 'block' }}>{p.host}</b>to {p.container}</motion.div>)}
      </AnimatePresence>{!open.length && <Empty>None open</Empty>}</div>
      <div style={col}><Label>Containers</Label><AnimatePresence initial={false} onExitComplete={measure}>{loose.map(c => <Card key={c.id} c={c} />)}
        {nets.map(n => <motion.div key={'n:' + n.id} layout="position" {...pop} style={{ border: '2px dashed var(--host)', borderRadius: 14, padding: '6px 8px 8px' }}>
          <div style={{ fontSize: 13.5, marginBottom: 6, fontWeight: 600, overflowWrap: 'anywhere' }}>Network {n.name}</div>
          <div style={col}><AnimatePresence initial={false} onExitComplete={measure}>{d.containers.filter(c => c.network === n.name).map(c => <Card key={c.id} c={c} />)}</AnimatePresence>{!d.containers.some(c => c.network === n.name) && <Empty>Nobody on it yet</Empty>}</div>
        </motion.div>)}</AnimatePresence>
        {!d.containers.length && !nets.length && <Empty>None yet. Pick a recipe.</Empty>}</div>
      <div style={col}><Label>Volumes</Label><AnimatePresence initial={false} onExitComplete={measure}>
        {[...d.volumes].sort((x, y) => place(x.name) - place(y.name)).map(v => store('v:' + v.name, v.anon ? `Unnamed ${v.name.slice(0, 6)}…` : v.name, d.usersOf(v.name).length ? '' : 'no container uses it', [...v.files.keys()]))}
        {folders.map(f => store('h:' + f, f, 'folder on your computer', [...(d.hostDirs.get(f)?.keys() ?? [])]))}
      </AnimatePresence>{!d.volumes.length && !folders.length && <Empty>None</Empty>}</div>
    </div>
    <Label>Images{d.images.length ? `, ${mb(d.diskMb())} on disk` : ''}</Label>
    <div style={{ display: 'flex', gap: 14, alignItems: 'flex-end', minHeight: 96, marginTop: 8, overflowX: 'auto', paddingBottom: 6 }} tabIndex={0} role="group" aria-label="Images as stacks of layers"><AnimatePresence initial={false}>
      {grow(d.images).map(b => <Stack key={b.layer.id} b={b} />)}
    </AnimatePresence>{!d.images.length && <Empty>None. The first run downloads what it needs.</Empty>}</div>
  </div>
}

/* ---------- challenges ---------- */
const GOALS: { title: string; text: ReactNode; hint: ReactNode; ok: (d: MiniDocker) => boolean }[] = [
  { title: 'Say something', text: <>Make an <code>alpine</code> container print a sentence of your own, and keep the stopped container.</>, hint: <>Words after the image name replace its normal command: <code>docker run alpine echo hello from me</code>. Leave out <code>--rm</code>, or the container removes itself.</>,
    ok: d => d.containers.some(c => c.def.repo === 'alpine' && c.argv.join(' ').includes('echo') && c.exitCode === 0 && c.logs.length > 0) },
  { title: 'Two web servers', text: <>Have two <code>nginx</code> containers answering at the same time.</>, hint: <>Each needs its own name and its own port on the left side: <code>-p 8080:80</code> and <code>-p 8081:80</code>.</>,
    ok: d => d.containers.filter(c => c.def.repo === 'nginx' && c.state === 'running' && c.ports.some(p => { const v = d.visit(p.host); return v.ok && v.from === c.name })).length > 1 },
  { title: 'Crash detective', text: <>Start <code>postgres:18</code> with no settings at all. It stops at once. Find out why.</>, hint: <>Find it with <code>docker ps -a</code>, then read <code>docker logs</code> followed by its name.</>,
    ok: d => d.containers.some(c => c.def.repo === 'postgres' && c.exitCode === 1 && c.logsRead) },
  { title: 'Data that outlives its container', text: <>Write a file into a volume called <code>notes</code>. Remove the container that wrote it. Then have a new, running container that still sees the file.</>, hint: <>Use <code>-v notes:/data</code> on an nginx container, write with <code>docker exec NAME sh -c "echo hi &gt; /data/a.txt"</code>, remove it with <code>docker rm -f</code>, and start another with the same <code>-v</code>.</>,
    ok: d => [...d.volumes.find(v => v.name === 'notes')?.files.values() ?? []].some(f => f.by && !d.containers.some(c => c.id === f.by)) && d.usersOf('notes').some(c => c.state === 'running') },
  { title: 'Ana’s shop, with its database', text: <>Build <code>lamp-shop</code> and get its page to show the lamps. It looks for a Postgres server called <code>db</code>.</>, hint: <>Containers find each other by name only on a network you made. Create one, start Postgres on it with <code>--name db</code> and a password, then start lamp-shop on the same network with <code>-p 3000:3000</code>.</>,
    ok: d => d.containers.some(c => c.def.repo === 'lamp-shop' && c.ports.some(p => { const v = d.visit(p.host); return v.ok && v.from === c.name })) },
  { title: 'Empty the house, keep the safe', text: <>Get rid of every container and every image, but keep one named volume with a file in it.</>, hint: <><code>docker system prune -a -f</code> skips running containers and named volumes. Remove the running containers first.</>,
    ok: d => !d.containers.length && !d.images.length && d.volumes.some(v => !v.anon && v.files.size > 0) },
]

/* ---------- the page ---------- */
type Ln = { c: '' | 'in' | 'er'; t: string }
const HELLO: Ln[] = [{ c: '', t: 'Type a docker command, or pick a recipe. "docker help" lists what this practice engine knows.' }]
const START: ReactNode = 'Pick a recipe and watch the machine change, or type your own commands.'
// Lives outside the component, so reading another lesson does not wipe your machine.
const kept = { d: new MiniDocker(), lines: HELLO, hist: [] as string[], done: GOALS.map(() => false) }

export function Playground() {
  const [d, setD] = useState(kept.d), [lines, setLines] = useState(kept.lines), [done, setDone] = useState(kept.done)
  const [cmd, setCmd] = useState(''), [busy, setBusy] = useState(false), [say, setSay] = useState(START), [page, setPage] = useState<{ port: number; p: Page } | null>(null)
  const at = useRef(kept.hist.length), out = useRef<HTMLDivElement>(null)
  const [, draw] = useReducer((x: number) => x + 1, 0)
  const { later } = useLater(), narrow = useNarrow(), still = useReducedMotion()
  useTick(() => { d.settle(); draw() }, 1000)
  useEffect(() => { if (out.current) out.current.scrollTop = out.current.scrollHeight }, [lines])
  useEffect(() => { Object.assign(kept, { d, lines, done }) }, [d, lines, done])
  // A solved challenge stays solved, even when the machine changes later.
  useEffect(() => { const now = GOALS.map((g, i) => done[i] || g.ok(d)); if (now.some((x, i) => x !== done[i])) setDone(now) })

  const one = (line: string) => {
    if (line.trim() === 'clear') { setLines([]); return }
    const r = d.run(line)
    setPage(null)
    setLines(x => [...x, { c: 'in' as const, t: '$ ' + line }, ...(r.out ? [{ c: r.err ? 'er' as const : '' as const, t: r.out }] : [])].slice(-200))
  }
  const recipe = (r: typeof RECIPES[number]) => {
    const list = r.list(d); setBusy(true); setSay('Running the commands one by one…')
    const step = (i: number) => {
      if (i === list.length) { setBusy(false); setSay(r.after); return }
      one(list[i]); later(() => step(i + 1), 1100)
    }
    step(0)
  }
  const reset = () => { setD(new MiniDocker()); setLines(HELLO); setPage(null); setSay('A fresh, empty machine. Solved challenges stay ticked.') }
  const open = (port: number) => setPage({ port, p: d.visit(port) })
  const others = [...new Set(d.containers.filter(c => c.state === 'running' && c.network !== 'none').flatMap(c => c.ports.map(p => p.host)))].filter(p => p !== 8080).slice(0, 3)
  const solved = done.filter(Boolean).length
  return <>
    <p>Reading only gets you so far. Here you have a pretend computer with a pretend Docker on it. Type commands and watch the picture. Nothing can break, so press everything and make mistakes on purpose.</p>
    <p><b>This is a practice imitation, not real Docker.</b> It runs inside this page and copies the commands and messages you will meet most often. Lines that start with “Playground:” are ours. Docker would not print them.</p>
    <Stage title="Your practice machine" right={<Btn disabled={busy} onClick={reset}>Reset the machine</Btn>}>
      <div className="row">{RECIPES.map(r => <Btn key={r.name} disabled={busy} onClick={() => recipe(r)}>{r.name}</Btn>)}</div>
      <div className="say" aria-live="polite" style={{ minHeight: narrow ? 108 : 54, fontSize: 17 }}>{say}</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'flex-start' }}>
        <div style={{ display: 'grid', gap: 16, flex: '5 1 min(100%, 340px)' }}>
          <div className="term"><div className="out" ref={out} tabIndex={0} role="log" aria-label="Terminal output" style={{ height: narrow ? 240 : 372 }}>{lines.map((l, i) => <div key={i} className={l.c} style={/\S {3,}\S.*\n/.test(l.t) && !l.t.startsWith('Commands') ? { whiteSpace: 'pre', overflowX: 'auto' } : undefined}>{l.t}</div>)}</div>
            <form onSubmit={e => { e.preventDefault(); if (!cmd.trim() || busy) return; kept.hist.push(cmd); at.current = kept.hist.length; one(cmd); setCmd(''); setSay('Compare the picture before and after each command.') }}><span className="in" aria-hidden>$</span>
              <input id="dcmd" aria-label="Docker command" autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} placeholder="docker run hello-world" value={cmd} onChange={e => setCmd(e.target.value)}
                onKeyDown={e => { const m = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0; if (m && kept.hist.length) { e.preventDefault(); at.current = Math.max(0, Math.min(kept.hist.length, at.current + m)); setCmd(kept.hist[at.current] ?? '') } }} /></form></div>
          <div className="panel" style={{ minHeight: 168 }}>
            <div className="row"><Btn go onClick={() => open(8080)}>Open localhost:8080</Btn>{others.map(p => <Btn key={p} onClick={() => open(p)}>Open :{p}</Btn>)}</div>
            <div aria-live="polite" style={{ marginTop: 12, fontSize: 15.5, lineHeight: 1.45 }}>{page
              ? <motion.div key={page.port + page.p.title + page.p.body} initial={still ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}><div className="mono" style={{ color: 'var(--soft)' }}>http://localhost:{page.port}</div><b className={page.p.ok ? 'good' : 'bad'}>{page.p.title}</b><div>{page.p.body}</div></motion.div>
              : <span className="small">A pretend browser. It shows whether something answers on that port right now.</span>}</div>
          </div>
        </div>
        <div className="panel" tabIndex={0} role="region" aria-label="Picture of the machine" style={{ height: narrow ? 540 : 618, overflowY: 'auto', flex: '7 1 min(100%, 440px)', padding: narrow ? 12 : undefined }}><Machine d={d} narrow={narrow} /></div>
      </div>
    </Stage>
    <h2>Six challenges</h2>
    <p>Solve them in the terminal above, in any order. Each one ticks itself when the machine shows it is done. <b aria-live="polite">{solved} of {GOALS.length} solved.</b></p>
    <ol style={{ listStyle: 'none', padding: 0, maxWidth: 760 }}>{GOALS.map((g, i) => <li key={g.title} style={{ display: 'grid', gridTemplateColumns: '24px 1fr', gap: 12, padding: '14px 0', margin: 0, borderBottom: '1px solid var(--line)' }}>
      <span className={'tick' + (done[i] ? ' on' : '')} style={{ width: 22, height: 22, marginTop: 1 }} role="img" aria-label={done[i] ? 'Solved' : 'Not solved yet'} />
      <div><h3>{g.title}{done[i] && <span className="good" style={{ fontSize: 16 }}> Solved</span>}</h3><p style={{ margin: '4px 0 4px' }}>{g.text}</p>
        <details><summary style={{ cursor: 'pointer', padding: '6px 0', color: 'var(--soft)' }}>Show a hint</summary><p style={{ margin: '4px 0 0' }}>{g.hint}</p></details></div></li>)}</ol>
    <h2>Where the imitation differs</h2>
    <ul>
      <li><b>Sizes and layers are simplified.</b> Real images have more layers, and two images share a base only when they were built on exactly the same one.</li>
      <li><b>A refused <code>run</code> leaves nothing behind here.</b> With real Docker, a port clash can leave a container in the state “Created”. You see it with <code>docker ps -a</code>, and its name stays taken until you remove it.</li>
      <li><b>No shell stays open.</b> On your computer, <code>docker exec -it web sh</code> gives you a prompt inside the container. Here you run one command at a time.</li>
      <li><b>Prune cannot wait for your answer,</b> so here you must add <code>-f</code>. Real Docker asks first. Let it.</li>
    </ul>
    <h2>Now on your real computer</h2>
    <p>Start Docker Desktop and wait until it says the engine is running. Then open a terminal, such as PowerShell, and run these one at a time. They are small and safe.</p>
    <Code title="Terminal" src={`docker version                                  # do the client and the engine both answer?
docker run --rm hello-world                     # --rm removes the container when it ends
docker run -d --name my-web -p 8080:80 nginx    # then open http://localhost:8080
docker logs my-web                              # your visit is in the log
docker exec my-web ls /usr/share/nginx/html     # look inside
docker rm -f my-web                             # stop and remove it, nothing else`} />
    <p>If port 8080 is already taken, use <code>-p 8081:80</code> and open port 8081. You know that error now.</p>
    <p>The images stay on your disk, so the next start is fast. To remove old leftovers from all your Docker work:</p>
    <Code title="Clean up" src="docker system prune" />
    <Note title="Read the question before you type y">This command does not only clean up this lesson. It removes every stopped container on your computer, with any files kept only inside them, plus unused networks, untagged images and unused build cache. Adding <code>-a</code> also removes every image that no container uses. Adding <code>--volumes</code> also removes unused volumes that have no name, and data in them cannot be brought back.</Note>
    <p>Why is there no button here that connects to your real Docker? On purpose: a web page that can run docker commands could start a container with access to all your files, and so control your whole computer.</p>
  </>
}

export const quizzes: Record<string, Q[]> = {}
