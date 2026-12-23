import { Fragment, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Btn, Code, Note, Scenario, Scenarios, Stage, Table, Tabs, Trade, useLater, useTick, type NodeDef, type Q } from '../ui.tsx'

/* ---------- shared bits ---------- */
const mb = (n: number) => n === 0 ? '0 MB' : n < 1 ? `${Math.max(1, Math.round(n * 1000))} kB` : `${Math.round(n).toLocaleString()} MB`
const secs = (n: number) => n === 0 ? '0 s' : n < 1 ? `${n.toFixed(1)} s` : `${Math.round(n)} s`
const filled = (k = 'var(--k)'): CSSProperties => ({ background: k, color: 'var(--on)', borderRadius: 8, padding: '7px 11px' })
/** One read-only layer, drawn as a purple sheet. */
const Sheet = ({ code, size, children, hot }: { code: string; size: string; children?: ReactNode; hot?: boolean }) =>
  <div style={{ ...filled('var(--image)'), outline: hot ? '4px solid var(--sun)' : 'none' }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'baseline' }}><span className="mono" style={{ overflowWrap: 'anywhere' }}>{code}</span><b style={{ fontSize: 14, whiteSpace: 'nowrap' }}>{size}</b></div>{children}</div>
const Tag = ({ children }: { children: ReactNode }) => <code style={{ whiteSpace: 'nowrap' }}>{children}</code>
const Msg = ({ children, h = 84 }: { children: ReactNode; h?: number }) => <div className="say" style={{ minHeight: h, marginBottom: 10 }} aria-live="polite">{children}</div>

/* ========== 1. Layers ========== */
const FILES = [{ f: 'os-release', home: 2, size: .001 }, { f: 'express.js', home: 1, size: .002 }, { f: 'photos.zip', home: 0, size: 40 }] as const
type F = typeof FILES[number]['f']
type W = Partial<Record<F, 'changed' | 'gone'>>
const SHEETS = [['COPY . .', 42], ['RUN npm ci', 60], ['FROM node:24-slim', 230]] as const
const used = (w: W) => FILES.reduce((n, x) => n + (w[x.f] === 'changed' ? x.size : 0), 0)

function LayerLab() {
  const [w, setW] = useState<[W, W]>([{}, {}])
  const [c, setC] = useState<0 | 1>(0)
  const [f, setF] = useState<F>('photos.zip')
  const [trace, setTrace] = useState(-1) // how many sheets down the search has come
  const [msg, setMsg] = useState<ReactNode>('Pick a file and read it. Then change it or delete it, and look at which sheet you wrote on.')
  const still = useReducedMotion()
  const { later, clear } = useLater()
  const file = FILES.find(x => x.f === f)!, mine = w[c][f], who = `Container ${c + 1}`
  const write = (x: W) => setW(c === 0 ? [x, w[1]] : [w[0], x])
  const quiet = () => { clear(); setTrace(-1) }
  const read = () => {
    quiet()
    const end = mine ? 0 : file.home + 1
    const done = mine === 'gone' ? <><b>No such file.</b> The search starts at the top, and the top sheet has a “gone” mark. It stops there. The file still exists further down, but {who} can’t see it.</>
      : mine ? <><b>Found on {who}’s own sheet.</b> The top copy answers, so nobody looks at the old one below.</>
        : <><b>Found on the sheet “{SHEETS[file.home][0]}”.</b> {end === 1 ? 'Nothing above it had this file.' : `The ${end} sheets above it were empty here, so you look straight through them.`} Reading writes nothing.</>
    if (still) { setTrace(end); setMsg(done); return }
    setMsg('Looking down from the top…')
    for (let k = 0; k <= end; k++) later(() => { setTrace(k); if (k === end) setMsg(done) }, k * 380)
  }
  const change = () => {
    quiet(); write({ ...w[c], [f]: 'changed' })
    setMsg(mine === 'changed' ? <>Changed in place. {who} already had its own copy, so there was nothing to copy this time.</>
      : mine === 'gone' ? <>The file was gone, so {who} wrote a new one on its own sheet ({mb(file.size)}).</>
        : <><b>Copy first, then change.</b> The sheet below is read-only, so the whole file ({mb(file.size)}) was copied up to {who}’s own sheet and changed there. Even a one-letter change copies all of it.</>)
  }
  const del = () => {
    quiet()
    if (mine === 'gone') { setMsg('rm: No such file or directory. It is already marked as gone.'); return }
    write({ ...w[c], [f]: 'gone' })
    setMsg(<><b>Nothing was erased from the image.</b> {who} put a small “gone” mark on its own sheet. The original is still underneath, and the image is still 332 MB.</>)
  }
  const fresh = () => {
    quiet(); write({})
    setMsg(<>Old {who} removed, new one started. It got a new, empty sheet. <b>Every change it had made is lost</b>, and the image is exactly as it was.</>)
  }
  const cell = (text: string, on: boolean, look: 'full' | 'none' | 'gone' | 'under', key: string, hot = false) => <div key={key} style={{
    borderRadius: 7, padding: '5px 4px', minHeight: 44, display: 'grid', placeItems: 'center', textAlign: 'center', fontSize: 13, lineHeight: 1.2, fontWeight: 600, overflowWrap: 'anywhere',
    background: look === 'gone' ? 'var(--ink)' : look === 'none' ? 'transparent' : 'var(--panel)', color: look === 'gone' ? 'var(--bg)' : look === 'none' ? 'inherit' : 'var(--ink)',
    border: look === 'none' ? '2px dashed color-mix(in oklab, currentColor 45%, transparent)' : '2px solid transparent', opacity: look === 'under' ? .5 : 1, outline: hot ? '4px solid var(--sun)' : on ? '2px solid var(--sun)' : 'none',
  }}>{text}</div>
  const three: CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8, marginTop: 8 }
  return <Stage title="Look down through the sheets" hint="Two containers, one image. The purple sheets exist once and both containers use them.">
    <div className="row" style={{ marginBottom: 12, gap: '6px 22px' }}>
      <Tabs label="Which container you are in" value={String(c) as '0' | '1'} set={v => { quiet(); setC(v === '0' ? 0 : 1); setMsg(`You are now inside container ${v === '0' ? 1 : 2}. Read the same file here and compare.`) }} items={[['0', 'Container 1'], ['1', 'Container 2']]} />
      <Tabs label="File" value={f} set={v => { quiet(); setF(v) }} items={FILES.map(x => [x.f, x.f] as const)} />
    </div>
    <div className="g2" style={{ gap: 10 }}>{([0, 1] as const).map(i => <div key={i} style={{ ...filled('var(--box)'), opacity: i === c ? 1 : .6, transition: 'opacity .2s' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 14 }}><b>Container {i + 1}’s own sheet</b><b>{mb(used(w[i]))}</b></div>
      <div style={three}>{FILES.map(x => cell(w[i][x.f] === 'gone' ? 'gone' : w[i][x.f] ? `${x.f}, new` : 'empty', i === c && x.f === f, w[i][x.f] === 'gone' ? 'gone' : w[i][x.f] ? 'full' : 'none', x.f, i === c && x.f === f && trace === 0))}</div></div>)}</div>
    <div style={{ display: 'grid', gap: 8, marginTop: 10 }}>{SHEETS.map(([code, size], s) => <Sheet key={code} code={code} size={mb(size)}>
      <div style={three}>{FILES.map(x => cell(x.home === s ? x.f : 'empty', x.f === f, x.home !== s ? 'none' : w[c][x.f] ? 'under' : 'full', x.f, x.f === f && trace === s + 1))}</div></Sheet>)}</div>
    <Msg h={112}>{msg}</Msg>
    <div className="row"><Btn go onClick={read}>Read {f}</Btn><Btn onClick={change}>Change it</Btn><Btn onClick={del}>Delete it</Btn><Btn onClick={fresh}>Replace this container</Btn></div>
  </Stage>
}

type Del = 'later' | 'same' | 'never'
const DEL: Record<Del, { name: string; sheets: [string, number, string][]; found: string | null; say: ReactNode }> = {
  later: { name: 'Delete in a later step', found: 'COPY .npmrc .', sheets: [['FROM node:24-slim', 230, 'Debian and Node'], ['COPY .npmrc .', .001, 'your npm token'], ['RUN apt-get install … g++', 300, 'build tools'], ['RUN npm ci', 60, 'libraries'], ['RUN rm .npmrc && apt-get purge …', .002, 'only “gone” marks']],
    say: <>The last step deleted the tools and the token. The image did not get smaller: those files sit in earlier sheets, and a new sheet can only cover them.</> },
  same: { name: 'Delete in the same step', found: 'COPY .npmrc .', sheets: [['FROM node:24-slim', 230, 'Debian and Node'], ['COPY .npmrc .', .001, 'your npm token'], ['RUN install … && npm ci && purge … && rm .npmrc', 60, 'libraries, plus a “gone” mark']],
    say: <>A sheet stores the result at the end of a step. Tools installed and removed inside one RUN never reach a sheet, so 300 MB is gone for real. But the token came in with its own COPY, and that sheet still has it.</> },
  never: { name: 'Never put it in', found: null, sheets: [['FROM node:24-slim', 230, 'Debian and Node'], ['RUN --mount=type=secret … npm ci', 60, 'libraries']],
    say: <>The token is lent to one step and never written to a sheet. The tools stay in a separate build stage. You will see both tricks in “Small and safe images”.</> },
}
function ShrinkLab() {
  const [d, setD] = useState<Del>('later')
  const [look, setLook] = useState<'' | 'in' | 'out'>('')
  const x = DEL[d], total = x.sheets.reduce((n, s) => n + s[1], 0)
  return <Stage title="Try to throw something away" hint="The build needs a private npm token and 300 MB of build tools. Neither belongs in the finished image. Sizes are typical." right={<div><span className="small">Image size</span><div className="big">{mb(total)}</div></div>}>
    <Tabs label="How you clean up" value={d} set={v => { setD(v); setLook('') }} items={(Object.keys(DEL) as Del[]).map(k => [k, DEL[k].name] as const)} />
    <div style={{ display: 'flex', flexDirection: 'column-reverse', gap: 6, minHeight: 300 }}>{x.sheets.map(([code, size, what]) =>
      <Sheet key={code} code={code} size={mb(size)} hot={look === 'out' && code === x.found}><div style={{ fontSize: 14 }}>{what}</div></Sheet>)}</div>
    <Msg h={112}>{look === 'in' ? <><b>Inside a running container:</b> <code>cat .npmrc</code> says “No such file or directory”. Looks clean. But this only tells you what the top sheet shows.</>
      : look === 'out' ? x.found ? <span className="bad"><b>Token found.</b> <code>docker save</code> writes every sheet to a file. Unpack the sheet “{x.found}” and the token is there to read. Anyone who can pull the image can do this.</span> : <span className="good"><b>Nothing to find.</b> No sheet ever held the token.</span>
        : x.say}</Msg>
    <div className="row"><Btn onClick={() => setLook('in')}>Look inside a container</Btn><Btn go onClick={() => setLook('out')}>Unpack every layer</Btn></div>
  </Stage>
}

