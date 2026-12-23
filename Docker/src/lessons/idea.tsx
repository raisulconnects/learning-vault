import { useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { AnimatePresence, motion, MotionConfig } from 'motion/react'
import { Btn, Code, Note, Scenarios, Slider, Stage, Table, Tabs, Trade, useNarrow, useTick, type NodeDef, type Q } from '../ui.tsx'

// Room for the longest message, so the page does not jump. Phones wrap more, so they get more.
const MSG = 'clamp(84px, calc(190px - 8.3vw), 162px)'
const card: CSSProperties = { borderTop: '6px solid var(--k)' }
const Term = ({ cmd, out, bad, h = 120 }: { cmd: string; out: string; bad?: boolean; h?: number }) =>
  <div className="term" style={{ minHeight: h, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}><div className="in">$ {cmd}</div><div className={bad ? 'er' : ''}>{out}</div></div>

/* ---------- 1. why ---------- */
type Mac = { id: string; name: string; os: string; cpu: 'arm64' | 'amd64'; node: number; gm: boolean; db: boolean }
const MACS: Mac[] = [
  { id: 'ana', name: 'Ana’s laptop', os: 'Mac', cpu: 'arm64', node: 24, gm: true, db: true },
  { id: 'ben', name: 'Ben’s laptop', os: 'Windows', cpu: 'amd64', node: 20, gm: true, db: true },
  { id: 'srv', name: 'The server', os: 'Linux', cpu: 'amd64', node: 24, gm: false, db: false },
]
type Way = 'code' | 'box'
type Res = { state: 'ok' | 'bad' | 'slow'; out: string; why: string; row?: 'node' | 'gm' | 'db' | 'cpu' }
const LISTEN = 'lamp-shop is listening on port 3000'
function runOn(m: Mac, way: Way, both: boolean, env: boolean): Res {
  if (way === 'code') {
    if (m.node < 21) return { state: 'bad', row: 'node', out: 'TypeError: Object.groupBy is not a function', why: `${m.name} has Node ${m.node}. The code uses a feature that only exists since Node 21.` }
    if (!m.gm) return { state: 'bad', row: 'gm', out: 'Error: spawn gm ENOENT', why: `The shop calls gm, a system program that resizes lamp photos. Nobody installed it on ${m.name.replace('The', 'the')}. Ana did, a year ago, and forgot.` }
    if (!m.db) return { state: 'bad', row: 'db', out: 'Error: DATABASE_URL is not set', why: 'The app does not know where its database is. On Ana’s laptop that setting was already there.' }
    return { state: 'ok', out: LISTEN, why: `It works here, because ${m.name.replace('The', 'the')} happens to have everything the code needs.` }
  }
  const wrong = !both && m.cpu !== 'arm64'
  if (wrong && m.id === 'srv') return { state: 'bad', row: 'cpu', out: 'exec /usr/local/bin/docker-entrypoint.sh: exec format error', why: 'Ana’s Mac built an image for arm64 chips only. This server has an amd64 chip and cannot read those programs.' }
  if (!env) return { state: 'bad', row: 'db', out: 'Error: DATABASE_URL is not set', why: 'Settings are not baked into the image. You must hand them over each time you start a container.' }
  if (wrong) return { state: 'slow', row: 'cpu', out: `WARNING: The requested image's platform (linux/arm64) does not match the detected host platform\n${LISTEN}`, why: 'Docker Desktop imitates the other chip, so it runs, but more slowly.' }
  return { state: 'ok', out: LISTEN, why: way === 'box' && m.node < 21 ? `It works, although this laptop still has Node ${m.node}. The container brought its own Node 24 and never looks at the one outside.` : m.gm ? 'It works. Node and gm come from inside the container, not from this machine.' : 'It works, although gm is still not installed on this server. The container brought its own.' }
}
function MoveLab() {
  const [macs, setMacs] = useState(MACS)
  const [way, setWay] = useState<Way>('code')
  const [at, setAt] = useState('ana')
  const [seen, setSeen] = useState(['ana'])
  const [both, setBoth] = useState(true), [env, setEnv] = useState(true)
  const [fixes, setFixes] = useState(0)
  const [news, setNews] = useState('')
  const m = macs.find(x => x.id === at)!, r = runOn(m, way, both, env)
  const move = (id: string) => { setAt(id); setSeen([...new Set([...seen, id])]); setNews('') }
  const change = (w: Way) => { setWay(w); setAt('ana'); setSeen(['ana']); setNews('') }
  const fix = () => { setMacs(macs.map(x => x.id !== at ? x : { ...x, ...(r.row === 'node' ? { node: 24 } : r.row === 'gm' ? { gm: true } : { db: true }) })); setFixes(fixes + 1); setNews('') }
  const time = () => { setMacs(MACS); setNews(way === 'code' ? 'Three months later. Ben went back to Node 20 for another project, and the server was replaced by a new one. The repairs are gone. Visit both again.' : 'Three months later. Ben changed his Node again and the server was replaced by a new one. Visit both: the container does not notice.') }
  const cell = (label: string, value: string, key: Res['row'], x: Mac) => {
    const on = x.id === at && r.row === key && r.state !== 'ok', unused = way === 'box' && key !== 'cpu'
    return <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'nowrap', padding: '3px 8px', borderRadius: 6, fontSize: 14.5, background: on ? r.state === 'slow' ? 'var(--sun)' : 'var(--bad)' : undefined, color: on ? r.state === 'slow' ? '#0c1a2b' : 'var(--on)' : unused ? 'var(--soft)' : undefined }}><span>{label}</span><b>{value}</b></div>
  }
  return <Stage title="Move lamp-shop to another machine" hint="Press “Move it here” on each machine. Read the error, if there is one." right={<Btn onClick={time}>Three months pass</Btn>}>
    <Tabs label="What Ana ships" value={way} set={change} items={[['code', 'Ship only the code'], ['box', 'Ship a container image']]} />
    <div className="g3">{macs.map(x => {
      const here = x.id === at, res = runOn(x, way, both, env), known = seen.includes(x.id)
      return <div key={x.id} className="panel k-host" data-mac={x.id} style={{ ...card, display: 'flex', flexDirection: 'column', gap: 4 }}>
        <h3>{x.name}</h3>
        <span className="small" style={{ marginBottom: 4 }}>{x.os}{known ? res.state === 'bad' ? <b className="bad"> · broken here</b> : <b className="good"> · works here</b> : ' · not tried yet'}</span>
        {cell('Chip', x.cpu, 'cpu', x)}{cell('Node installed', String(x.node), 'node', x)}{cell('gm installed', x.gm ? 'yes' : 'no', 'gm', x)}{cell('DATABASE_URL', x.db ? 'set' : 'missing', 'db', x)}
        <div style={{ minHeight: 116, display: 'grid', alignItems: 'center', marginTop: 6 }}>
          {here ? <motion.div key={way} layoutId={'cargo-' + way} transition={{ type: 'spring', stiffness: 260, damping: 28 }} style={{ background: way === 'box' ? 'var(--box)' : 'var(--sun)', color: way === 'box' ? 'var(--on)' : '#0c1a2b', borderRadius: 10, padding: '10px 12px', zIndex: 2, lineHeight: 1.35, fontSize: 14.5 }}>
            <b style={{ font: '700 17px var(--head)' }}>{way === 'box' ? 'Container' : 'lamp-shop'}</b><br />{way === 'box' ? <>lamp-shop code, Node 24, gm,<br />small Linux files</> : 'Just the code'}</motion.div>
            : <Btn onClick={() => move(x.id)}>Move it here</Btn>}
        </div></div>
    })}</div>
    <div style={{ marginTop: 14 }}><Term bad={r.state === 'bad'} h={150} cmd={way === 'code' ? 'node server.js' : `docker run -p 3000:3000 ${env ? '-e DATABASE_URL=postgres://… ' : ''}lamp-shop`} out={r.out} /></div>
    <p data-msg style={{ minHeight: MSG, margin: '12px 0' }} aria-live="polite">{news || r.why}</p>
    <div className="row" style={{ minHeight: 48 }}>{way === 'code'
      ? <><Btn go disabled={r.state !== 'bad'} onClick={fix}>Repair this machine by hand</Btn><span className="small">Repairs by hand so far: {fixes}</span></>
      : <><Btn aria-pressed={both} onClick={() => setBoth(!both)}>Image built for: {both ? 'both chip types' : 'Ana’s chip only'}</Btn><Btn aria-pressed={env} onClick={() => setEnv(!env)}>Pass DATABASE_URL: {env ? 'yes' : 'no'}</Btn></>}</div>
  </Stage>
}