const IMGS = [
  { id: 'web', name: 'lamp-shop web', l: [['slim', 'node:24-slim', 230], ['ci', 'npm ci', 60], ['web', 'web code', 5]] },
  { id: 'worker', name: 'lamp-shop worker', l: [['slim', 'node:24-slim', 230], ['ci', 'npm ci', 60], ['wk', 'worker code', 3]] },
  { id: 'blog', name: 'Ana’s blog', l: [['slim', 'node:24-slim', 230], ['bci', 'npm ci, other list', 90], ['bl', 'blog code', 8]] },
  { id: 'old', name: 'old Node 22 tool', l: [['s22', 'node:22-slim', 220], ['oci', 'npm ci, other list', 40], ['ol', 'tool code', 2]] },
] as const
function ShareLab() {
  const [on, setOn] = useState<string[]>(['web'])
  const seen = new Set<string>()
  const rows = IMGS.filter(i => on.includes(i.id)).map(i => ({ ...i, l: i.l.map(([id, n, s]) => { const dup = seen.has(id); seen.add(id); return { id, n, s, dup } }) }))
  const all = rows.flatMap(r => r.l), sum = all.reduce((n, l) => n + l.s, 0), disk = all.reduce((n, l) => n + (l.dup ? 0 : l.s), 0)
  return <Stage title="Four images, one disk" hint="Pull images and watch which layers are really new. Sizes are typical, for unpacked files.">
    <div className="row" style={{ marginBottom: 14 }}>{IMGS.map(i => <Btn key={i.id} aria-pressed={on.includes(i.id)} go={on.includes(i.id)} onClick={() => setOn(on.includes(i.id) ? on.filter(x => x !== i.id) : [...on, i.id])}>{on.includes(i.id) ? 'Remove' : 'Pull'} {i.name}</Btn>)}</div>
    <div style={{ display: 'grid', gap: 12, alignContent: 'start' }}>{IMGS.map(i => rows.find(r => r.id === i.id) ?? i).map(r => !('dup' in r.l[0]) ? <div key={r.id} style={{ color: 'var(--soft)' }}><b style={{ fontSize: 15 }}>{r.name}</b><div style={{ marginTop: 4, height: 64, borderRadius: 7, border: '2px dashed var(--line)', display: 'grid', placeItems: 'center', fontSize: 14 }}>Not on this machine</div></div> : <div key={r.id}><b style={{ fontSize: 15 }}>{r.name}</b>
      <div style={{ display: 'flex', gap: 4, marginTop: 4 }}>{(r as typeof rows[number]).l.map(l => <div key={l.id} style={{ flex: `${Math.max(l.s, 70)} 1 0`, borderRadius: 7, padding: '6px 8px', fontSize: 13, lineHeight: 1.25, height: 64, overflow: 'hidden', border: `2px ${l.dup ? 'dashed' : 'solid'} var(--image)`, background: l.dup ? 'transparent' : 'var(--image)', color: l.dup ? 'var(--ink)' : 'var(--on)' }}><b>{l.n}</b><br />{l.dup ? 'already here' : mb(l.s)}</div>)}</div></div>)}</div>
    <div className="g3" style={{ marginTop: 14 }}><div className="panel"><span className="small">If you add up the image sizes</span><div className="big">{mb(sum)}</div></div><div className="panel"><span className="small">Really on disk</span><div className="big">{mb(disk)}</div></div><div className="panel"><span className="small">Not stored twice</span><div className="big good">{mb(sum - disk)}</div></div></div>
  </Stage>
}

export const Layers = () => <>
  <p>Imagine drawing on see-through sheets. The first has a street. You lay a second on top and draw a house. A third adds a tree. Look down from above, and you see one picture.</p>
  <p>A Docker <b>image</b> is such a stack. Each sheet is a <b>layer</b>: a set of files that some build step added or changed. When a layer is finished it is <b>read-only</b>. Nobody can draw on it again.</p>
  <p>When you start a <b>container</b>, Docker lays one more empty sheet on top, just for that container. This one you can write on. It is called the <b>writable layer</b>.</p>
  <LayerLab />
  <p>Try this: change <code>photos.zip</code> in container 1, then switch to container 2 and read it. Container 2 still sees the original. Then replace container 1 and read again.</p>
  <h2>What really happens</h2>
  <p>On disk, a layer is just a folder of files. A part of the Linux kernel called <b>OverlayFS</b> shows many folders as if they were one. Three rules explain everything you saw:</p>
  <ul><li><b>Reading</b> goes from top to bottom. The first sheet that has the file wins.</li>
    <li><b>Changing</b> a file from a lower layer first copies the whole file up to the writable layer. This is <b>copy-on-write</b>. The first change to a very big file is therefore slow, and every container that does it keeps its own copy.</li>
    <li><b>Deleting</b> leaves a small mark called a <b>whiteout</b>. It hides the file. It does not remove it.</li></ul>
  <p>This is also why a container starts so fast. Nothing is copied at the start, so ten containers from one image need ten almost empty sheets, not ten copies of the image.</p>
  <p><b>Where the comparison breaks down:</b> real sheets get darker as you add more. Layers don’t get noticeably slower to read in normal use. You choose them for size and for build speed, not for reading speed.</p>
  <h2>Deleting does not make an image smaller</h2>
  <p>The same rules apply while an image is being built, because each step works on top of finished sheets. Ana’s build needs a password-like token and some heavy tools. She wants both out of the final image. First guess: does deleting them at the end work?</p>
  <ShrinkLab />
  <Note title="A leaked secret stays leaked">If a password ever went into a layer of an image you shared, deleting it in a new step does not help. Rebuild the image without it, and change the password. Assume someone has copied it.</Note>
  <h2>Shared layers save disk and download</h2>
  <p>Every layer has an ID made from its contents, called a <b>digest</b> (a long <code>sha256:…</code> number). Same contents, same digest. So when an image needs a layer that is already on the machine, Docker does not download or store it again.</p>
  <ShareLab />
  <p>The tool on Node 22 shares nothing with the others, because its base is different. That is a good reason for a team to agree on one or two base images. It also explains why updating lamp-shop often sends only a few MB: only the top layer changed.</p>
  <Code title="See the layers yourself" src={`docker history node:24-slim        # every step, and how much it added
docker ps --size                   # size of each container's own sheet
docker diff my-container           # files added (A), changed (C), deleted (D)
docker system df                   # disk used by images, containers and volumes`} />
  <h2>Where should a file live?</h2>
  <Table head={['Place', 'Can you write to it?', 'How long it lives', 'Use it for']} rows={[
    ['Image layer', 'No', 'As long as the image', 'Your code, libraries, the runtime'],
    ['Writable layer', 'Yes', 'Until the container is removed', 'Temporary files you can lose'],
    ['Volume', 'Yes', 'Until you delete the volume', 'Databases and uploads. See “Keeping your data”'],
  ]} />
  <p>Stopping a container does not empty its sheet. Removing the container does. Most updates replace the container, so treat the writable layer as scrap paper.</p>
  <Trade gain={['Containers start almost instantly and share the same files', 'Updates send only the layers that changed', 'An image never changes under you: same digest, same files', 'Finished layers can be reused by the next build']}
    cost={['Deleted files still take space and can still be read', 'The first change to a big file copies all of it', 'Anything written inside a container is lost with it', 'Old layers pile up on your disk until you clean up']} />
</>