type Meal = { id: number; v: number; note: boolean }
function RecipeLab() {
  const narrow = useNarrow()
  const [recipe, setRecipe] = useState(1), [image, setImage] = useState(0)
  const [cs, setCs] = useState<Meal[]>([])
  const [msg, setMsg] = useState('You have a recipe, and nothing else yet. Build it.')
  const n = useRef(0)
  const col = (t: string, sub: string, k: string, body: ReactNode) => <div className={`panel k-${k}`} style={{ ...card, minHeight: !narrow || k === 'box' ? 292 : 150 }}><h3>{t}</h3><p className="small" style={{ marginBottom: 10 }}>{sub}</p>{body}</div>
  const tile = (text: string, bg: string) => <div style={{ background: bg, color: 'var(--on)', borderRadius: 10, padding: '14px 16px', font: '700 18px var(--head)' }}>{text}</div>
  return <Stage title="Recipe, frozen meal, meal on the table" hint="Change the recipe after you have something running. What changes, and what does not?">
    <div className="g3">
      {col('Dockerfile', 'The recipe. A text file.', 'host', <div className="mono" style={{ lineHeight: 1.7 }}>FROM node:24-slim<br />COPY . .<br /># shop design v{recipe}<br />CMD ["node", "server.js"]</div>)}
      {col('Image', 'The frozen meal. Read-only.', 'image', image ? <motion.div key={image} initial={{ scale: .8 }} animate={{ scale: 1 }}>{tile(`lamp-shop, design v${image}`, 'var(--image)')}</motion.div> : <p className="small">No image yet.</p>)}
      {col('Containers', 'Meals on the table. Running.', 'box', <div className="kv" style={{ gap: 6 }}>{!cs.length && <p className="small">Nothing is running.</p>}<AnimatePresence initial={false}>{cs.map(c =>
        <motion.div key={c.id} layout initial={{ opacity: 0, x: -40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }} style={{ background: 'var(--box)', color: 'var(--on)', borderRadius: 8, padding: '3px 4px 3px 10px', display: 'flex', alignItems: 'center', gap: 6, fontSize: 14.5 }}>
          <b style={{ flex: 1 }}>shop-{c.id}, v{c.v}{c.note && ' + a file'}</b>
          <button type="button" className="b" style={{ padding: '4px 8px', fontSize: 13.5, minHeight: 36 }} disabled={c.note} aria-label={`Write a file in shop-${c.id}`} onClick={() => { setCs(cs.map(x => x === c ? { ...x, note: true } : x)); setMsg(`You wrote a file inside shop-${c.id}. Only that container has it. The image and the other containers did not change.`) }}>Write</button>
          <button type="button" className="b" style={{ padding: '4px 8px', fontSize: 13.5, minHeight: 36 }} aria-label={`Remove shop-${c.id}`} onClick={() => { setCs(cs.filter(x => x !== c)); setMsg(`shop-${c.id} is removed.${c.note ? ' The file you wrote inside it is gone too.' : ''} The image is still there, so you can start a new one.`) }}>Remove</button></motion.div>)}</AnimatePresence></div>)}
    </div>
    <p data-msg style={{ minHeight: MSG, margin: '14px 0 8px' }} aria-live="polite">{msg}</p>
    <div className="row"><Btn go disabled={image === recipe} onClick={() => { setImage(recipe); setMsg(`Built an image with design v${recipe}.${cs.some(c => c.v !== recipe) ? ' Look at the running containers: they still show the old design. A container never switches to a new image by itself.' : ' Nothing is running yet. An image does nothing until you start it.'}`) }}>docker build</Btn>
      <Btn disabled={!image || cs.length >= 4} onClick={() => { const id = ++n.current; setCs([...cs, { id, v: image, note: false }]); setMsg(`Started shop-${id} from the image, with design v${image}.${image !== recipe ? ' That is the old design, because you changed the recipe but did not build again.' : ' You can start many containers from one image.'}`) }}>docker run</Btn>
      <Btn onClick={() => { setRecipe(recipe + 1); setMsg(`The recipe now says design v${recipe + 1}. ${image ? 'The image did not change. You need to build again.' : 'There is no image yet, so nothing else is affected.'}`) }}>Change the recipe</Btn></div>
  </Stage>
}

export const Why = () => <MotionConfig reducedMotion="user">
  <p>Your friend cooks a great soup at home. You write down the recipe, try it in your kitchen, and it tastes wrong. Your salt is different, your pan is too thin, and one ingredient was “something I always have in the cupboard”. The recipe was fine. The kitchen was the problem.</p>
  <p>Software has the same trouble. Ana has built a small web shop called lamp-shop. Her code is fine, but it quietly depends on many things around it: the version of Node, programs installed on the machine, and settings. Move it around and see.</p>
  <MoveLab />
  <h2>What just happened</h2>
  <p>When you ship only the code, each machine must already have the right things around it. Each failure looks different, each repair is done by hand, and nobody writes them all down.</p>
  <p>Docker lets you pack the app <b>together with</b> the things around it: Node, system programs, and the small set of Linux files they need. That package is called an <b>image</b>. When you start it, you get a <b>container</b>: your app, running, seeing only the files from its own package. A machine then needs just one thing: Docker (or another tool that runs containers).</p>
  <h2>Dockerfile, image, container</h2>
  <p>These three words cause most of the early confusion. Think of food you cook once and freeze. The <b>Dockerfile</b> is the recipe. The <b>image</b> is the frozen meal: finished, unchanging, easy to send to a friend. A <b>container</b> is that meal, warmed up and on the table.</p>
  <RecipeLab />
  <p>If you write code, there is an even closer comparison: an image is like a <b>class</b>, and a container is like an <b>object</b> made from it. One class, many objects, each with its own state. The food comparison breaks at one point: warming up a frozen meal uses it up. Starting a container does not use up the image.</p>
  <Table head={['', 'Dockerfile', 'Image', 'Container']} rows={[
    ['What it is', 'A text file with steps', 'A read-only package of files and settings', 'A running (or stopped) copy of an image'],
    ['Comes from', 'You write it', <code>docker build</code>, <code>docker run</code>],
    ['Can it change?', 'Yes, keep it in Git', 'No. You build a new one instead', 'Yes, but its changes go when you remove it'],
    ['Where it lives', 'Next to your code', 'On your disk or in a registry, a shared store for images', 'On one machine'],
  ]} />
  <Code title="Dockerfile for lamp-shop, a first version" src={`FROM node:24-slim
RUN apt-get update && apt-get install -y graphicsmagick   # this brings the gm program
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
CMD ["node", "server.js"]`} />
  <h2>Your first commands</h2>
  <Code title="Terminal" src={{ 'Just looking': `docker run --rm hello-world            # is Docker working?
docker run --rm -it node:24-slim node  # try Node 24 without installing it (.exit to leave)
docker images                          # images on this machine
docker ps                              # containers running now
docker ps -a                           # stopped ones too`, 'Your own app': `docker build -t lamp-shop .            # Dockerfile to image. The dot means "this folder"
docker run -d --name shop -p 3000:3000 lamp-shop   # image to container, in the background
docker logs shop                       # what did it print?
docker stop shop                       # stop it
docker rm shop                         # remove it. The image stays` }} />
  <p>In these commands, <code>-p 3000:3000</code> connects a port on your machine to one in the container, <code>--rm</code> removes the container when it ends, and <code>-it</code> lets you type into it. If your app needs settings, add <code>-e NAME=value</code>.</p>
  <h2>What a container does not carry</h2>
  <p>“Runs anywhere” is a good slogan and not quite true. Go back to the first picture, choose the container image, and switch off the two buttons at the bottom. Two of the gaps in this table will show up.</p>
  <Table head={['Not in the box', 'What that means for you']} rows={[
    ['The kernel', 'The kernel is the core of the operating system. A container uses the one from the machine it runs on. Linux containers need a Linux kernel, so on Windows and Mac, Docker Desktop runs a small Linux virtual machine for you.'],
    ['The chip type', <>Programs are built for one chip family: arm64 (newer Macs, some cloud servers) or amd64 (most PCs and servers). Build for the one you deploy to, or for both with <code>docker build --platform linux/amd64,linux/arm64</code>.</>],
    ['Your data', 'The database contents are not in the image. Files written inside a container go when it is removed, unless you store them in a volume.'],
    ['Settings and secrets', 'Database address, passwords and API keys come from outside, at start. That is on purpose: the same image can then run in testing and in production.'],
    ['Everything outside', 'If the database is down or the network blocks you, a container has the same problem as any program.'],
  ]} />
  <Note title="Same image, same files. Not the same result every time">Building the same Dockerfile twice can give two different images, because a tag such as node:24-slim moves to a newer version over time. To get the same thing everywhere, build once and ship that image. Don’t rebuild on each machine.</Note>
  <h2>What people use it for</h2>
  <Table head={['Job', 'Example']} rows={[
    ['Run a tool without installing it', 'Ana needs Postgres 18 for one project and 16 for another. Two containers, no fight.'],
    ['The same setup for the whole team', 'Ben joins on Monday, types one command, and has the shop and its database running.'],
    ['Ship to a server', 'The image that passed the tests is the exact one that goes live.'],
    ['Automatic tests', 'Each test run starts in a clean container, so old leftovers can’t change the result.'],
    ['Several apps on one server', 'Each has its own versions of everything.'],
    ['Code from an AI helper', 'Run it with fewer rights and without your files. There is a full lesson on this later.'],
  ]} />
  <Trade gain={['The app brings its own versions, so machines may differ', 'A new teammate or server is ready in minutes', 'Going back is easy: start the older image', 'You test the same files that you ship']} cost={['One more tool to learn, install and update', 'Images take disk space, often hundreds of MB each', 'You now own what is inside: old packages in an image stay old until you rebuild', 'Data, settings and chip type still need your attention']} />
</MotionConfig>

/* ---------- 2. containers and virtual machines ---------- */
// One square is 64 MB. 256 squares are 16 GB. All sizes are typical, not measured.
const CELLS = 256, HOST = 32, GUEST = 8, ENGINE = 2, VM_BOOT = 20, C_BOOT = .5
const gb = (cells: number) => (cells / 16).toFixed(1) + ' GB'
const C_GUEST = 'color-mix(in oklab, var(--host) 50%, var(--panel))'
function StackLab() {
  const [app, setApp] = useState(256)
  const a = app / 64, maxV = Math.floor((CELLS - HOST) / (GUEST + a)), maxC = Math.floor((CELLS - HOST - ENGINE) / a)
  const [vm, setVm] = useState(1), [ct, setCt] = useState(1)
  const [boot, setBoot] = useState(VM_BOOT)
  const [msg, setMsg] = useState('One copy of lamp-shop on each machine. Add more.')
  useTick(() => setBoot(Math.min(VM_BOOT, +(boot + .5).toFixed(1))), 100, boot < VM_BOOT)
  const reset = (x = app) => { setApp(x); setVm(1); setCt(1); setBoot(VM_BOOT); setMsg('One copy of lamp-shop on each machine. Add more.') }
  const add = (n: number) => {
    const v = Math.min(maxV, vm + n), c = Math.min(maxC, ct + n)
    if (ct === maxC) { setMsg('Docker still said yes, because containers don’t reserve memory. When the copies really used it, the machine ran out, and the kernel stopped one of them. Docker does not protect you from this unless you set limits.'); return }
    if (v > vm) setBoot(0)
    setVm(v); setCt(c)
    setMsg(v < vm + n ? `The VM machine is full with ${v} copies: the next VM can’t get its memory. ${c === maxC ? `The container machine is now full too, with ${c}. Try one more.` : `The container machine has ${c}, and room for ${maxC - c} more.`}` : `Now ${v} VMs and ${c} containers. The containers are ready almost at once. Each new VM starts a whole operating system first.`)
  }
  const side = (kind: 'vm' | 'ct') => {
    const isV = kind === 'vm', n = isV ? vm : ct, size = isV ? GUEST + a : a, base = isV ? HOST : HOST + ENGINE, used = base + n * size
    const ready = boot >= (isV ? VM_BOOT : C_BOOT)
    const bar = (t: string) => <div style={{ background: 'var(--host)', color: 'var(--on)', borderRadius: 6, padding: '5px 10px', fontSize: 14, fontWeight: 600, marginTop: 5, textAlign: 'center' }}>{t}</div>
    return <div className="panel" data-side={kind}>
      <h3 style={{ marginBottom: 10 }}>{isV ? 'Virtual machines' : 'Containers'}</h3>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, height: 128, alignItems: 'end' }}>{[1, 2, 3].map(i => i > n ? <span key={i} /> : <motion.div key={i} initial={{ y: -20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} style={{ borderRadius: 6, overflow: 'hidden', fontSize: 13.5, lineHeight: 1.25, textAlign: 'center', fontWeight: 600 }}>
        <div style={{ background: 'var(--box)', color: 'var(--on)', padding: '9px 4px' }}>{i === 3 && n > 3 ? `and ${n - 2} more` : 'lamp-shop'}<br />+ its files</div>
        {isV && <div style={{ background: C_GUEST, color: 'var(--ink)', padding: '9px 4px' }}>Own system and kernel</div>}</motion.div>)}</div>
      {bar(isV ? 'Hypervisor (makes the VMs)' : 'One Linux kernel, shared by all')}{bar('The hardware')}
      <p className="small" style={{ margin: '14px 0 6px' }}>Memory, 16 GB. Each square is 64 MB.</p>
      <div role="img" aria-label={`${gb(used)} of 16 GB used by ${n} copies`} style={{ display: 'grid', gridTemplateColumns: 'repeat(32, 1fr)', gap: 2 }}>{Array.from({ length: CELLS }, (_, i) => {
        const k = i - base, copy = Math.floor(k / size), inCopy = k % size
        const bg = k < 0 ? 'var(--host)' : copy >= n ? 'var(--stage)' : isV && inCopy < GUEST ? C_GUEST : 'var(--box)'
        return <i key={i} style={{ aspectRatio: '1', borderRadius: 2, background: bg, opacity: k >= 0 && copy < n && copy % 2 ? .68 : 1 }} />
      })}</div>
      <div className="row" style={{ gap: 20, marginTop: 14 }}>
        <div><span className="small">Copies</span><div className="big" data-n>{n}</div></div><div><span className="small">Memory in use</span><div className="big">{gb(used)}</div></div>
        <div style={{ flex: '1 1 130px' }}><span className="small">{ready ? `Ready after about ${isV ? VM_BOOT : C_BOOT} s` : `Starting, ${Math.floor(boot)} s`}</span><div className="meter" style={{ height: 14 }}><i style={{ width: Math.min(100, boot / (isV ? VM_BOOT : C_BOOT) * 100) + '%', transition: 'none' }} /></div></div></div>
    </div>
  }
  return <Stage title="Two equal machines, two ways to fill them" hint="Add copies until something is full. Starting is shown five times faster than real life." right={<div className="row"><Btn go onClick={() => add(1)}>Add one to each</Btn><Btn onClick={() => add(10)}>Add ten</Btn><Btn onClick={() => reset()}>Start over</Btn></div>}>
    <div className="g2">{side('vm')}{side('ct')}</div>
    <div className="row small" style={{ gap: '6px 18px', margin: '12px 0' }}>{([['var(--host)', 'The machine’s own system'], [C_GUEST, 'A system inside each VM'], ['var(--box)', 'lamp-shop itself'], ['var(--panel)', 'Free']] as const).map(([c, t]) => <span key={t}><i style={{ display: 'inline-block', width: 14, height: 14, borderRadius: 3, background: c, border: '1px solid var(--soft)', marginRight: 6, verticalAlign: -2 }} />{t}</span>)}</div>
    <p data-msg style={{ minHeight: MSG }} aria-live="polite">{msg}</p>
    <Slider label="Memory lamp-shop needs for itself" value={app} set={reset} min={128} max={2048} step={64} show={app + ' MB'} />
  </Stage>
}

type Setup = 'ct' | 'vm' | 'mix'
type Att = 'app' | 'kernel' | 'sock' | 'hyper'
const GROUPS: Record<Setup, string[][]> = { ct: [['shop', 'blog', 'pay']], vm: [['shop'], ['blog'], ['pay']], mix: [['shop', 'blog'], ['pay']] }
const NAME: Record<string, string> = { shop: 'lamp-shop', blog: 'Blog', pay: 'Payments', host: 'The machine' }
const ATT: Record<Att, string> = { app: 'A bug in lamp-shop', kernel: 'A hole in the kernel', sock: 'Careless settings', hyper: 'A hole in the hypervisor' }
function falls(s: Setup, t: Att): [string[], string] {
  const mates = GROUPS[s].find(g => g.includes('shop'))!
  if (t === 'app') return [['shop'], 'The attacker controls lamp-shop and can read what lamp-shop can read. The walls hold in all three setups. This is by far the most common kind of attack, and here containers do help.']
  if (t === 'hyper') return s === 'ct' ? [['shop'], 'There is no hypervisor on this machine, so there is nothing of that kind to attack.'] : [['shop', 'blog', 'pay', 'host'], 'The wall between the VMs is broken, so everything falls. Such holes exist, but they are rare: a hypervisor offers far fewer doors to knock on than a full kernel.']
  const how = t === 'kernel' ? 'The attacker breaks the kernel that lamp-shop runs on.' : 'lamp-shop was started with --privileged (full rights), or was given Docker’s control socket. No hole is needed: the attacker just asks for control.'
  if (s === 'ct') return [[...mates, 'host'], how + ' All containers share that kernel, so everything on the machine falls.']
  return [mates, how + (s === 'vm' ? ' But that kernel belongs to one VM only. The others have their own.' : ' That takes the whole first VM, with Blog in it. Payments has its own VM and is safe.')]
}
function AttackLab() {
  const [s, setS] = useState<Setup>('ct'), [t, setT] = useState<Att>('kernel')
  const [guess, setGuess] = useState<string[]>([]), [done, setDone] = useState(false)
  const [fallen, why] = falls(s, t)
  const clear = () => { setGuess([]); setDone(false) }
  const others = ['blog', 'pay', 'host'], right = others.every(o => fallen.includes(o) === guess.includes(o))
  const tile = (id: string) => {
    const hit = id === 'shop' || (done && fallen.includes(id)), g = guess.includes(id)
    return <button type="button" key={id} data-id={id} disabled={id === 'shop' || done} aria-pressed={id === 'shop' ? undefined : g} onClick={() => setGuess(g ? guess.filter(x => x !== id) : [...guess, id])}
      style={{ flex: '1 1 96px', border: `4px ${g && !done ? 'dashed' : 'solid'} ${g && !done ? 'var(--ink)' : 'transparent'}`, borderRadius: 10, padding: '12px 6px', background: hit ? 'var(--bad)' : id === 'host' ? 'var(--host)' : 'var(--box)', color: 'var(--on)', lineHeight: 1.3, transition: 'background .4s' }}>
      <b>{NAME[id]}</b><br /><span style={{ fontSize: 14 }}>{id === 'shop' ? 'Attacked' : done ? hit ? 'Falls too' : 'Safe' : g ? 'You say: falls' : 'You say: safe'}</span></button>
  }
  return <Stage title="Someone gets into lamp-shop. What else falls?" hint="Press the parts you think will fall too, then start the attack." right={<Btn go disabled={done} onClick={() => setDone(true)}>Start the attack</Btn>}>
    <Tabs label="Setup" value={s} set={x => { setS(x); clear() }} items={[['ct', 'Three containers'], ['vm', 'Three VMs'], ['mix', 'Containers in two VMs']]} />
    <Tabs label="Kind of attack" value={t} set={x => { setT(x); clear() }} items={(Object.keys(ATT) as Att[]).map(k => [k, ATT[k]] as const)} />
    <div className="panel" style={{ display: 'grid', gap: 10 }}>
      <div className="row" style={{ alignItems: 'stretch', minHeight: 140 }}>{GROUPS[s].map(g => <div key={g.join()} style={{ flex: `${g.length} 1 130px`, border: '3px solid var(--host)', borderRadius: 12, padding: 10, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 8 }}><div className="row" style={{ gap: 8 }}>{g.map(tile)}</div><span className="small">{s === 'ct' ? 'One kernel for all three, the machine’s own' : 'A VM with its own kernel'}</span></div>)}</div>
      <div style={{ textAlign: 'center', border: `2px ${s === 'ct' ? 'dashed var(--line)' : 'solid var(--host)'}`, borderRadius: 8, padding: 4, fontSize: 14.5, fontWeight: 600, color: s === 'ct' ? 'var(--soft)' : undefined }}>{s === 'ct' ? 'No hypervisor here' : 'Hypervisor'}</div>
      <div style={{ display: 'flex' }}>{tile('host')}</div>
    </div>
    <p data-msg style={{ minHeight: 'clamp(112px, calc(245px - 10.5vw), 206px)', margin: '14px 0 0' }} aria-live="polite">{done ? <><b>{right ? 'You called it. ' : 'Not what you expected. '}</b>{why}</> : 'lamp-shop is already lost. What about the rest?'}</p>
  </Stage>
}

type Os = 'win' | 'mac' | 'lin'
function WhereLab() {
  const [os, set] = useState<Os>('win')
  const nest = (k: string, t: string, sub: string, kids?: ReactNode) => <div className={'k-' + k} style={{ background: 'var(--panel)', border: '3px solid var(--k)', borderRadius: 12, padding: 12 }}><b style={{ font: '700 17px var(--head)' }}>{t}</b><p className="small" style={{ margin: '2px 0 10px' }}>{sub}</p>{kids}</div>
  const boxes = <div className="row">{['lamp-shop', 'Postgres'].map(x => <span key={x} style={{ background: 'var(--box)', color: 'var(--on)', borderRadius: 8, padding: '10px 14px', fontWeight: 600, flex: '1 1 110px', textAlign: 'center' }}>{x}</span>)}</div>
  return <Stage title="Where your containers really run">
    <Tabs label="Computer" value={os} set={set} items={[['win', 'Windows'], ['mac', 'Mac'], ['lin', 'Linux server']]} />
    <div style={{ minHeight: 252 }}>{os === 'lin' ? nest('host', 'Linux server', 'Its own kernel runs the containers directly. No VM needed.', boxes)
      : nest('host', os === 'win' ? 'Windows' : 'macOS', `Your files, your editor, and the docker command you type.`, nest('host', os === 'win' ? 'Small Linux VM (WSL 2)' : 'Small Linux VM', 'A real Linux kernel, and the Docker engine.', boxes))}</div>
    <p style={{ margin: '14px 0 0', minHeight: MSG }} aria-live="polite">{os === 'win' ? 'You are here. One VM for all containers, not one for each. It is started by Docker Desktop, and you rarely notice it.' : os === 'mac' ? 'The same idea with Apple’s own virtual machine tools in place of WSL 2.' : 'This is what most production servers look like. Often the server itself is a VM that a cloud company rents to you.'}</p>
  </Stage>
}

export const VsVm = () => <MotionConfig reducedMotion="user">
  <p>A <b>virtual machine</b> (VM) is a whole house. It has its own foundation, heating and front door. You can put very different houses next to each other, but each one needs land, and building one takes time.</p>
  <p>A <b>container</b> is a flat in a building. You have your own door and your own furniture, but you share the foundation and the water pipes with your neighbours. That is cheap and quick. It also means that a problem in the foundation is everybody’s problem.</p>
  <p>In a computer, the foundation is the <b>kernel</b>: the core of the operating system, which hands out memory, runs programs and talks to the disk and the network.</p>
  <StackLab />
  <p className="small">Typical sizes, not measurements: 2 GB for the machine’s own system, 512 MB for the system in each VM, 20 seconds to start a VM, half a second to start a container. Your numbers will differ. Your app’s own start time comes on top for both.</p>
  <h2>What the squares tell you</h2>
  <p>With a small app, most of a VM is the system around it. Containers skip that part, so many more fit. Now drag the slider to 2,048 MB and fill the machines again. The two are nearly equal. <b>Containers save the overhead, not the memory your app needs.</b></p>
  <p>Starting is quick for a simple reason. A VM starts like a computer: a kernel loads, then services, then your app. For a container, the kernel is already running. Docker only starts one more process.</p>
  <Table head={['', 'Virtual machine', 'Container']} rows={[
    ['What is copied', 'Kernel, system and app', 'App and its files'], ['Typical start', 'Seconds to a minute', 'Under a second, plus your app'],
    ['Typical size on disk', 'Gigabytes', 'Tens to hundreds of MB, with shared layers stored once'], ['Memory', 'Usually set aside for each VM', 'Uses what it uses. No limit unless you set one'],
    ['Which systems', 'Windows, Linux and others side by side', 'Same kernel type as the machine underneath'], ['The wall between two', 'Strong: made with help from the chip', 'Good, but all share one kernel'],
  ]} />
  <h2>How thick is the wall?</h2>
  <p>The memory picture makes containers look like the winner. Here is the other side. A container talks directly to the shared kernel, and the kernel is very large. If an attacker finds a hole in it, the walls between containers don’t help any more.</p>
  <AttackLab />
  <Note title="A container is not a strong safe">Containers are good at keeping your own apps out of each other’s way. For code you don’t trust, such as code from strangers, or programs written by an AI that nobody has read, add a stronger wall: a VM around the container, or a tool made for this.</Note>
  <p>Keep it in proportion. Docker already blocks many risky kernel calls and removes most of root’s special powers. Most real break-ins use a bug in the app, a stolen password or a careless setting, not a kernel hole. Update the machine’s kernel, don’t use <code>--privileged</code>, and never hand Docker’s socket to a container without a very good reason.</p>
  <h2>On your Windows computer</h2>
  <p>A Linux container needs a Linux kernel, and Windows does not have one. So Docker Desktop brings a small Linux VM. By default on Windows it uses <b>WSL 2</b>, the Windows Subsystem for Linux.</p>
  <WhereLab />
  <Code title="See it yourself" src={`docker run --rm alpine uname -r     # which kernel? With WSL 2 the name usually contains "microsoft"
docker info                         # look for "Kernel Version" and "Total Memory"
wsl --list --verbose                # Windows only: you will see "docker-desktop"`} />
  <p>You will notice the VM in two places. <b>Memory:</b> containers share the VM’s memory, and WSL may use up to half of your computer’s memory by default. <b>Files:</b> a container that reads your project from a Windows drive has to cross between two systems for each file, which is slow with thousands of small files. Keeping the project inside the Linux side (WSL) is faster.</p>
  <h2>Usually it is both</h2>
  <p>“Containers or VMs” is rarely the real question. A cloud server is normally a VM, and you run containers in it. The VM is the strong wall between you and other customers. The containers pack and separate your own apps. There are also very small VMs, made to start in well under a second, for people who want a wall around each container.</p>
  <Table head={['Situation', 'A sensible choice']} rows={[
    ['Your own apps on one server', 'Containers, in the VM you rent'], ['Code from strangers or customers', 'A VM or a tiny VM for each one'], ['You need Windows and Linux on one machine', 'VMs'],
    ['You must change the kernel or load a driver', 'A VM'], ['Development on your laptop', 'Containers. Docker Desktop handles the VM'],
  ]} />
  <Trade a="What containers give you" b="What you give up compared with a VM" gain={['Many more copies of a small app on one machine', 'Start in about a second, so tests and updates are quick', 'Small packages that are easy to send around']} cost={['A thinner wall: one kernel for everybody', 'No choice of kernel, and no Windows app on a Linux machine', 'One greedy container can starve the rest if you set no limits', 'On Windows and Mac, a hidden VM still costs memory']} />
</MotionConfig>

/* ---------- 3. what a container really is ---------- */
type Iso = 'pid' | 'net' | 'fs' | 'user' | 'mem'
const ISO: Record<Iso, { name: string; what: string; def: boolean; ask: string }> = {
  pid: { name: 'Own process list', what: 'PID namespace', def: true, ask: 'Try to stop the database' },
  net: { name: 'Own network', what: 'Network namespace', def: true, ask: 'Listen on port 3000' },
  fs: { name: 'Own files', what: 'Mount namespace and image layers', def: true, ask: 'Read Ana’s private key' },
  user: { name: 'Ordinary user, not root', what: 'USER or --user', def: false, ask: 'Change a system file' },
  mem: { name: 'Memory limit, 256 MB', what: 'cgroup', def: false, ask: 'Leak memory' },
}
const ISOS = Object.keys(ISO) as Iso[]
const OFF: Record<Iso, boolean> = { pid: false, net: false, fs: false, user: false, mem: false }
const RAM = 2400
function BlinkerLab() {
  const [on, setOn] = useState(OFF)
  const [look, setLook] = useState<Iso>('pid')
  const [mem, setMem] = useState(120), [leak, setLeak] = useState(false), [dead, setDead] = useState(false)
  const [pg, setPg] = useState(true)
  const [said, setSaid] = useState<{ cmd: string; out: string; bad: boolean; msg: string } | null>(null)
  const limit = on.mem ? 256 : RAM, who = on.user ? 'node' : 'root'
  useTick(() => {
    const next = Math.min(limit, mem + (on.mem ? 16 : 120))
    setMem(next)
    if (next < limit) return
    setLeak(false); setDead(true)
    setSaid({ cmd: 'leak()', out: 'Killed\nexit code 137', bad: true, msg: on.mem ? 'It reached its own limit of 256 MB. The kernel killed it (an OOM kill, “out of memory”). The exit code is 137. The rest of the machine did not feel a thing.' : 'With no limit it took all the free memory of the machine. Everything became slow, and in the end the kernel had to choose something to kill. This time it chose the leaking process. It could also have been the database.' })
  }, 150, leak && !dead)
  const start = (o = on) => { setOn(o); setMem(120); setLeak(false); setDead(false); setSaid(null); setPg(true) }
  const flip = (k: Iso) => { start({ ...on, [k]: !on[k] }); setLook(k) }
  const act = () => {
    if (look === 'pid') {
      if (on.pid) setSaid({ cmd: 'kill 812', out: 'kill: (812) - No such process', bad: true, msg: 'In its own list there is no 812. You can’t stop what you can’t name.' })
      else if (on.user) setSaid({ cmd: 'kill 812', out: 'kill: (812) - Operation not permitted', bad: true, msg: 'It can see the database, but an ordinary user may only stop its own processes. Two different kinds of protection: not seeing, and not being allowed.' })
      else { setPg(false); setSaid({ cmd: 'kill 812', out: '(no message, it worked)', bad: false, msg: 'The database of the whole machine is stopped. A process running as root with no blinkers can do this.' }) }
    } else if (look === 'net') setSaid(on.net ? { cmd: 'listen 3000', out: 'Listening on 172.17.0.2:3000', bad: false, msg: 'It has its own set of ports, so there is no clash with Ben’s blog. But nobody outside can reach it yet. That is why docker run has -p, to connect a port of the machine to this one.' } : { cmd: 'listen 3000', out: 'Error: listen EADDRINUSE: address already in use :::3000', bad: true, msg: 'Ben’s blog already uses port 3000. On one network, each port can be used only once.' })
    else if (look === 'fs') setSaid(on.fs ? { cmd: 'cat /home/ana/.ssh/id_ed25519', out: 'cat: /home/ana/.ssh/id_ed25519: No such file or directory', bad: true, msg: 'The path does not exist in this world. It sees only the files from the image, plus folders you share on purpose.' } : on.user ? { cmd: 'cat /home/ana/.ssh/id_ed25519', out: 'cat: /home/ana/.ssh/id_ed25519: Permission denied', bad: true, msg: 'The file is there, and an ordinary user may not open it. Files that everyone may read are still open to it.' } : { cmd: 'cat /home/ana/.ssh/id_ed25519', out: '-----BEGIN OPENSSH PRIVATE KEY-----\n…', bad: false, msg: 'It read Ana’s private key. Root can read every file on the machine.' })
    else if (look === 'user') setSaid(on.user ? { cmd: 'echo hacked >> /etc/passwd', out: '/etc/passwd: Permission denied', bad: true, msg: 'An ordinary user can’t change system files, inside or outside.' } : { cmd: 'echo hacked >> /etc/passwd', out: '(no message, it worked)', bad: false, msg: on.fs ? 'Root may change it, but it is the container’s own copy. The machine’s file is untouched, and the change goes when the container is removed.' : 'Root changed a system file of the real machine.' })
    else { setLeak(true); setSaid({ cmd: 'leak()', out: 'Taking more and more memory…', bad: false, msg: on.mem ? 'Watch the bar. It may use 256 MB and no more.' : 'Watch the bar. Nothing holds it back.' }) }
  }
  const pad = (rows: (string | number)[][]) => rows.map(r => String(r[0]).padEnd(6) + String(r[1]).padEnd(10) + r[2]).join('\n')
  const hostPs: (string | number)[][] = [['PID', 'USER', 'COMMAND'], [1, 'root', 'systemd'], ...(pg ? [[812, 'postgres', 'postgres']] : []), [903, 'ben', 'node blog.js'], ...(dead ? [] : [[4242, on.user ? '1000' : 'root', 'node server.js']])]
  const views: Record<Iso, [string, string, string, string]> = {
    pid: ['ps -e', on.pid ? pad([hostPs[0], [1, who, 'node server.js']]) : pad(hostPs).replaceAll('1000  ', 'node  '), 'ps -e', pad(hostPs)],
    net: ['show my network', on.net ? 'address  172.17.0.2\nports in use  none' : 'address  192.168.1.20\nports in use  22, 3000, 5432', 'show my network', 'address  192.168.1.20\nports in use  22, 3000, 5432' + (on.net ? '\nand one cable to 172.17.0.2' : '')],
    fs: ['ls /', on.fs ? 'app  bin  etc  usr  …\n(from the image)' : 'bin  etc  home  usr  var  …\n(the real machine)', on.fs ? 'ls /proc/4242/root' : 'ls /', on.fs ? 'app  bin  etc  usr  …\n(an ordinary folder that Docker keeps)' : 'bin  etc  home  usr  var  …'],
    user: ['id', on.user ? 'uid=1000(node)' : 'uid=0(root)', 'who runs process 4242?', on.user ? 'uid 1000, an ordinary user' : 'uid 0. Yes, the real root' + (on.fs ? ',\nwith blinkers' : '')],
    mem: ['how much may I use?', on.mem ? '256 MB\nAsk for more and you are killed' : 'As much as I can get', 'memory of process 4242', dead ? '0 MB' : `${mem} MB of ${on.mem ? '256 MB allowed' : RAM.toLocaleString() + ' MB free'}`],
  }
  const v = views[look], count = ISOS.filter(k => on[k]).length
  return <Stage title="Put blinkers on a normal process" hint="The process is lamp-shop, number 4242 on this machine. Switch things on one at a time, and try the action each time." right={<div className="row"><Btn onClick={() => start(OFF)}>All off</Btn><Btn go onClick={() => start(Object.fromEntries(ISOS.map(k => [k, ISO[k].def])) as Record<Iso, boolean>)}>What Docker does by default</Btn></div>}>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: 16, alignItems: 'start' }}>
      <div style={{ display: 'grid', gap: 8 }}>{ISOS.map(k => <div key={k} className="panel" style={{ padding: 8, display: 'flex', gap: 8, alignItems: 'center', outline: look === k ? '3px solid var(--box)' : undefined }}>
        <button type="button" role="switch" aria-checked={on[k]} aria-label={ISO[k].name} data-iso={k} onClick={() => flip(k)} style={{ flex: 'none', width: 62, height: 44, border: 0, background: 'none', padding: '6px 4px' }}><span style={{ display: 'block', height: 30, borderRadius: 15, padding: 4, background: on[k] ? 'var(--box)' : 'var(--soft)' }}><i style={{ display: 'block', width: 22, height: 22, borderRadius: 11, background: 'var(--panel)', marginLeft: on[k] ? 24 : 0, transition: 'margin .2s' }} /></span></button>
        <button type="button" aria-pressed={look === k} aria-label={`Look at: ${ISO[k].name}`} onClick={() => { setLook(k); setLeak(false); if (!dead) setSaid(null) }} style={{ flex: 1, border: 0, background: 'none', textAlign: 'left', padding: 0, minHeight: 44, lineHeight: 1.3 }}><b>{ISO[k].name}</b><br /><span className="small">{ISO[k].what}</span></button></div>)}</div>
      <div style={{ display: 'grid', gap: 10, gridColumn: 'span 1' }}>
        <div><b>Inside: what lamp-shop sees</b><Term h={158} cmd={v[0]} out={dead ? '(the process is gone)' : v[1]} bad={dead} /></div>
        <div><b>From the machine: what you see</b><Term h={158} cmd={v[2]} out={dead && look !== 'pid' && look !== 'mem' ? '(process 4242 is gone)' : v[3]} /></div>
      </div>
    </div>
    <div className="panel" style={{ marginTop: 14 }}>
      <div className="row small" style={{ justifyContent: 'space-between' }}><span>Memory used by lamp-shop</span><b>{dead ? 'killed' : `${mem} MB`}</b></div>
      <div className="meter" style={{ height: 14 }}><i style={{ width: (dead ? 0 : mem / limit * 100) + '%', background: mem / limit > .8 ? 'var(--bad)' : 'var(--box)' }} /></div>
      <div style={{ marginTop: 12 }}><Term h={116} cmd={said?.cmd ?? '…'} out={said?.out ?? 'Press the blue button to try something from inside.'} bad={said?.bad} /></div>
      <p data-msg style={{ minHeight: MSG, margin: '12px 0' }} aria-live="polite">{said?.msg ?? (count === 0 ? 'No blinkers. This is any program you start on a server.' : count === 5 ? 'All five are on. This is a container with sensible settings. It is still process 4242 on the machine.' : `${count} of 5 are on. The machine still sees a normal process, number 4242.`)}</p>
      <div className="row"><Btn go disabled={dead || leak} onClick={act} data-act>{ISO[look].ask}</Btn><Btn disabled={!dead} onClick={() => start()}>Start it again</Btn></div>
    </div>
  </Stage>
}