/* ========== 2. Dockerfile ========== */
type Line = { code: string; layer?: [string, number]; meta?: [string, string]; what: ReactNode; why: ReactNode }
const LINES: Line[] = [
  { code: 'FROM node:24-slim', layer: ['Debian Linux and Node 24', 230], meta: ['Start command', 'node (from the base)'], what: <>Start from a finished image. <code>node</code> is the name, <code>24-slim</code> is the <b>tag</b>: Node 24 on a small Debian Linux.</>, why: 'You never start from nothing. The layers and settings of the base become the bottom of your image. It holds no kernel: containers borrow the one of the machine.' },
  { code: 'WORKDIR /app', layer: ['an empty folder, /app', 0], meta: ['Working folder', '/app'], what: <>Create <code>/app</code> if needed and work there from now on, both in later steps and when the container starts.</>, why: <>A plain <code>RUN cd /app</code> would be forgotten at the end of that step, because each RUN starts a new shell.</> },
  { code: 'ENV NODE_ENV=production', meta: ['NODE_ENV', 'production'], what: 'Set an environment variable, a named setting that programs can read. It counts for the next steps and for the running container.', why: <>Good for harmless defaults. You can override it with <code>docker run -e</code>. Never put a password here: anyone with the image can read it.</> },
  { code: 'COPY package.json package-lock.json ./', layer: ['2 small files', .2], what: 'Copy the list of libraries from your project into the image, before the rest of the code.', why: 'This looks like an extra step, but it is what makes later builds fast. The next lesson, “Fast builds”, shows why.' },
  { code: 'RUN npm ci --omit=dev', layer: ['node_modules', 60], what: <>Run a command now, while building, and save the files it leaves behind. <code>npm ci</code> installs exactly what the lock file says. <code>--omit=dev</code> skips test and build tools.</>, why: 'RUN happens once, on the machine that builds. It does not run again when the container starts.' },
  { code: 'COPY . .', layer: ['your code', 2], what: <>Copy the rest. The first dot is your project folder, the second is the current folder in the image, <code>/app</code>.</>, why: <>Everything in the folder is copied, unless a <code>.dockerignore</code> file says no. Try it further down.</> },
  { code: 'USER node', meta: ['User', 'node (not root)'], what: <>From here on, run as the user <code>node</code>. The official Node images already contain this user.</>, why: 'Without it, your app runs as root, the all-powerful user. If someone breaks in through a bug, they should land in an account that can do little. The files copied above belong to root, so the app can read its own code but not change it.' },
  { code: 'EXPOSE 3000', meta: ['Port, as a note', '3000'], what: <>A label that says “this app listens on port 3000”. <b>It does not open the port.</b></>, why: <>To reach the app from your machine you still need <code>docker run -p 3000:3000</code>. EXPOSE is documentation for people and tools.</> },
  { code: 'CMD ["node", "server.js"]', meta: ['Start command', 'node server.js'], what: 'The command to run when a container starts. Nothing runs now.', why: 'There is one main command. When it ends, the container stops. If you write CMD twice, only the last one counts.' },
]
function Walk() {
  const [i, setI] = useState(0)
  const l = LINES[i], upto = LINES.slice(0, i + 1), sheets = upto.filter(x => x.layer), meta: Record<string, string> = Object.assign({}, ...upto.filter(x => x.meta).map(x => ({ [x.meta![0]]: x.meta![1] })))
  return <Stage title="Build it line by line" hint="Press a line. The picture shows the image after that line. Sizes are typical, unpacked.">
    <div className="g2">
      <div role="group" aria-label="Dockerfile" style={{ background: 'var(--panel)', borderRadius: 12, padding: 8, display: 'grid', gap: 2, alignContent: 'start' }}>{LINES.map((x, j) => <button type="button" key={x.code} aria-pressed={i === j} onClick={() => setI(j)}
        style={{ display: 'flex', gap: 10, textAlign: 'left', border: 0, borderRadius: 8, minHeight: 44, padding: '8px 10px', alignItems: 'center', background: i === j ? 'var(--sun)' : 'transparent', color: i === j ? '#0c1a2b' : j < i ? 'var(--ink)' : 'var(--soft)', font: '600 14px/1.4 var(--code)', overflowWrap: 'anywhere' }}>{x.code}</button>)}</div>
      <div style={{ display: 'grid', gap: 12, alignContent: 'start' }}>
        <div style={{ minHeight: 262, display: 'flex', flexDirection: 'column-reverse', gap: 5 }}>{sheets.map(x => <motion.div key={x.code} initial={{ opacity: 0, y: -24 }} animate={{ opacity: 1, y: 0 }}><Sheet code={x.layer![0]} size={x.layer![1] ? mb(x.layer![1]) : 'almost 0'} hot={x === l} /></motion.div>)}</div>
        <div className="panel" style={{ minHeight: 190 }}><b>Settings on the label</b><dl style={{ margin: '6px 0 0', display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '3px 14px', fontSize: 14.5 }}>{Object.entries(meta).map(([k, v]) => <Fragment key={k}><dt style={{ color: 'var(--soft)' }}>{k}</dt><dd className="mono" style={{ margin: 0, justifySelf: 'start', borderRadius: 4, padding: '0 5px', ...(l.meta?.[0] === k ? { background: 'var(--sun)', color: '#0c1a2b' } : {}) }}>{v}</dd></Fragment>)}</dl></div>
      </div>
    </div>
    <Msg h={190}><p style={{ marginBottom: 8 }}><b className="mono" style={{ fontSize: 15 }}>{l.code}</b><br /><span className="small">{l.layer && l.meta ? 'Adds a layer and a setting' : l.layer ? 'Adds a layer' : 'Changes only the settings, no files'}</span></p><p style={{ marginBottom: 8 }}>{l.what}</p><p style={{ marginBottom: 8 }}>{l.why}</p></Msg>
    <div className="row"><Btn disabled={!i} onClick={() => setI(i - 1)}>Previous line</Btn><Btn go disabled={i === LINES.length - 1} onClick={() => setI(i + 1)}>Next line</Btn></div>
  </Stage>
}