const RUN: NodeDef[] = [
  { id: 'c', x: 11, y: 50, name: 'docker', kind: 'user', idle: 'The command you type', phone: [22, 8] }, { id: 'd', x: 37, y: 50, name: 'dockerd', kind: 'host', idle: 'The Docker engine', phone: [22, 36] },
  { id: 'r', x: 37, y: 12, name: 'Registry', kind: 'data', idle: 'Docker Hub', phone: [79, 36] }, { id: 't', x: 63, y: 50, name: 'containerd', kind: 'host', idle: 'Looks after containers', phone: [22, 64] },
  { id: 'n', x: 89, y: 20, name: 'runc', kind: 'host', idle: 'Not started', phone: [22, 91] }, { id: 'p', x: 89, y: 82, name: 'Container', kind: 'box', idle: 'Does not exist', phone: [79, 91] },
]
const RW: [string, string][] = [['c', 'd'], ['d', 'r'], ['d', 't'], ['t', 'n'], ['n', 'p'], ['t', 'p']]

export const Inside = () => <MotionConfig reducedMotion="user">
  <p>A horse in city traffic wears blinkers. Nothing about the horse has changed. It only sees less, so it stays calm and keeps to its lane.</p>
  <p>A container is like that. There is no box in the computer, and no small computer inside your computer. There is a normal <b>process</b> (a running program), and the Linux kernel limits what that process can see and how much it may use. Start with no blinkers and put them on yourself.</p>
  <BlinkerLab />
  <p className="small">The commands and numbers are simplified, and the ps command itself is left out of its own list. On Windows, “the machine” here is the small Linux VM of Docker Desktop, not Windows itself.</p>
  <h2>The three parts</h2>
  <ul>
    <li><b>Namespaces decide what a process can see.</b> The kernel keeps separate lists of processes, networks, mounted files, host names and more. A process in its own namespace gets its own list.</li>
    <li><b>Cgroups decide how much it may use.</b> The name is short for control groups. They count memory, processor time and the number of processes, and can put a limit on each.</li>
    <li><b>A layered file system gives it its files.</b> The image is a stack of read-only layers. Each container gets one thin layer on top for its own changes. This is why ten containers from one image don’t need ten copies.</li>
  </ul>
  <p>The horse comparison is too kind in one way: blinkers only change what you see. Docker also takes away rights. It blocks a list of risky kernel calls (with a filter called seccomp) and drops most of root’s special powers (called capabilities).</p>
  <h2>PID 1 is your app</h2>
  <p>Every process has a number, its PID. In a container, your app is number 1, and that has consequences:</p>
  <ul>
    <li><b>When PID 1 ends, the container stops.</b> A container lives exactly as long as its main process. If yours “stops at once”, that program finished or crashed.</li>
    <li><b>PID 1 gets the stop signal.</b> <code>docker stop</code> politely asks PID 1 to stop, waits 10 seconds by default, then kills it. The kernel treats PID 1 in a special way: if your app has no code to handle the polite signal, the signal is ignored and you wait the full 10 seconds.</li>
    <li><b>PID 1 must clean up after its child processes.</b> Most web apps have none. If yours starts many, add <code>--init</code>, which puts a tiny helper program in place 1.</li>
  </ul>
  <h2>What happens when you type docker run</h2>
  <p>Docker is not one program but a small chain of them. When something fails, it helps to know which one is talking to you.</p>
  <Scenarios label="docker run" items={{
    first: { name: 'First time', title: 'docker run lamp-shop, image not here yet', nodes: RUN, wires: RW, height: 380, phoneWidth: 38, steps: [
      { say: 'You type docker run. This command does very little itself. It sends a request to the Docker engine, a program that is always running in the background.', moves: [{ from: 'c', to: 'd', label: 'run', at: .5 }], show: { c: 'run ana/lamp-shop', d: 'New request' } },
      { say: 'The engine, dockerd, looks for the image on this machine. It is not there.', show: { d: 'Image? Not here' }, hot: ['d'] },
      { say: 'So it asks the registry, a shared store for images. First comes a small list that says which layers the image has.', moves: [{ from: 'd', to: 'r', label: 'have it?' }], show: { r: 'Has 6 layers' } },
      { say: 'Then the missing layers come down. Each has a fingerprint, so a damaged download is noticed. Layers you already have are skipped.', moves: [{ from: 'r', to: 'd', label: 'layers' }], show: { d: 'Unpacking' } },
      { say: 'The engine prepares the container: a thin layer for changes, a network address, and your settings. Then it passes the work to containerd, which looks after running containers.', moves: [{ from: 'd', to: 't', label: 'start' }], show: { d: 'Prepared', t: 'New container' }, hot: ['t'] },
      { say: 'containerd calls runc, a small tool with one job: ask the kernel for the namespaces and cgroups.', moves: [{ from: 't', to: 'n', label: 'create' }], show: { n: 'Asking the kernel' }, hot: ['n'] },
      { say: 'runc puts the new process behind its blinkers and starts your program there as PID 1.', moves: [{ from: 'n', to: 'p', label: 'PID 1' }], show: { p: 'PID 1: node server.js' }, hot: ['p'] },
      { say: 'runc has finished and is gone. Your app now runs directly on the kernel. Nothing sits in between, so there is almost no slowdown for normal computing work.', off: ['n'], show: { n: 'Finished', t: 'Watching' }, hot: ['p'] },
      { say: 'What your app prints travels back to your terminal. With -d you get only the container’s ID, and the output waits in docker logs.', moves: [{ from: 'p', to: 't', label: 'output' }, { from: 't', to: 'd' }, { from: 'd', to: 'c' }], off: ['n'], show: { c: 'Listening on 3000', d: 'Passing it on' } }] },
    again: { name: 'Second time', title: 'docker run lamp-shop, image already here', nodes: RUN, wires: RW, height: 380, phoneWidth: 38, steps: [
      { say: 'The same command, one minute later.', moves: [{ from: 'c', to: 'd', label: 'run' }], show: { c: 'run ana/lamp-shop', d: 'New request', r: 'Not needed' }, off: ['r'] },
      { say: 'The image is on this machine, so nothing is downloaded. Note what the engine does not do: it does not check whether the registry has something newer. For that, use docker pull or --pull always.', show: { d: 'Image? Here' }, hot: ['d'], off: ['r'] },
      { say: 'The same chain as before, and it usually takes less than a second.', moves: [{ from: 'd', to: 't', label: 'start' }, { from: 't', to: 'n', label: 'create' }, { from: 'n', to: 'p', label: 'PID 1' }], show: { t: 'New container', n: 'Asking the kernel', p: 'PID 1: node server.js' }, off: ['r'] },
      { say: 'This is a second, new container with its own number and its own empty change layer. docker run always makes a new one. To start an old one again, use docker start.', show: { n: 'Finished', p: 'Running, brand new' }, hot: ['p'], off: ['r', 'n'] }] },
    oom: { name: 'It gets killed', title: 'The app passes its memory limit', nodes: RUN, wires: RW, height: 380, phoneWidth: 38, steps: [
      { say: 'lamp-shop runs with a limit of 256 MB. It has a leak: it keeps things in memory that it no longer needs.', show: { c: 'Waiting', d: 'Quiet', r: '', t: 'Watching', n: 'Finished', p: '180 of 256 MB' }, off: ['n', 'r'] },
      { say: 'It asks for more than its limit. The kernel first tries to free something, can’t, and kills the process. The app gets no warning and no chance to write a last log line.', show: { p: 'Killed at 256 MB' }, hot: ['p'], off: ['n', 'r'] },
      { say: 'containerd notices that PID 1 is gone. With PID 1 gone, the container has stopped.', moves: [{ from: 'p', to: 't', label: 'exited, 137', tone: 'bad' }], show: { t: 'PID 1 ended' }, off: ['n', 'r', 'p'] },
      { say: 'The engine writes down the result: exit code 137, and OOMKilled is true. If you set a restart rule, it now starts the container again. The leak is still there, so this will repeat.', moves: [{ from: 't', to: 'd', label: 'OOMKilled', tone: 'bad' }], show: { d: 'Exit code 137' }, off: ['n', 'r', 'p'] },
      { say: '137 is 128 + 9, and 9 is the number of the kill signal. So 137 says “killed by force”, not always “out of memory”: docker kill gives 137 too. Look at OOMKilled to be sure.', moves: [{ from: 'c', to: 'd', label: 'inspect' }], show: { c: 'docker inspect' }, hot: ['d'], off: ['n', 'r', 'p'] }] },
  }} />
  <Table head={['Part', 'Its job', 'You notice it when']} rows={[
    ['docker (the CLI)', 'Sends your command to the engine', '“Cannot connect to the Docker daemon”: the engine is not running'],
    ['dockerd (the engine)', 'Images, networks, volumes, the overall plan', '“port is already allocated”, “name is already in use”'],
    ['containerd', 'Starts and watches containers', 'Rarely. Kubernetes often uses it directly, without Docker'],
    ['runc', 'Sets up the blinkers, starts your process, leaves', '“exec: "nod": executable file not found” and exit code 127'],
    ['The kernel', 'Does the real work', 'Exit code 137 with OOMKilled'],
  ]} />
  <h2>Look for yourself</h2>
  <Code title="Terminal" src={{ 'Same process, two views': `docker run -d --name shop --memory 256m --user node node:24-slim node -e "setInterval(() => {}, 1000)"

docker top shop                                  # from outside: a normal process with a high number
docker exec shop node -p "fs.readlinkSync('/proc/1/exe')"   # from inside: PID 1 is node
docker exec shop id                              # which user?
docker exec shop cat /sys/fs/cgroup/memory.max   # the limit in bytes: 268435456
docker stats --no-stream shop                    # memory used and allowed

docker rm -f shop                                # clean up`, 'Get killed on purpose': `docker run --name hungry --memory 100m --memory-swap 100m node:24-slim node -e "const a = []; for (;;) a.push(Buffer.alloc(1e7, 1))"

docker inspect -f '{{.State.ExitCode}} {{.State.OOMKilled}}' hungry   # expect: 137 true

docker rm hungry                                 # clean up` }} />
  <p>Why both memory options in the second example? With only <code>--memory 100m</code>, Docker also allows the same amount of <b>swap</b>, disk space used as slow extra memory, if the machine has it. Setting both to the same number means no swap.</p>
  <h2>Root in the container</h2>
  <p>Look at the switches again. After “What Docker does by default”, two are still off. There is no memory limit, and the process runs as <b>root</b> unless the image or you say otherwise.</p>
  <Note title="Root inside is root outside">Unless you turn on extra protection, user 0 in the container is the same user 0 as on the machine. The blinkers and the removed powers hold it back. But if it escapes, or if you share a folder of the machine with it, it acts there as root. Put USER node in your Dockerfile. It is one line.</Note>
  <p>Two stronger options exist. <b>User namespaces</b> make root inside count as an ordinary user outside. <b>Rootless mode</b> runs the whole Docker engine without root. Both are off by default because some features then need extra work. On a Mac or Windows laptop, the Linux VM is one more wall between a container and your own system.</p>
  <Trade gain={['Almost no extra cost: it is a normal process on a normal kernel', 'You can use normal tools to look at it from outside', 'Each wall can be opened on purpose, for example to share one folder']} cost={['One kernel for all, so a kernel hole affects everyone', 'The defaults are friendly, not strict: root, and no memory limit', 'Small images often lack tools such as ps, so looking around inside is harder', 'It is a Linux feature. Other systems need a VM for it']} />