type Img = 'cmd' | 'both' | 'shcmd' | 'shell'
type Arg = 'none' | 'port' | 'bash' | 'ep'
const IMG: Record<Img, { name: string; src: string; ep: string[]; cmd: string[] }> = {
  cmd: { name: 'CMD only', src: 'CMD ["node", "server.js"]', ep: [], cmd: ['node', 'server.js'] },
  both: { name: 'ENTRYPOINT and CMD', src: 'ENTRYPOINT ["node", "server.js"]\nCMD ["--port", "3000"]', ep: ['node', 'server.js'], cmd: ['--port', '3000'] },
  shcmd: { name: 'CMD, shell form', src: 'CMD node server.js', ep: [], cmd: ['/bin/sh', '-c', 'node server.js'] },
  shell: { name: 'ENTRYPOINT, shell form', src: 'ENTRYPOINT node server.js\nCMD ["--port", "3000"]', ep: ['/bin/sh', '-c', 'node server.js'], cmd: ['--port', '3000'] },
}
const ARG: Record<Arg, { cmd: string; args: string[] }> = {
  none: { cmd: 'docker run shop', args: [] }, port: { cmd: 'docker run shop --port 8080', args: ['--port', '8080'] },
  bash: { cmd: 'docker run -it shop bash', args: ['bash'] }, ep: { cmd: 'docker run -it --entrypoint bash shop', args: [] },
}
type Out = 'app' | 'shell' | 'fail'
const OUT: Record<Out, string> = { app: 'The app starts', shell: 'A bash shell opens', fail: 'It fails to start' }
function resolve(img: Img, a: Arg): { ep: string[]; rest: string[]; from: string; out: Out; say: ReactNode } {
  const m = IMG[img], x = ARG[a]
  if (a === 'ep') return { ep: ['bash'], rest: [], from: '', out: 'shell', say: <><code>--entrypoint</code> replaces ENTRYPOINT, and it also throws away the image’s CMD. This is how you look around inside an image that insists on starting its app.</> }
  const rest = x.args.length ? x.args : m.cmd, from = x.args.length ? 'from docker run' : 'from CMD'
  if (!m.ep.length) {
    if (a === 'none') return { ep: [], rest, from, out: 'app', say: img === 'cmd' ? <>You gave no command, so the default from CMD is used.</> : <>The app starts, but a shell starts it. Watch what that does to stopping, further down.</> }
    if (a === 'bash') return { ep: [], rest, from, out: 'shell', say: <>Your word <code>bash</code> replaced the whole CMD. CMD is only a default.</> }
    return { ep: [], rest, from, out: 'fail', say: <>Error: <code>exec: "--port": executable file not found in $PATH</code>. Your words replaced CMD, so Docker tried to start a program called “--port”.</> }
  }
  if (img === 'shell') return { ep: m.ep, rest, from, out: 'app', say: <>The app starts on its usual port. The extra words {x.args.length ? 'you typed' : 'from CMD'} are <b>silently ignored</b>, because a shell-form ENTRYPOINT hands them to the shell, not to node.</> }
  return { ep: m.ep, rest, from, out: 'app', say: a === 'none' ? <>ENTRYPOINT is the program, CMD fills in the default options.</> : a === 'port' ? <>Your words replaced CMD only. ENTRYPOINT stayed, so the app starts on port 8080. The image behaves like a command-line tool.</> : <>No shell. ENTRYPOINT stays fixed, so <code>bash</code> is just a strange option for the app. To get a shell you need <code>--entrypoint</code>.</> }
}
function RunLab() {
  const [img, setImg] = useState<Img>('cmd'), [a, setA] = useState<Arg>('none'), [guess, setGuess] = useState<Out | null>(null)
  const r = resolve(img, a)
  return <Stage title="What will start?" hint="Choose a Dockerfile and a command. Guess first, then see what Docker puts together.">
    <Tabs label="How the image ends" value={img} set={v => { setImg(v); setGuess(null) }} items={(Object.keys(IMG) as Img[]).map(k => [k, IMG[k].name] as const)} />
    <div className="g2"><pre className="panel" style={{ minHeight: 78, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{IMG[img].src}</pre>
      <div role="group" aria-label="Command you type" style={{ display: 'grid', gap: 6 }}>{(Object.keys(ARG) as Arg[]).map(k => <button type="button" key={k} aria-pressed={a === k} onClick={() => { setA(k); setGuess(null) }} style={{ textAlign: 'left', border: 0, borderRadius: 8, minHeight: 44, padding: '8px 12px', background: a === k ? 'var(--ink)' : 'var(--panel)', color: a === k ? 'var(--bg)' : 'var(--ink)', font: '600 14px/1.35 var(--code)' }}>{ARG[k].cmd}</button>)}</div></div>
    <div className="row" style={{ margin: '16px 0' }}>{(Object.keys(OUT) as Out[]).map(o => <Btn key={o} disabled={!!guess} onClick={() => setGuess(o)} style={guess === o ? { opacity: 1, background: 'var(--ink)', color: 'var(--bg)' } : undefined}>{OUT[o]}</Btn>)}</div>
    <div style={{ minHeight: 190 }} aria-live="polite">{guess ? <>
      <p style={{ marginBottom: 10 }}><b>{guess === r.out ? 'Right. ' : 'Not quite. '}<span className={r.out === 'fail' ? 'bad' : ''}>{OUT[r.out]}.</span></b></p>
      <div className="cells" style={{ marginBottom: 6 }}>{r.ep.map((w, i) => <span className="cell" key={'e' + i}>{w}</span>)}{r.rest.map((w, i) => <span className="cell alt" style={{ background: 'var(--panel)' }} key={'r' + i}>{w}</span>)}</div>
      <p className="small">{r.ep.length ? a === 'ep' ? 'Blue: from --entrypoint. ' : 'Blue: from ENTRYPOINT. ' : ''}{r.rest.length ? `The rest: ${r.from}.` : ''}</p><p style={{ margin: 0 }}>{r.say}</p></> : <p className="small">Make a guess to see the real command line.</p>}</div>
  </Stage>
}

type Stop = 'good' | 'deaf' | 'shell' | 'init'
const STOP: Record<Stop, { name: string; code: string; procs: [string, string][]; end: number; say: ReactNode }> = {
  good: { name: 'Exec form, app listens', code: 'CMD ["node", "server.js"]', procs: [['PID 1', 'node server.js']], end: .6, say: <><b>Clean stop.</b> Node got the message, finished the order it was working on, closed its database connection and left.</> },
  deaf: { name: 'Exec form, app ignores it', code: 'CMD ["node", "server.js"]', procs: [['PID 1', 'node server.js']], end: 10, say: <span className="bad"><b>Killed after 10 seconds (exit code 137).</b> Node got the message, but the code never said what to do with it. Linux protects process number 1 from signals it has no plan for, so nothing happened.</span> },
  shell: { name: 'Shell form', code: 'CMD node server.js', procs: [['PID 1', '/bin/sh -c'], ['PID 7', 'node server.js']], end: 10, say: <span className="bad"><b>Killed after 10 seconds (exit code 137).</b> The message went to the shell, and the shell did not pass it on. Your careful clean-up code in Node never ran. The order in progress was cut off.</span> },
  init: { name: 'Exec form with --init', code: 'docker run --init shop', procs: [['PID 1', 'docker-init'], ['PID 7', 'node server.js']], end: .6, say: <><b>Stops at once.</b> A tiny helper is process 1 and passes the message on. Node is now an ordinary process, so even code that ignores signals stops. But without a handler it simply drops what it was doing.</> },
}
function StopLab() {
  const [m, setM] = useState<Stop>('good'), [t, setT] = useState<number | null>(null)
  const s = STOP[m], done = t !== null && t >= s.end
  useTick(() => setT(Math.min(s.end, (t ?? 0) + (s.end > 5 ? .4 : .1))), 100, t !== null && !done)
  return <Stage title="docker stop: ask, wait, then kill" hint="Docker sends the signal SIGTERM (“please finish”) to process number 1. After 10 seconds it sends SIGKILL, which nobody can refuse. The wait is sped up here.">
    <Tabs label="How the app is started" value={m} set={v => { setM(v); setT(null) }} items={(Object.keys(STOP) as Stop[]).map(k => [k, STOP[k].name] as const)} />
    <div className="g2"><div style={{ minHeight: 150 }}><p className="mono" style={{ fontWeight: 600 }}>{s.code}</p>{s.procs.map(([p, n], i) => { const gone = done, asked = t !== null && !gone && (i === 0 || m === 'init')
      return <div key={p} style={{ ...filled(gone ? 'var(--soft)' : 'var(--box)'), marginLeft: i * 28, marginBottom: 6, outline: asked ? '4px solid var(--sun)' : 'none', opacity: gone ? .8 : 1 }}><b>{p}</b> <span className="mono">{n}</span>{gone && ' (ended)'}{asked && ' got SIGTERM'}</div> })}</div>
      <div className="panel" style={{ alignSelf: 'start' }}><span className="small">Time waited</span><div className="big">{(t ?? 0).toFixed(1)} s</div><span className="meter" style={{ display: 'block', height: 14 }}><i style={{ width: (t ?? 0) * 10 + '%', transition: 'none', background: s.end > 5 && done ? 'var(--bad)' : undefined }} /></span></div></div>
    <Msg h={112}>{t === null ? 'The app is in the middle of saving an order. Press the button.' : done ? s.say : 'Waiting for the container to stop…'}</Msg>
    <div className="row"><Btn go disabled={t !== null && !done} onClick={() => setT(0)}>docker stop</Btn></div>
  </Stage>
}

const CTX = [['server.js, src/, package files', '', 2, ''], ['node_modules', 'node_modules', 280, 'Libraries from your Windows machine cover the Linux ones that npm ci installed. Anything with compiled parts may crash.'], ['.git', '.git', 90, 'The whole history is in the image, including things you deleted long ago.'], ['.env', '.env*', .001, 'Your passwords are in the image. Anyone who can pull it can read them.'], ['lamp-photos-raw', 'lamp-photos-raw', 640, 'Raw photos that the shop never uses.']] as const
function CtxLab() {
  const [ig, setIg] = useState<string[]>([])
  const inn = CTX.filter(c => !ig.includes(c[1])), size = inn.reduce((n, c) => n + c[2], 0)
  return <Stage title="What goes into the build?" hint="COPY . . takes everything you can see here. Cross out what should stay home." right={<div><span className="small">Copied into the image</span><div className="big">{mb(size)}</div></div>}>
    <div className="g2"><div style={{ display: 'grid', gap: 6, alignContent: 'start' }}>{CTX.map(([n, pat, s]) => { const off = ig.includes(pat)
      return <label key={n} className="panel" style={{ display: 'flex', gap: 12, alignItems: 'center', padding: '9px 14px', minHeight: 44, cursor: pat ? 'pointer' : 'default', opacity: off ? .6 : 1 }}>
        <input type="checkbox" checked={!off} disabled={!pat} onChange={() => setIg(off ? ig.filter(x => x !== pat) : [...ig, pat])} style={{ width: 20, height: 20, accentColor: 'var(--box)', flex: 'none' }} /><span className="mono" style={{ textDecoration: off ? 'line-through' : 'none', flex: 1 }}>{n}</span><b style={{ fontSize: 14, whiteSpace: 'nowrap' }}>{mb(s)}</b></label> })}</div>
      <div><b>.dockerignore</b><pre className="panel" style={{ marginTop: 6, minHeight: 130 }}>{ig.length ? ig.join('\n') : '(empty)'}</pre></div></div>
    <div style={{ minHeight: 210, marginTop: 14 }} aria-live="polite">{inn.some(c => c[3]) ? <><b className="bad">Problems in this image</b><ul style={{ marginTop: 6 }}>{inn.filter(c => c[3]).map(c => <li key={c[0]}><code>{c[0]}</code>: {c[3]}</li>)}</ul></> : <p><b className="good">Only what the shop needs.</b> The build sends 2 MB, and a new git commit no longer makes Docker think your code has changed.</p>}</div>
  </Stage>
}

export const Dockerfile = () => <>
  <p>A cook who writes “add some flour, bake until done” gets a different cake each time. A good recipe says how much, in what order, at what heat. Then someone in another kitchen gets the same cake.</p>
  <p>A <b>Dockerfile</b> is that recipe for your app. It is a plain text file, kept next to your code. Each line starts with an <b>instruction</b> such as FROM or COPY. <code>docker build</code> follows the lines from top to bottom and gives you an image.</p>
  <p>Ana’s shop is a Node web app. Her whole recipe is nine lines.</p>
  <Walk />
  <p>Two kinds of lines came by. FROM, WORKDIR, COPY and RUN deal with <b>files</b>, so they add layers. ENV, USER, EXPOSE and CMD only write on the <b>label</b>: settings that Docker reads when it starts a container. They add no files.</p>
  <Code title="The same, ready to copy" src={{ Dockerfile: `# syntax=docker/dockerfile:1
FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY . .
USER node
EXPOSE 3000
CMD ["node", "server.js"]`, 'Build and run': `docker build -t lamp-shop .          # -t gives it a name, the dot is your project folder
docker run --rm -p 3000:3000 lamp-shop
docker build --check .              # look for common mistakes, build nothing` }} />
  <h2>CMD or ENTRYPOINT?</h2>
  <p>Both say what runs at the start. <b>CMD is a default</b> that is easy to replace. <b>ENTRYPOINT is fixed</b>, and whatever comes after the image name is added to it. For this exercise, imagine a base image that sets no ENTRYPOINT of its own.</p>
  <RunLab />
  <p>For a web app, CMD alone is a fine choice. Use ENTRYPOINT when the image should act like one tool, for example an image that only makes backups.</p>
  <p>One surprise with the real <code>node</code> images: they already have a small ENTRYPOINT script. If your first word starts with a dash or is not a known command, the script puts <code>node</code> in front. So <code>docker run shop --port 8080</code> becomes <code>node --port 8080</code>, and node complains about a bad option. Still an error, with a different message.</p>
  <h2>Two ways to write a command</h2>
  <p>With square brackets it is the <b>exec form</b>: Docker starts your program directly. Without them it is the <b>shell form</b>: Docker starts <code>/bin/sh</code>, and that starts your program. This small difference decides whether your app can say goodbye properly.</p>
  <StopLab />
  <p>The first program in a container gets process number 1 (<b>PID 1</b>), and signals go there. Some shells step aside and let a single simple command take their place, so the shell form sometimes works by luck. Use the brackets and you don’t need luck. For the same reason, prefer <code>node server.js</code> over <code>npm start</code>, which puts npm in between.</p>
  <Code title="server.js: finish the work, then leave" src={`process.on('SIGTERM', () => {
  server.close(() => {        // stop taking new requests, finish the open ones
    db.end().then(() => process.exit(0))
  })
})`} />
  <h2>The build context, and what to leave out</h2>
  <p>The dot in <code>docker build .</code> is the <b>build context</b>: the folder whose files the build may use. COPY can’t reach outside it. A <code>.dockerignore</code> file lists what stays out.</p>
  <CtxLab />
  <Code title=".dockerignore" src={`node_modules
.git
.env*
*.log
lamp-photos-raw
Dockerfile
compose.yaml`} />
  <h2>Easy to mix up</h2>
  <Table head={['Pair', 'The difference']} rows={[
    ['RUN and CMD', 'RUN works while building and leaves files. CMD works when a container starts.'],
    ['COPY and ADD', 'COPY copies files. ADD can also download a URL and unpack a tar archive. Use COPY unless you need that.'],
    ['ARG and ENV', 'ARG exists only while building. ENV is also there in the running container. Neither is safe for secrets.'],
    [<>EXPOSE and <code>-p</code></>, <>EXPOSE is a note. <code>-p</code> really opens the port on your machine.</>],
  ]} />
  <Note title="“It says EXPOSE 3000, so why can’t I open it?”">Because nobody published the port. Run the container with <code>-p 3000:3000</code>. If it still fails, check that your app listens on 0.0.0.0 and not only on 127.0.0.1, because inside a container 127.0.0.1 means the container itself.</Note>
  <Trade gain={['The setup is written down, and reviewed like code', 'Everyone builds the same way: laptop, colleague, server', 'A new team member needs one command']}
    cost={['One more file to learn and maintain', 'The same recipe can still give a different result later, if the base tag or a package has moved', 'You are now responsible for updating the Linux part too']} />
</>

/* ========== 3. Build cache ========== */
type Mv = 'apt' | 'pkg' | 'ci' | 'src'
type Sid = 'from' | 'dir' | Mv | 'cmd'
const CODE: Record<Sid, string> = { from: 'FROM node:24-slim', dir: 'WORKDIR /app', apt: 'RUN apt-get update && apt-get install -y ffmpeg', pkg: 'COPY package.json package-lock.json ./', ci: 'RUN npm ci', src: 'COPY . .', cmd: 'CMD ["node", "server.js"]' }
const SHORT: Record<Mv, string> = { apt: 'apt-get install', pkg: 'COPY package files', ci: 'npm ci', src: 'COPY . .' }
const COST: Record<Sid, number> = { from: 8, dir: .1, apt: 25, pkg: .1, ci: 40, src: 1, cmd: 0 }
type Ch = 'none' | 'src' | 'pkg' | 'base'
const CH: Record<Ch, string> = { none: 'Nothing', src: 'One line in server.js', pkg: 'Add a library', base: 'New base image' }
type Res = { id: Sid; st: 'hit' | 'run' | 'fail' | 'skip'; t: number }
const BAD: Mv[] = ['src', 'pkg', 'ci', 'apt'], GOOD: Mv[] = ['apt', 'pkg', 'ci', 'src']

function CacheLab() {
  const [order, setOrder] = useState<Mv[]>(BAD), [ch, setCh] = useState<Ch>('none'), [mount, setMount] = useState(false)
  const [res, setRes] = useState<Res[]>([]), [shown, setShown] = useState(0), [busy, setBusy] = useState(false)
  const [log, setLog] = useState<{ n: number; what: string; t: number; ok: boolean }[]>([])
  const [msg, setMsg] = useState<ReactNode>('This order works, but it is not a good one. Build once to fill the cache. Then choose a change and build again.')
  const cache = useRef(new Set<string>()), ver = useRef({ base: 1, src: 1, pkg: 1 }), warm = useRef(false), n = useRef(0)
  const still = useReducedMotion(), { later } = useLater()
  const clean = () => { setRes([]); setShown(0) }
  const move = (i: number, d: number) => {
    const o = [...order];[o[i], o[i + d]] = [o[i + d], o[i]]
    setOrder(o); clean(); setMsg('You moved a line. Docker compares from the top, so everything from the first different line has to run once more. Build it.')
  }
  const build = () => {
    const v = ver.current
    if (ch !== 'none') v[ch]++
    let chain = '', bad = false, lock = false
    const out: Res[] = [], cold = !cache.current.size
    for (const id of ['from', 'dir', ...order, 'cmd'] as Sid[]) {
      if (bad) { out.push({ id, st: 'skip', t: 0 }); continue }
      if (id === 'ci' && !lock) { bad = true; out.push({ id, st: 'fail', t: .5 }); continue }
      if (id === 'pkg' || id === 'src') lock = true
      // The key of a step is everything above it, plus its own text, plus the files it copies.
      chain += `|${id}${id === 'from' ? v.base : id === 'pkg' ? v.pkg : id === 'src' ? `${v.src}.${v.pkg}` : id === 'ci' && mount ? 'm' : ''}`
      const hit = cache.current.has(chain)
      out.push({ id, st: hit ? 'hit' : 'run', t: hit ? 0 : id === 'ci' && mount && warm.current ? 12 : COST[id] })
      cache.current.add(chain)
      if (id === 'ci' && !hit && mount) warm.current = true
    }
    const t = out.reduce((a, r) => a + r.t, 0), ran = (id: Sid) => out.find(r => r.id === id)?.st === 'run'
    const text = bad ? <span className="bad"><b>The build failed.</b> <code>npm ci</code> says it needs an existing package-lock.json. The file was not in the image yet, because no COPY above this line brought it in. The lines below were never tried.</span>
      : cold ? <><b>First build: {secs(t)}.</b> The cache was empty, so every line had to run. Now pick “{CH.src}” and build again.</>
        : !out.some(r => r.st === 'run' && r.t) ? <><b>All cached.</b> Nothing that Docker looks at was different, so there was no work to do.</>
          : ch === 'base' ? <><b>Everything ran again.</b> FROM is at the top, so a new base image makes every later layer out of date. This is slow, but you want it now and then: it is how security fixes reach you.</>
            : ch === 'src' && (ran('ci') || ran('apt')) ? <><b>{secs(t)} for one line of code.</b> {[ran('ci') && 'npm ci', ran('apt') && 'apt-get install'].filter(Boolean).join(' and ')} had nothing new to do. But the changed COPY . . is above, and a changed line makes all lines below it run again. Move COPY . . down.</>
              : ch === 'src' ? <><b>{secs(t)}.</b> Only COPY . . ran, plus anything below it. The slow steps sit above the change, so they came from the cache. This is the build you do fifty times a day.</>
                : ch === 'pkg' && ran('apt') ? <><b>{secs(t)}.</b> A new library means npm ci must run. But apt-get install ran too, because it stands below the package files. It does not care about them, so move it up.</>
                  : ch === 'pkg' ? <><b>{secs(t)}.</b> The list of libraries changed, so npm ci must run. This time the work is really needed. {mount ? 'The cache mount kept the old downloads, so npm fetched only the new one.' : 'Switch the cache mount on and add another library to see it get cheaper.'}</>
                    : <><b>{secs(t)}.</b> No files changed, but the recipe did. From the first changed line down, the steps ran once more. Build again and they will be cached.</>
    const no = ++n.current
    const finish = () => { setBusy(false); setMsg(text); setLog(l => [{ n: no, what: ch === 'none' ? 'no change' : CH[ch].toLowerCase(), t, ok: !bad }, ...l].slice(0, 4)) }
    setRes(out)
    if (still) { setShown(out.length); finish(); return }
    setShown(0); setBusy(true); setMsg('Building…')
    let at = 0
    out.forEach((r, i) => { at += r.st === 'run' ? 200 + Math.min(700, r.t * 18) : 130; later(() => { setShown(i + 1); if (i === out.length - 1) finish() }, at) })
  }
  const total = res.slice(0, shown).reduce((a, r) => a + r.t, 0)
  const row = (id: Sid, i: number, m?: number) => {
    const r = i < shown ? res[i] : undefined, now = busy && i === shown, look = { hit: ['var(--data)', 'cached'], run: ['var(--sun)', `ran, ${secs(r?.t ?? 0)}`], fail: ['var(--bad)', 'failed'], skip: ['transparent', 'not tried'] } as const
    const [bg, label] = r ? look[r.st] : ['transparent', now ? 'running…' : ''] as const
    return <motion.div key={id} layout={!still} className="panel" data-step={id} style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 10px', alignItems: 'center', padding: '6px 10px', minHeight: 56, border: `3px solid ${now ? 'var(--sun)' : r?.st === 'fail' ? 'var(--bad)' : 'transparent'}` }}>
      <span className="mono" style={{ flex: '1 1 200px', overflowWrap: 'anywhere' }}>{id === 'ci' && mount ? 'RUN --mount=type=cache,target=/root/.npm npm ci' : CODE[id]}</span>
      <span style={{ width: 96, textAlign: 'center', borderRadius: 7, padding: '4px 6px', font: '600 14px/1.3 var(--body)', background: bg, color: r?.st === 'run' ? '#0c1a2b' : r?.st === 'skip' || !r ? 'var(--soft)' : 'var(--on)' }}>{label || <>&nbsp;</>}</span>
      <span style={{ display: 'flex', gap: 6, width: 94, height: 44 }}>{m !== undefined && ([[-1, 'up', 'M3 11 8 5l5 6'], [1, 'down', 'M3 5l5 6 5-6']] as const).map(([d, w, p]) => <Btn key={w} aria-label={`Move ${SHORT[id as Mv]} ${w}`} disabled={busy || order[m + d] === undefined} onClick={() => move(m, d)} style={{ width: 44, padding: 0 }}><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden fill="none" stroke="currentColor" strokeWidth="2.5"><path d={p} /></svg></Btn>)}</span></motion.div>
  }
  return <Stage title="Build simulator" hint="Move the middle lines up and down. Times are made up, but typical for a small web app." right={<div style={{ minWidth: 120 }}><span className="small">This build</span><div className="big" data-total>{secs(total)}</div></div>}>
    <div style={{ display: 'grid', gap: 6 }}>{row('from', 0)}{row('dir', 1)}{order.map((id, i) => row(id, i + 2, i))}{row('cmd', 6)}</div>
    <p style={{ margin: '16px 0 4px', fontWeight: 600 }}>What changes before the next build?</p>
    <Tabs label="What changes before the next build" value={ch} set={setCh} items={(Object.keys(CH) as Ch[]).map(k => [k, CH[k]] as const)} />
    <div className="row"><Btn go disabled={busy} onClick={build}>Build</Btn><Btn disabled={busy} onClick={() => { setOrder(GOOD); clean(); setMsg('Slow and rarely changed at the top, fast and often changed at the bottom. Build once to fill the cache for this order, then change server.js.') }}>Show a good order</Btn>
      <Btn disabled={busy} aria-pressed={mount} onClick={() => { setMount(!mount); clean(); setMsg(mount ? 'Cache mount is off.' : 'Cache mount is on: npm gets a folder for its downloads that survives between builds. The first build fills it.') }}>Cache mount: {mount ? 'on' : 'off'}</Btn>
      <Btn disabled={busy} onClick={() => { cache.current = new Set(); warm.current = false; clean(); setMsg('The cache is empty, as after “docker builder prune --all”, or on a new CI machine.') }}>Empty the cache</Btn></div>
    <Msg h={138}>{msg}</Msg>
    <div style={{ minHeight: 130 }}><b>Last builds</b>{log.length ? log.map(l => <div key={l.n} style={{ display: 'grid', gridTemplateColumns: '28px minmax(0,170px) 1fr', gap: 8, alignItems: 'center', fontSize: 14, marginTop: 4 }}><span>{l.n}</span><span>{l.what}</span><span style={{ display: 'flex', gap: 8, alignItems: 'center' }}><i style={{ height: 12, borderRadius: 4, width: Math.max(1, l.t) * .9 + '%', background: l.ok ? 'var(--box)' : 'var(--bad)' }} />{l.ok ? secs(l.t) : 'failed'}</span></div>) : <p className="small">No builds yet.</p>}</div>
  </Stage>
}

const APT: NodeDef[] = [{ id: 'b', x: 14, y: 74, name: 'Builder', kind: 'host' }, { id: 'c', x: 50, y: 18, phone: [22, 50], name: 'Build cache', kind: 'image', idle: '(empty)' }, { id: 's', x: 86, y: 74, name: 'Debian server', kind: 'data', idle: 'curl v1' }]
const APTW: [string, string][] = [['b', 'c'], ['b', 's']]

export const Cache = () => <>
  <p>You are making soup for the tenth time this week. The stock takes an hour, so you keep a pot of it in the fridge. If only the herbs change, you start from the stock. If the stock itself changes, you must start over, and everything after it must be done again.</p>
  <p>Docker works like this. After each step it keeps the finished layer. On the next build it asks, line by line: “Is this the same as last time?” If yes, it takes the kept layer. This is the <b>build cache</b>. At the first “no”, that line and <b>every line below it</b> run again.</p>
  <CacheLab />
  <p>Try to break it too: move <code>RUN npm ci</code> above both COPY lines. Then remember the rule for a fast file: <b>what changes rarely goes to the top, what changes often goes to the bottom.</b></p>
  <h2>When is a line “the same”?</h2>
  <Table head={['Line', 'Docker compares', 'Good to know']} rows={[
    ['FROM', 'Which exact image the tag points to', <>Use <code>docker build --pull</code> to check for a newer one</>],
    ['COPY and ADD', 'The contents and permissions of the files', 'The date of a file does not count. Saving without a change is harmless'],
    ['RUN', 'Only the text of the command', 'Docker does not know that the internet has changed since last time'],
    ['ARG and ENV', 'The value', 'Put a value that changes each time, such as a commit number, near the bottom'],
  ]} />
  <p>So why copy the package files on their own first? Because <code>COPY . .</code> is different after <b>any</b> edit. The two package files change only when you add or update a library. With them on their own line, npm ci depends only on what it really needs.</p>
  <h2>The cache can be too good</h2>
  <p>A RUN line is only compared as text. That leads to a classic problem when you install system packages. <code>apt-get update</code> downloads the list of available packages. <code>apt-get install</code> uses that list.</p>
  <Scenarios label="How the lines are written" items={{
    two: { name: 'Two RUN lines', title: 'An old list from the cache', nodes: APT, wires: APTW, steps: [
      { say: <>In January, Ana writes <code>RUN apt-get update</code> and below it <code>RUN apt-get install -y curl</code>. The first line fetches the list of packages.</>, moves: [{ from: 's', to: 'b', label: 'list: curl v1' }], show: { b: 'Line 1: update' } },
      { say: 'The list is kept as a layer. The second line installs curl from it. All fine.', moves: [{ from: 'b', to: 'c', label: 'keep' }], show: { c: 'January list', b: 'Line 2: install' }, hot: ['c'] },
      { say: 'In June, the Debian server has moved on. It offers curl v2, and v1 is gone.', show: { s: 'curl v2', b: 'Resting' }, hot: ['s'] },
      { say: <>Ana adds ffmpeg to the install line. The update line has the same text as before, so Docker takes it from the cache. <b>The list is now five months old.</b></>, moves: [{ from: 'c', to: 'b', label: 'January list', tone: 'quiet' }], show: { b: 'Line 1: cached' } },
      { say: <>The install line did change, so it runs, and it asks for the version on the old list. <b>404 Not Found.</b> Or worse: it works, and you silently get an old package.</>, moves: [{ from: 'b', to: 's', label: 'curl v1? 404', tone: 'bad' }], show: { b: 'Build failed' }, hot: ['b'] }] },
    one: { name: 'One RUN line', title: 'List and install always go together', nodes: APT, wires: APTW, steps: [
      { say: <>Now both commands are in one line: <code>RUN apt-get update && apt-get install -y curl</code>.</>, moves: [{ from: 's', to: 'b', label: 'list: curl v1' }], show: { b: 'Update and install' } },
      { say: 'The result is kept as one layer.', moves: [{ from: 'b', to: 'c', label: 'keep' }], show: { c: 'curl v1 installed' }, hot: ['c'] },
      { say: 'June again. The server now has curl v2, and Ana adds ffmpeg to the line.', show: { s: 'curl v2', b: 'Line has changed' }, hot: ['s'] },
      { say: 'The text is different, so the whole line runs. It must fetch a fresh list first.', moves: [{ from: 's', to: 'b', label: 'list: curl v2' }], show: { b: 'Update and install' } },
      { say: 'It installs what the server really has. But notice: if Ana never touches this line, it stays cached for months, without security updates. Rebuild without the cache now and then.', moves: [{ from: 'b', to: 'c', label: 'keep' }], show: { c: 'curl v2, ffmpeg', b: 'Done' }, hot: ['c'] }] },
  }} />
  <Code title="System packages, the usual way" src={`RUN apt-get update && apt-get install -y --no-install-recommends \\
      curl ffmpeg \\
    && rm -rf /var/lib/apt/lists/*     # drop the list in the same step, or it stays in the layer`} />
  <Note title="Cached is not the same as up to date">A line that never changes is never run again, so its packages get old. Run a full build on a schedule, for example weekly, with docker build --pull --no-cache.</Note>
  <h2>Cache mounts: keep the downloads</h2>
  <p>A normal cached layer is all or nothing. Add one library and npm ci starts from zero. A <b>cache mount</b> is a folder that Docker lends to one RUN step and keeps for the next build. npm finds its old downloads there and fetches only what is new. The folder never becomes part of the image.</p>
  <Code title="Dockerfile" src={{ npm: `RUN --mount=type=cache,target=/root/.npm npm ci`, pip: `RUN --mount=type=cache,target=/root/.cache/pip pip install -r requirements.txt`, apt: `RUN --mount=type=cache,target=/var/cache/apt,sharing=locked \\
    --mount=type=cache,target=/var/lib/apt,sharing=locked \\
    apt-get update && apt-get install -y curl` }} />
  <h2>Why it is slow in CI</h2>
  <p><b>CI</b> is a server that builds and tests your code after each push. It often gives you a brand-new machine each time, so the cache is empty and every build is the first build. The fix is to save the cache somewhere else and load it at the start.</p>
  <Code title="Bring the cache along" src={{ 'GitHub Actions': `- uses: docker/setup-buildx-action@v4
- uses: docker/build-push-action@v7
  with:
    push: true
    tags: ana/lamp-shop:latest
    cache-from: type=gha
    cache-to: type=gha,mode=max     # max also keeps layers of earlier stages`, 'Any registry': `docker buildx build --push -t ana/lamp-shop:latest \\
  --cache-from type=registry,ref=ana/lamp-shop:buildcache \\
  --cache-to type=registry,ref=ana/lamp-shop:buildcache,mode=max .` }} />
  <p>Two limits. Cache <b>mounts</b> are not part of this: a fresh machine starts with an empty folder. And moving a big cache takes time as well, so for a small image it may not be worth it. Measure before and after.</p>
  <Code title="Look at the cache, and clear it" src={`docker build --progress=plain .    # shows CACHED next to each reused step
docker build --no-cache .          # ignore the layer cache this time
docker buildx du                   # how much space the cache uses
docker builder prune               # delete cache that nothing uses`} />
  <Trade gain={['Small edits build in about a second instead of a minute', 'Less waiting in CI, and less to upload', 'Good order costs nothing. It is the same lines']}
    cost={['You must think about the order of lines', 'Old packages can hide in cached layers', 'The cache takes disk space, often many GB', 'CI needs extra setup to profit from it']} />
</>

/* ========== 4. Small and safe ========== */
type Pk = 'full' | 'slim' | 'alpine' | 'multi' | 'dless'
type Try = 'shell' | 'native' | 'attack' | 'tls'
// Base sizes: compressed download for linux/amd64, read from the registries in December 2026.
const PK: Record<Pk, { name: string; from: string; base: number; libs: number; has: string[]; not: string[]; tries: Record<Try, [boolean, string]> }> = {
  full: { name: 'Full', from: 'node:24', base: 410, libs: 92, has: ['Debian, glibc', 'bash and apt', 'npm', 'git, curl', 'compilers, Python', 'test tools'], not: [], tries: {
    shell: [true, 'You get bash, with every tool you could wish for.'], native: [true, 'It compiles. The compiler and Python are already there.'],
    attack: [false, 'curl, git, a compiler and a package manager are ready to use. A good workshop for a burglar.'], tls: [false, 'The most programs you never use, so the longest list of security reports to read.'] } },
  slim: { name: 'Slim', from: 'node:24-slim', base: 81, libs: 92, has: ['Debian, glibc', 'bash and apt', 'npm', 'test tools'], not: ['git, curl', 'compilers, Python'], tries: {
    shell: [true, 'You get bash and basic tools. You can add more with apt-get, if you are root.'], native: [false, 'It works if the library offers a ready-made file for Debian, and most popular ones do. If it must compile, the build fails: no compiler here.'],
    attack: [false, 'No curl, but there is a shell, npm and apt. They have to work a little harder.'], tls: [true, 'Far fewer packages than the full image, so far fewer reports.'] } },
  alpine: { name: 'Alpine', from: 'node:24-alpine', base: 63, libs: 92, has: ['Alpine, musl', 'sh and apk', 'npm', 'test tools'], not: ['bash', 'glibc', 'compilers, Python'], tries: {
    shell: [true, 'You get sh, but no bash. The commands are BusyBox versions with fewer options.'], native: [false, 'This is the weak spot. Alpine uses musl instead of glibc. A ready-made file for Debian will not load. If there is none for musl, it must compile, and there is no compiler.'],
    attack: [false, 'BusyBox brings a shell and wget. Small does not mean locked.'], tls: [true, 'Very few packages, so few reports.'] } },
  multi: { name: 'Multi-stage, slim', from: 'node:24-slim, last stage', base: 81, libs: 16, has: ['Debian, glibc', 'bash and apt', 'npm'], not: ['git, curl', 'compilers, Python', 'test tools'], tries: {
    shell: [true, 'You get bash and basic tools, as in slim.'], native: [true, 'The first stage can be the full image, with a compiler. You copy only the result. Both stages use glibc, so it fits.'],
    attack: [false, 'There is still a shell, but your test tools and source files are not there.'], tls: [true, 'Same few system packages as slim, and far fewer npm packages.'] } },
  dless: { name: 'Multi-stage, distroless', from: 'gcr.io/distroless/nodejs24-debian13:nonroot', base: 56, libs: 16, has: ['glibc, TLS files', 'Node itself'], not: ['any shell', 'apt, npm', 'git, curl', 'compilers, Python', 'test tools'], tries: {
    shell: [false, 'exec: "sh": executable file not found. There is no shell. You need docker debug, or the :debug version of the image.'], native: [true, 'You compile in the first stage, on Debian, and copy the result. glibc is there to load it.'],
    attack: [true, 'No shell, no curl, no package manager. Harder, not impossible: they can still run code inside Node itself.'], tls: [true, 'Only the few system packages that Node needs.'] } },
}
const TRY: Record<Try, string> = { shell: 'Open a shell in it', native: 'Install a library with compiled parts', attack: 'Break in and look for tools', tls: 'Run a security scan' }
function KitchenLab() {
  const [p, setP] = useState<Pk>('full'), [t, setT] = useState<Try>('shell')
  const x = PK[p], [ok, say] = x.tries[t]
  return <Stage title="Five ways to pack the same shop" hint="Download sizes, compressed. The first part of each bar is the base image, as measured in December 2026. The second part is an example app: 92 MB with everything, 16 MB with only what it needs to run. Treat all as approximate.">
    <div role="group" aria-label="Image choice" style={{ display: 'grid', gap: 6 }}>{(Object.keys(PK) as Pk[]).map(k => { const o = PK[k]
      return <button type="button" key={k} aria-pressed={k === p} onClick={() => setP(k)} style={{ textAlign: 'left', border: `3px solid ${k === p ? 'var(--ink)' : 'transparent'}`, borderRadius: 10, background: 'var(--panel)', padding: '7px 12px', minHeight: 44 }}>
        <span style={{ display: 'flex', justifyContent: 'space-between', fontSize: 15.5 }}><b>{o.name}</b><b>about {o.base + o.libs} MB</b></span>
        <span style={{ display: 'flex', gap: 2, height: 16, marginTop: 4 }}><i style={{ width: o.base / 5.1 + '%', background: 'var(--image)', borderRadius: 4 }} /><i style={{ width: o.libs / 5.1 + '%', background: 'color-mix(in oklab, var(--image) 45%, var(--panel))', borderRadius: 4 }} /></span></button> })}</div>
    <div className="g2" style={{ marginTop: 14 }}><div className="panel" style={{ minHeight: 236 }}><p className="mono" style={{ fontWeight: 600, marginBottom: 10, minHeight: 40, overflowWrap: 'anywhere' }}>{x.from}</p><b>In the box</b><div className="cells" style={{ margin: '6px 0 12px' }}>{x.has.map(h => <span key={h} className="cell" style={{ background: 'var(--image)', fontFamily: 'var(--body)' }}>{h}</span>)}</div>
      {x.not.length > 0 && <><b>Left out</b><div className="cells" style={{ marginTop: 6 }}>{x.not.map(h => <span key={h} style={{ fontSize: 14, color: 'var(--soft)', border: '2px dashed var(--line)', borderRadius: 7, padding: '2px 8px' }}>{h}</span>)}</div></>}</div>
      <div><b>Now try something with it</b><div role="group" aria-label="What to try" style={{ display: 'grid', gap: 6, marginTop: 6 }}>{(Object.keys(TRY) as Try[]).map(k => <button type="button" key={k} aria-pressed={k === t} onClick={() => setT(k)} style={{ border: 0, textAlign: 'left', borderRadius: 8, minHeight: 44, padding: '8px 12px', fontWeight: 600, fontSize: 15.5, background: k === t ? 'var(--ink)' : 'var(--panel)', color: k === t ? 'var(--bg)' : 'var(--ink)' }}>{TRY[k]}</button>)}</div></div></div>
    <Msg h={112}><b className={ok ? 'good' : 'bad'}>{ok ? 'Good for you. ' : 'Weak point. '}</b>{say}</Msg>
  </Stage>
}

const ST: NodeDef[] = [{ id: 'c', x: 12, y: 50, name: 'Your code', kind: 'user', idle: 'src, tests' }, { id: 'k', x: 40, y: 22, phone: [28, 36], name: 'Stage “build”', kind: 'image', idle: '(empty)' }, { id: 'f', x: 64, y: 76, phone: [72, 64], name: 'Final stage', kind: 'image', idle: '(empty)' }, { id: 'r', x: 88, y: 50, phone: [50, 89], name: 'Registry', kind: 'data', idle: '(empty)' }]

type Sec = 'arg' | 'env' | 'mount'
const SEC: Record<Sec, { name: string; file: string; cmd: string; hist: string; env: string; leak: ReactNode }> = {
  arg: { name: 'ARG', file: 'ARG NPM_TOKEN\nRUN npm ci --omit=dev', cmd: 'docker build --build-arg NPM_TOKEN=npm_s3cret .', hist: 'RUN |1 NPM_TOKEN=npm_s3cret /bin/sh -c npm ci …', env: 'NODE_ENV=production', leak: <><b>Leaked.</b> An ARG is gone when the container runs, so it feels safe. But the value is written in the image history, next to each RUN step that could use it.</> },
  env: { name: 'ENV', file: 'ENV NPM_TOKEN=npm_s3cret\nRUN npm ci --omit=dev', cmd: 'docker build .', hist: 'ENV NPM_TOKEN=npm_s3cret', env: 'NODE_ENV=production\nNPM_TOKEN=npm_s3cret', leak: <><b>Leaked three times.</b> It is in the history, in every running container, and in your Dockerfile, so probably in git too.</> },
  mount: { name: 'Secret mount', file: 'RUN --mount=type=secret,id=npm_token,env=NPM_TOKEN \\\n    npm ci --omit=dev', cmd: 'docker build --secret id=npm_token,env=NPM_TOKEN .', hist: 'RUN /bin/sh -c npm ci --omit=dev', env: 'NODE_ENV=production', leak: <><b>Nothing to find.</b> The token was lent to this one step and never saved. One thing to watch: if the command itself prints the token or writes it to a file, it leaks anyway.</> },
}
const mark = (s: string) => s.split('npm_s3cret').map((x, i) => <Fragment key={i}>{i > 0 && <mark style={{ background: 'var(--bad)', color: 'var(--on)', borderRadius: 4, padding: '0 4px' }}>npm_s3cret</mark>}{x}</Fragment>)
function SecretLab() {
  const [s, setS] = useState<Sec>('arg'), [look, setLook] = useState(false)
  const x = SEC[s]
  return <Stage title="Play the attacker" hint="npm needs a token to fetch a private library. You have downloaded the finished image. Can you find the token?">
    <Tabs label="How the token gets into the build" value={s} set={v => { setS(v); setLook(false) }} items={(Object.keys(SEC) as Sec[]).map(k => [k, SEC[k].name] as const)} />
    <div className="g2"><div><b>Dockerfile and build command</b><pre className="panel" style={{ marginTop: 6, minHeight: 190, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{x.file + '\n\n' + x.cmd}</pre></div>
      <div><b>What the image tells you</b><div className="term" style={{ marginTop: 6, minHeight: 190, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{look ? <><span className="in">$ docker history --no-trunc shop</span>{'\n'}{mark(x.hist)}{'\n\n'}<span className="in">$ docker run --rm shop env</span>{'\n'}{mark(x.env)}</> : <span className="in">$</span>}</div></div></div>
    <Msg h={112}>{look ? <span className={s === 'mount' ? 'good' : 'bad'}>{x.leak}</span> : 'Guess first: is the token still in there?'}</Msg>
    <div className="row"><Btn go onClick={() => setLook(true)}>Search the image</Btn></div>
  </Stage>
}

export const Slim = () => <>
  <p>To bake a cake you need an oven, bowls, flour and a mixer. The customer needs none of that. They want the cake in a box.</p>
  <p>Many images ship the whole kitchen: compilers, test tools, the package manager, even your git history. That makes them slow to download. It also makes them less safe, because everything in the box is something that can have a security hole, or something a burglar can use.</p>
  <KitchenLab />
  <p>Notice what helped most. Going from full to slim is one word in your Dockerfile and saves over 300 MB. After that, leaving out your own test tools saves more than chasing the smallest base. On disk, unpacked, expect very roughly two to three times these numbers.</p>
  <h2>Multi-stage builds: kitchen and cake box</h2>
  <p>A Dockerfile may have more than one FROM. Each one starts a new <b>stage</b> with a clean image. You build in the first, and copy only the result into the last. <b>Only the last stage becomes your image.</b></p>
  <Scenario title="Ship the cake" nodes={ST} wires={[['c', 'k'], ['k', 'f'], ['f', 'r']]} steps={[
    { say: <>The first stage is the kitchen. It starts from the full <code>node:24</code>, with all its tools.</>, show: { k: 'node:24, 410 MB' }, hot: ['k'] },
    { say: 'Your code goes in, and all libraries are installed, the test and build tools too.', moves: [{ from: 'c', to: 'k', label: 'COPY . .' }], show: { k: 'code and all libraries' } },
    { say: <>The kitchen does its work. <code>npm run build</code> turns your source into a small <code>dist</code> folder. Then the test tools are removed from <code>node_modules</code>.</>, show: { k: 'dist, few libraries' }, hot: ['k'] },
    { say: <>A second FROM starts a new, clean stage from <code>node:24-slim</code>. Nothing from the kitchen is in here.</>, show: { f: 'node:24-slim, 81 MB' }, hot: ['f'] },
    { say: <><code>COPY --from=build</code> reaches into the kitchen and takes only what you name.</>, moves: [{ from: 'k', to: 'f', label: 'dist, libraries' }], show: { f: 'slim, dist, libraries' } },
    { say: 'You push the final stage. The kitchen stays on the build machine as cache, and never reaches your users.', moves: [{ from: 'f', to: 'r', label: 'about 97 MB' }], show: { r: 'lamp-shop' }, off: ['k'] },
  ]} />
  <Code title="Dockerfile" src={{ 'Slim (start here)': `# syntax=docker/dockerfile:1

# --- the kitchen ---
FROM node:24 AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

# --- the cake box ---
FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
USER node
EXPOSE 3000
CMD ["node", "dist/server.js"]`, Distroless: `# replace the second stage with this one
FROM gcr.io/distroless/nodejs24-debian13:nonroot
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
EXPOSE 3000
# this image's ENTRYPOINT is already node, so give only the file
CMD ["dist/server.js"]` }} />
  <h2>Which base should you pick?</h2>
  <Table head={['Base', 'Choose it when', 'Watch out for']} rows={[
    [<Tag>node:24</Tag>, 'You need a compiler, so in the build stage', 'Large. A poor choice for the final stage'],
    [<Tag>node:24-slim</Tag>, 'Almost always, for the final stage', 'If a library needs a system package, install it with apt-get'],
    [<Tag>node:24-alpine</Tag>, 'Small size matters, and all your libraries support musl', 'Libraries with compiled parts, and small differences such as DNS lookups. Python projects are hit harder'],
    ['Distroless', 'Production, when the team can debug without a shell', <>No shell, so shell-form commands and <code>docker exec … sh</code> fail</>],
  ]} />
  <p><b>glibc</b> and <b>musl</b> are two versions of the C library, the basic toolbox that nearly every Linux program uses. Programs built for one usually don’t run with the other. Debian and Ubuntu use glibc. Alpine uses musl.</p>
  <p>There is also a middle way: Docker offers <b>Hardened Images</b>, small images with few known security holes. The community set is free and open source (Apache 2.0). Compare them with slim and distroless before you decide.</p>
  <Code title="Debugging without a shell" src={`docker logs lamp-shop              # often all you need
docker debug lamp-shop             # brings its own shell and tools, needs Docker Desktop
docker cp lamp-shop:/app ./look    # copy files out and read them on your machine`} />
  <h2>Don’t run as root</h2>
  <p>Unless you say otherwise, a container runs as <b>root</b>. The walls of the container still hold, but root makes any hole in those walls worse, and it can change every file inside. One line, <code>USER node</code>, takes that away. A normal user may not be allowed to write where your app wants to write. Give it only the folder it needs, for example with <code>COPY --chown=node:node</code>.</p>
  <h2>Pin what you build on</h2>
  <p>A tag is a sticky note, and it can be moved to another image. The same Dockerfile can give a different result next month. How tightly should you hold on?</p>
  <Table head={['You write', 'What can change', 'Good for']} rows={[
    [<Tag>node:latest</Tag>, 'Everything, even the major version', 'A quick experiment'],
    [<Tag>node:24-slim</Tag>, 'Small updates and security fixes', 'Most projects, if you rebuild often'],
    [<Tag>node:24.24.0-slim</Tag>, 'The Linux packages below Node', 'When you want to choose the moment of a Node update'],
    [<Tag>node:24-slim@sha256:…</Tag>, 'Nothing. It is this exact image', 'Production, with a bot such as Renovate or Dependabot that proposes updates'],
  ]} />
  <Note title="Pinned also means: no fixes">A digest protects you from surprises, and from security updates too. If nobody and nothing moves the pin, your image is a little less safe every month.</Note>
  <h2>Secrets needed during the build</h2>
  <p>The running shop gets its passwords at the start, which is a later lesson. But what if the <b>build</b> needs one, for example to download a private library?</p>
  <SecretLab />
  <p>In your project, a <code>.npmrc</code> file can hold <code>{'//registry.npmjs.org/:_authToken=${NPM_TOKEN}'}</code>. That is only the name of the variable, so it is safe to copy into the build. The value comes from the secret mount. A multi-stage build is not a full answer here: a token in the first stage does not reach the final image, but it stays in that stage’s layers, and those may be uploaded with a shared build cache.</p>
  <h2>Scan it</h2>
  <p>A scanner lists the packages in your image and compares them with public lists of known security holes, called <b>CVEs</b>. <code>docker scout</code> does this. Sign in with a Docker account first. Trivy and Grype are open source tools that do the same job.</p>
  <Code title="Check an image" src={`docker scout quickview lamp-shop                          # a short summary
docker scout cves --only-severity critical,high lamp-shop # the serious ones
docker scout recommendations lamp-shop                    # would a newer base help?
docker buildx imagetools inspect node:24-slim             # shows the digest, for pinning
docker run --rm lamp-shop id                              # who am I? should not be uid=0`} />
  <p>Don’t panic about a long list. Many findings are in code that your app never calls, and some have no fix yet. Start with serious ones that have a fix. Often a rebuild on a fresh base removes most of them. A clean scan only says there are no <b>known</b> holes in the packages. It says nothing about bugs in your own code.</p>
  <Trade gain={['Faster downloads, so faster deploys and new servers', 'Fewer packages, so fewer security reports to deal with', 'Less for an attacker to work with', 'Test tools and secrets don’t reach your users']}
    cost={['A longer Dockerfile with more to understand', 'The smaller the image, the harder it is to debug', 'Alpine can cost you hours if a library does not like musl', 'Pins and scans are regular work, not a one-time job']} />
</>

export const quizzes: Record<string, Q[]> = {
  layers: [
    { q: 'A Dockerfile copies a 500 MB file in one step and deletes it with RUN rm in the next. What happens to the image size?', options: ['It drops by 500 MB, because the file is deleted', 'It keeps the 500 MB, because the earlier layer has it', 'It grows by 1 GB, because rm first copies the file'], answer: 1, why: 'The earlier layer is finished and read-only. The rm step only adds a small “gone” mark on top. To save the space, the file must never be in a finished layer.' },
    { q: 'You run three containers from a 300 MB image. How much disk do they need right after the start?', options: ['About 900 MB, since each one gets its own full copy', 'About 600 MB, for the image plus one shared copy', 'About 300 MB, plus three almost empty sheets'], answer: 2, why: 'All three read the same image layers. Each one has only its own thin writable layer, which grows when that container writes files.' }],
  dockerfile: [
    { q: 'Your Dockerfile says EXPOSE 3000 and you start the app with “docker run lamp-shop”. Can you open localhost:3000 in your browser?', options: ['No, EXPOSE is only a note. You need -p 3000:3000', 'Yes, EXPOSE opens the port on your own machine', 'Yes, but only if the app also runs as root'], answer: 0, why: 'EXPOSE writes information on the label of the image. Publishing a port happens when you run the container, with -p.' },
    { q: 'Every “docker stop” takes exactly 10 seconds and orders get cut off. The Dockerfile ends with CMD npm start. What is the best first fix?', options: ['Give the app more time with docker stop --timeout 60', 'Add a second CMD line that closes the database', 'Use CMD ["node", "server.js"] and handle SIGTERM'], answer: 2, why: 'With the shell form, the stop signal reaches a shell or npm instead of your app. Start node directly and let the code react to SIGTERM. More time only makes the wait longer.' }],
  'build-cache': [
    { q: 'After each small edit in server.js, npm ci runs again and takes a minute. What is the most likely reason?', options: ['npm ci never uses the cache, whatever the order is', 'COPY . . comes before RUN npm ci in the Dockerfile', 'The .dockerignore file leaves out node_modules'], answer: 1, why: 'Any edit changes what COPY . . brings in, and every line below a changed line runs again. Copy the package files first, run npm ci, and copy the rest after that.' },
    { q: 'RUN apt-get update && apt-get install -y curl was cached four months ago and nobody has touched it. What does today’s build do?', options: ['Uses the layer from four months ago', 'Fetches the package list, then compares', 'Fails, because the layer is too old'], answer: 0, why: 'Docker compares only the text of a RUN line. It does not know that newer packages exist. Rebuild with --no-cache from time to time to get updates.' }],
  'small-and-safe': [
    { q: 'You switch from node:24-slim to node:24-alpine. Now a library that resizes images fails to load. What is the likely cause?', options: ['Alpine blocks native libraries for safety reasons', 'The image is too small to hold the library files', 'It was built for glibc, and Alpine uses musl'], answer: 2, why: 'Compiled code built for glibc usually will not load with musl. Look for a musl version of the library, compile it on Alpine, or go back to slim.' },
    { q: 'The build needs a private npm token. Which way keeps it out of the finished image and its history?', options: ['Pass it as a build argument with ARG', 'Lend it to one step with a secret mount', 'Set it with ENV, then clear it afterwards'], answer: 1, why: 'A secret mount is there only while that RUN step works and is not saved. ARG values show up in docker history, and ENV values stay in the image even if a later line clears them.' }],
}