</MotionConfig>

export const quizzes: Record<string, Q[]> = {
  why: [
    { q: 'You change a line of code while a lamp-shop container is running. You run docker build. What does the running container show?', options: ['The new code, because the image was replaced', 'The old code, until you start a new container', 'The new code, but only after docker logs', 'Nothing, because a build stops its containers'], answer: 1, why: 'A container is made from an image at one moment. Building makes a new image, and the old container keeps running the old one. Remove it and run again.' },
    { q: 'An image works on Ana’s Mac. On the Linux server it fails with “exec format error”. What is the most likely reason?', options: ['The server has an older version of Node', 'The DATABASE_URL setting was not passed', 'The image was built for another chip type', 'The server has no copy of the source code'], answer: 2, why: 'Newer Macs use arm64 chips and most servers use amd64. The image carries Node and your code, but programs inside are made for one chip type. Build with --platform for the server.' }],
  'vs-vms': [
    { q: 'An app needs 4 GB of memory for its own data. You move it from VMs to containers. How much memory do you save for each copy?', options: ['Most of it, because containers are much lighter', 'Only the part used by the VM’s own system', 'About half, because containers share memory', 'Nothing, because Docker needs a system too'], answer: 1, why: 'Containers remove the extra operating system, typically some hundreds of MB. The 4 GB that the app itself needs stays the same.' },
    { q: 'You want to run programs uploaded by strangers. What is the safest of these plans?', options: ['One container each, all on your main server', 'One container each, with a different network', 'One container each, started from a tiny image', 'One small VM each, with the program inside it'], answer: 3, why: 'All containers on a machine share its kernel, whatever the network or image size. A VM has its own kernel, so a kernel hole does not open the whole machine.' }],
  inside: [
    { q: 'A container stopped with exit code 137. What do you know for sure?', options: ['Its main process was killed by force', 'It used more memory than was allowed', 'The image or its start command is broken', 'The Docker engine crashed and restarted'], answer: 0, why: '137 is 128 + 9, the kill signal. Running out of memory is a common cause, but docker kill does the same. Check OOMKilled with docker inspect.' },
    { q: 'You start docker run lamp-shop with no other options. Which two protections are missing?', options: ['Its own files and its own network', 'Its own process list and its own files', 'A memory limit and a user without root rights', 'Its own network and its own process list'], answer: 2, why: 'By default Docker gives a container its own processes, network and files. A memory limit you must add yourself, and it runs as root unless the image sets another user.' }],
}
