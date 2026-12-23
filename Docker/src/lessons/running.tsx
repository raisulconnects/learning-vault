import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Btn, Code, Note, Scenarios, Slider, Stage, Table, Tabs, Trade, useLater, useNarrow, useTick, type NodeDef, type Q } from '../ui.tsx'

/** A small labelled choice. */
function Pick<T extends string>({ label, items, value, set }: { label: string; items: readonly (readonly [T, string])[]; value: T; set: (v: T) => void }) {
  return <div><div style={{ fontSize: 15, fontWeight: 600, padding: '0 4px 2px' }}>{label}</div><Tabs label={label} items={items} value={value} set={set} /></div>
}
const Group = ({ name, children }: { name: string; children: ReactNode }) =>
  <div role="group" aria-label={name} style={{ marginTop: 14 }}><div className="small" style={{ marginBottom: 6 }}>{name}</div><div className="row" style={{ gap: 8 }}>{children}</div></div>
const Nb = ({ children }: { children: string }) => <code style={{ whiteSpace: 'nowrap' }}>{children}</code>
const top = (k: string) => ({ className: 'panel k-' + k, style: { borderTop: '6px solid var(--k)' } })

/* ---------- 1. Lifecycle ---------- */
type St = 'none' | 'created' | 'running' | 'paused' | 'exited'
type App = 'listens' | 'ignores' | 'init'
type Ctr = { st: St; code: number; files: number; mem: number; wait: number | null; again: boolean }
type Line = { k: 'in' | 'er' | 'ok'; t: string }
const PLACES: { id: St; name: string; about: string; at: [number, number]; phone: [number, number] }[] = [
  { id: 'none', name: 'No container', about: 'Only the image exists', at: [11, 68], phone: [22, 10] },
  { id: 'created', name: 'Created', about: 'Has files, runs nothing', at: [36, 16], phone: [78, 10] },
  { id: 'running', name: 'Running', about: 'Main process is alive', at: [63, 16], phone: [78, 46] },
  { id: 'paused', name: 'Paused', about: 'Frozen, still in memory', at: [90, 16], phone: [22, 46] },
  { id: 'exited', name: 'Exited', about: 'Process gone, files kept', at: [63, 84], phone: [78, 88] },
]
const WAYS: [St, St, string, number][] = [['none', 'created', 'create', .5], ['created', 'running', 'start', .5], ['running', 'paused', 'pause', .5], ['running', 'exited', 'stop, start', .5], ['exited', 'none', 'rm', .42]]
const APPS: Record<App, [string, string]> = {
  listens: ['Listens', 'This app has code that hears SIGTERM, finishes its open requests and exits by itself.'],
  ignores: ['Ignores', 'This app never hears SIGTERM. Very common: a Node app without a handler, or one started through a shell script or npm.'],
  init: ['No handler, but --init', 'The app has no handler, but a tiny helper called an init runs as the first process. It passes the signal on, and the app dies from it.'],
}
const EMPTY: Ctr = { st: 'none', code: 0, files: 0, mem: 0, wait: null, again: false }
function LifeLab() {
  const [app, setApp] = useState<App>('listens'), [rm, setRm] = useState(false)
  const [c, set] = useState<Ctr>(EMPTY)
  const [log, setLog] = useState<Line[]>([])
  const [msg, setMsg] = useState('There is an image called lamp-shop, and no container yet. Create one, or use docker run to create and start in one go.')
  const narrow = useNarrow(), out = useRef<HTMLDivElement>(null)
  useEffect(() => { if (out.current) out.current.scrollTop = out.current.scrollHeight }, [log])
  const type = (cmd: string, ...lines: Line[]) => setLog(l => [...l, { k: 'in' as const, t: '$ ' + cmd }, ...lines].slice(-40))
  const ok = (t: string): Line => ({ k: 'ok', t }), er = (t: string): Line => ({ k: 'er', t })

  /** The main process ended with this exit code. */
  const end = (code: number, why: string) => {
    if (c.again) { set({ ...c, st: 'running', code, mem: 0, wait: null, again: false }); setMsg(`${why} Then Docker started the same container again. Its ${c.files} uploaded ${c.files === 1 ? 'photo is' : 'photos are'} still there. The visit counter was only in memory, so it is back to 0.`) }
    else if (rm) { set(EMPTY); setMsg(`${why} Exit code ${code}. Because of --rm, Docker removed the container straight away. Its files and its logs went with it.`) }
    else { set({ ...c, st: 'exited', code, mem: 0, wait: null }); setMsg(`${why} Exit code ${code}. The container still exists: its files and logs are kept until you remove it.`) }
  }
  useTick(() => {
    const w = c.wait! - .1
    if (app === 'listens' && w <= 8.3) end(0, 'The app heard SIGTERM, finished its work and left politely.')
    else if (app === 'init' && w <= 9.2) end(143, 'SIGTERM ended the app at once. It had no chance to tidy up.')
    else if (w <= 0) end(137, 'Ten seconds passed with no reaction, so Docker sent SIGKILL. The kernel ended the process on the spot.')
    else set({ ...c, wait: w })
  }, 100, c.wait !== null)

  const cmd = (name: string) => {
    const no = er('Error: No such container: shop'), busy = c.wait !== null
    const alive = c.st === 'running' || c.st === 'paused'
    const full = name === 'run' ? `docker run -d ${rm ? '--rm ' : ''}${app === 'init' ? '--init ' : ''}--name shop lamp-shop` : name === 'create' ? `docker create ${rm ? '--rm ' : ''}${app === 'init' ? '--init ' : ''}--name shop lamp-shop` : name === 'ps -a' || name === 'ps' ? 'docker ' + name : `docker ${name} shop`
    if (name === 'ps' || name === 'ps -a') {
      const show = alive || (name === 'ps -a' && c.st !== 'none')
      const s = c.st === 'exited' ? `Exited (${c.code})` : c.st === 'paused' ? 'Up (Paused)' : c.st === 'created' ? 'Created' : 'Up'
      type(full, ok('NAMES  IMAGE      STATUS'), ...show ? [ok(`shop   lamp-shop  ${s}`)] : [])
      return setMsg(show ? 'There it is.' : c.st === 'none' ? 'The list is empty. No container exists.' : 'Empty, but the container does exist. Plain docker ps shows only running ones. Add -a to see all.')
    }
    if (name === 'run' || name === 'create') {
      if (c.st !== 'none') { type(full, er('Error: Conflict. The container name "/shop" is already in use')); return setMsg('Each run or create makes a new container, and names must be unique. To wake up the old one, use docker start. To replace it, remove it first.') }
      type(full, ok('7c1f0a9be2d4')); set({ ...EMPTY, st: name === 'run' ? 'running' : 'created' })
      return setMsg(name === 'run' ? 'docker run is create plus start. A new container exists and its main process is running.' : 'The container exists: it has a name, settings and its own writable layer. No process runs yet, so it uses no CPU or memory.')
    }
    if (c.st === 'none') { type(full, no); return setMsg('There is no container to work on. Images are not containers. Create one first.') }
    if (busy && name !== 'kill' && name !== 'logs') { type(full, er('Still waiting for the container to stop.')); return setMsg('A stop is already in progress. Wait for the countdown, or use docker kill to end it now.') }
    if (name === 'start') {
      if (c.st === 'paused') { type(full, er('Error: cannot start a paused container, try unpause instead')); return setMsg('Paused is not stopped. The process is still there, frozen. Use unpause.') }
      type(full, ok('shop')); if (c.st === 'running') return setMsg('It was already running. Nothing changed.')
      const old = c.st === 'exited'; set({ ...c, st: 'running', mem: 0 })
      return setMsg(old ? `The same container again, with a fresh process. ${c.files ? `Its ${c.files} uploaded ${c.files === 1 ? 'photo is' : 'photos are'} still there. ` : ''}Memory starts from zero.` : 'The main process is now running.')
    }
    if (name === 'pause') {
      if (c.st !== 'running') { type(full, er(`Error: container shop is ${c.st === 'paused' ? 'already paused' : 'not running'}`)); return setMsg('Only a running container can be paused.') }
      type(full, ok('shop')); set({ ...c, st: 'paused' }); return setMsg('Every process inside is frozen in place. It uses no CPU, but it keeps its memory, and visitors wait without an answer.')
    }
    if (name === 'unpause') {
      if (c.st !== 'paused') { type(full, er('Error: container shop is not paused')); return setMsg('There is nothing to unfreeze.') }
      type(full, ok('shop')); set({ ...c, st: 'running' }); return setMsg('It continues at the exact point where it froze. The memory is intact.')
    }
    if (name === 'stop' || name === 'restart') {
      if (!alive) {
        type(full, ok('shop')); if (name === 'stop') return setMsg('It was not running. Nothing changed.')
        set({ ...c, st: 'running', mem: 0 }); return setMsg('It was not running, so restart simply started it.')
      }
      type(full); set({ ...c, st: 'running', wait: 10, again: name === 'restart' })
      return setMsg('Docker sent SIGTERM to the main process. It means “please finish”. The app now has 10 seconds.')
    }
    if (name === 'kill') {
      if (!alive) { type(full, er('Error: cannot kill container: shop: container is not running')); return setMsg('There is no process to kill.') }
      type(full, ok('shop')); return end(137, 'SIGKILL, with no warning. Half-finished work is lost.')
    }
    if (name === 'rm') {
      if (alive) { type(full, er('Error: cannot remove container "shop": container is running: stop the container before removing or force remove')); return setMsg('Docker protects a live container. Stop it first, or use docker rm -f, which kills and removes in one go.') }
      type(full, ok('shop')); set(EMPTY); return setMsg(`Gone, with its writable layer and its logs. ${c.files ? `${c.files} uploaded ${c.files === 1 ? 'photo' : 'photos'} lost.` : 'It held no files of yours.'} The image is untouched, so you can create a new container at any time.`)
    }
    type(full, ...c.st === 'created' ? [] : [ok('Shop is listening on port 3000'), ...c.files ? [ok(`Saved ${c.files} ${c.files === 1 ? 'photo' : 'photos'}`)] : [], ...c.st === 'exited' ? [ok(`(process ended, code ${c.code})`)] : []])
    setMsg(c.st === 'created' ? 'No logs yet, because nothing has run.' : c.st === 'exited' ? 'You can still read the logs of a dead container. This is the first thing to do after a crash.' : 'Everything the main process prints is kept by Docker.')
  }
  const live = c.st === 'running' && c.wait === null
  const at = (id: St) => { const p = PLACES.find(x => x.id === id)!; return narrow ? p.phone : p.at }
  return <Stage title="Drive one container" hint="Every button works at any time. If Docker would refuse, you see why.">
    <div className="g2" style={{ marginBottom: 6 }}>
      <Pick label="How the app reacts to “please stop”" value={app} set={a => { setApp(a); set(EMPTY); setLog([]); setMsg('New app, clean start. No container exists yet.') }} items={(Object.keys(APPS) as App[]).map(k => [k, APPS[k][0]] as const)} />
      <Pick label="Remove it when it ends (--rm)" value={rm ? 'y' : 'n'} set={v => { setRm(v === 'y'); set(EMPTY); setLog([]); setMsg('New settings, clean start. No container exists yet.') }} items={[['n', 'No'], ['y', 'Yes']]} />
    </div>
    <p style={{ minHeight: narrow ? 108 : 54 }}>{APPS[app][1]}</p>
    <div className="flow" style={{ height: narrow ? 380 : 260 }}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>{WAYS.map(([a, b]) => <line key={a + b} x1={at(a)[0]} y1={at(a)[1]} x2={at(b)[0]} y2={at(b)[1]} vectorEffect="non-scaling-stroke" stroke="var(--line)" strokeWidth={3} />)}</svg>
      {PLACES.map(p => <div key={p.id} aria-current={p.id === c.st ? 'step' : undefined} className={`node k-${p.id === 'none' ? 'image' : p.id === 'exited' ? 'host' : 'box'}${p.id === c.st ? ' hot' : ' off'}`} style={{ left: at(p.id)[0] + '%', top: at(p.id)[1] + '%', width: narrow ? '39%' : undefined, opacity: p.id === c.st ? 1 : .75 }}><b>{p.name}</b><div>{p.about}</div></div>)}
      {WAYS.map(([a, b, t, k]) => <span key={t} className="chip quiet" style={{ left: at(a)[0] + (at(b)[0] - at(a)[0]) * k + '%', top: at(a)[1] + (at(b)[1] - at(a)[1]) * k + '%', maxWidth: 'none' }}>{t}</span>)}
    </div>
    <div className="g2" style={{ marginTop: 16 }}>
      <div {...top('box')}><b>Main process</b>
        <div style={{ minHeight: 92 }}>{c.wait !== null ? <>
          <div>SIGTERM sent. SIGKILL in <b className="mono">{Math.max(0, c.wait).toFixed(1)} s</b></div>
          <span className="meter" style={{ display: 'block', height: 14, margin: '8px 0' }}><i style={{ width: c.wait * 10 + '%', background: 'var(--sun)', transition: 'none' }} /></span>
          <span className="small">{app === 'listens' ? 'Finishing open requests…' : app === 'ignores' ? 'Still working as if nothing happened…' : 'The init passes the signal on…'}</span></>
          : <><div>{c.st === 'running' ? 'Alive, answering visitors' : c.st === 'paused' ? 'Frozen in the middle of its work' : c.st === 'exited' ? <>Ended with exit code <b className="mono">{c.code}</b></> : 'None'}</div>
            <div className="small" style={{ marginTop: 6 }}>In memory: {c.st === 'running' || c.st === 'paused' ? `${c.mem} ${c.mem === 1 ? 'visit' : 'visits'} counted` : 'nothing'}</div></>}</div></div>
      <div {...top('box')}><b>The container’s own files</b>
        <div className="cells" style={{ marginTop: 8, minHeight: 84, alignContent: 'start' }}>{c.st === 'none' ? <span className="small">No container, so no files.</span> : <><span className="cell alt">server.js (from the image)</span><AnimatePresence>{Array.from({ length: c.files }, (_, i) => <motion.span key={i} className="cell" initial={{ scale: .5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ y: 40, opacity: 0 }}>photo-{i + 1}.jpg</motion.span>)}</AnimatePresence></>}</div></div>
    </div>
    <p className="say" style={{ minHeight: narrow ? 162 : 82 }} aria-live="polite">{msg}</p>
    <Group name="Tell Docker">{['run', 'create', 'start', 'pause', 'unpause', 'stop', 'restart', 'kill', 'rm'].map(x => <Btn key={x} go={x === 'run'} onClick={() => cmd(x)}>{x}</Btn>)}</Group>
    <Group name="Look around">{['ps', 'ps -a', 'logs'].map(x => <Btn key={x} onClick={() => cmd(x)}>{x}</Btn>)}</Group>
    <Group name="Things that happen inside">
      <Btn disabled={!live || c.files > 5} onClick={() => { set({ ...c, files: c.files + 1, mem: c.mem + 1 }); setMsg(`A visitor uploaded photo-${c.files + 1}.jpg. The app wrote it to the container’s own disk space, and counted the visit in memory.`) }}>A visitor uploads a photo</Btn>
      <Btn disabled={!live} onClick={() => end(1, 'The app hit an error it did not handle.')}>The app crashes</Btn>
      <Btn disabled={!live} onClick={() => end(0, 'The main process finished its work.')}>The app finishes</Btn></Group>
    <div className="term" style={{ marginTop: 16 }}><div ref={out} className="out" role="log" aria-label="Terminal" tabIndex={0} style={{ height: 150 }}>{log.length ? log.map((l, i) => <div key={i} className={l.k === 'ok' ? '' : l.k}>{l.t}</div>) : 'The commands you use appear here.'}</div></div>
  </Stage>
}

const RUNS: [string, boolean, string][] = [
  ['docker run -d lamp-shop', true, 'The main process is a web server. It waits for requests and never ends by itself, so the container stays.'],
  ['docker run -d ubuntu', false, 'The main process is a shell, bash. In the background nobody can type to it, so it finds no input and ends. Exit code 0: nothing went wrong.'],
  ['docker run -it ubuntu', true, 'The same shell, but now -it connects your keyboard and screen. It lives until you type exit.'],
  ['docker run lamp-shop node -v', false, 'The words after the image name replace the start command. Node prints its version and is done. So is the container.'],
  ['docker run -d lamp-shop sh -c "node server.js &"', false, 'The & sends the server to the background. The main process, sh, then has nothing left to do and ends. When it goes, the kernel ends everything else in the container, the server too.'],
]
function Predict() {
  const [i, setI] = useState(0), [g, setG] = useState<Record<number, boolean>>({})
  const [c, lives, why] = RUNS[i], done = i in g
  return <Stage title="Will it still be running in a minute?" hint="Guess first.">
    <div className="code" style={{ margin: '0 0 14px' }}><pre tabIndex={0} style={{ whiteSpace: 'pre-wrap', minHeight: 78 }}>{c}</pre></div>
    <div className="row"><Btn disabled={done} onClick={() => setG({ ...g, [i]: true })}>Still running</Btn><Btn disabled={done} onClick={() => setG({ ...g, [i]: false })}>Already ended</Btn><Btn go={done} onClick={() => { if (i === RUNS.length - 1) { setI(0); setG({}) } else setI(i + 1) }}>{i === RUNS.length - 1 ? 'Start again' : 'Next command'}</Btn><span className="small">{i + 1} of {RUNS.length}</span></div>
    <p className="say" style={{ marginBottom: 0, minHeight: 110 }} aria-live="polite">{done && <><b>{g[i] === lives ? 'Right. ' : 'Not quite. '}It {lives ? 'keeps running' : 'ends almost at once'}.</b> {why}</>}</p>
  </Stage>
}
export const Lifecycle = () => <>
  <p>Think of a food truck at a festival. It is set up from a standard plan, it opens, it closes for the night, it opens again. When the festival is over, it is taken away. The plan stays in the drawer, and next year you build a new truck from it.</p>
  <p>The plan is the <b>image</b>. The truck is the <b>container</b>. One thing surprises nearly everyone: closing the truck is not the same as taking it away. A stopped container still exists, with every file it wrote.</p>
  <LifeLab />
  <p>Try this order: run, upload two photos, stop, start. The photos are still there. Now stop and rm, then run again. New container, no photos. Then switch the app to “Ignores” and press stop.</p>
  <h2>A container lives as long as its main process</h2>
  <p>A container is not a small computer that stays switched on. It is a wrapper around one main process, which has the number 1 inside the container (<b>PID 1</b>, process ID one). When that process ends, the container ends. It does not matter whether the process crashed or simply finished.</p>
  <Predict />
  <h2>What “stop” really does</h2>
  <p>Linux talks to processes with <b>signals</b>, which are tiny messages. <code>docker stop</code> uses two of them:</p>
  <ul><li><b>SIGTERM</b> means “please finish”. A program can catch it, complete the open requests, close the database connection and exit.</li>
    <li><b>SIGKILL</b> means “you are gone”. The program never sees it. The kernel just removes the process. Docker sends it if the app is still alive after 10 seconds, the default for Linux containers.</li></ul>
  <p>There is a trap here. Normally a program without a SIGTERM handler dies from SIGTERM. But Linux protects PID 1: it ignores a signal it has no handler for. So the same Node app that stops at once on your laptop can sit there for the full 10 seconds in a container. Two fixes: handle the signal, or add <Nb>--init</Nb> so that a tiny helper is PID 1 and your app is not.</p>
  <Code title="server.js: stop politely" src={`const server = app.listen(3000, '0.0.0.0')

process.on('SIGTERM', () => {
  server.close(async () => {      // stop taking new requests, finish the open ones
    await db.end()                // close the database connections
    process.exit(0)
  })
})

// In the Dockerfile, start Node directly, so it receives the signal:
//   CMD ["node", "server.js"]`} />
  <h2>Exit codes tell you how it ended</h2>
  <p>Every process leaves a number behind. Zero means fine. For a death by signal, the number is 128 plus the signal’s own number. SIGKILL is signal 9, so 137. SIGTERM is 15, so 143.</p>
  <Table head={['Code', 'What it means', 'What to do']} rows={[
    [<code>0</code>, 'Finished without an error', 'Fine for a job. For a web server, ask why it ended at all'],
    [<code>1</code>, 'The app failed with its own error', 'Read docker logs. Often a missing setting or a database that is not ready'],
    [<code>137</code>, 'Ended by SIGKILL', 'Docker stop ran out of patience, someone used docker kill, or it went over its memory limit'],
    [<code>143</code>, 'Ended by SIGTERM', 'Normal after a stop, but the app did not tidy up first'],
    [<><code>126</code>, <code>127</code></>, 'The start command could not be run, or was not found', 'Look for a typing error in CMD, or a missing program in the image'],
  ]} />
  <h2>The options you will use every day</h2>
  <Table head={['Option', 'What it does', 'Use it for']} rows={[
    [<code>-d</code>, 'Detached: runs in the background and gives your terminal back', 'Servers and databases'],
    [<code>-it</code>, 'Two flags. -i keeps the input open, -t gives a real terminal', 'A shell you want to type in'],
    [<code>--rm</code>, 'Removes the container when it ends, with its anonymous volumes', 'One-time jobs, quick tests'],
    [<Nb>--name shop</Nb>, 'A name you choose, instead of a random one', 'Anything you will talk to again'],
  ]} />
  <Code title="Commands" src={`docker run -d --name shop lamp-shop   # create and start, in the background
docker ps                             # running containers
docker ps -a                          # all of them, also the stopped ones
docker logs -f --tail 50 shop         # last 50 lines, then keep following
docker exec -it shop sh               # open a second process inside: a shell
docker inspect -f '{{.State.ExitCode}}' shop
docker stop -t 30 shop                # give it 30 seconds instead of 10
docker rm shop                        # delete it and its files
docker container prune                # delete ALL stopped containers`} />
  <p><code>docker exec</code> starts an extra process in a container that is already running. Leaving that shell does not stop the container, because the shell is not the main process. And if the container has already ended, exec cannot help you. Use <code>docker logs</code>.</p>
  <Note title="Run is not start">Each docker run makes a brand new container from the image. If you run, stop and run again, you have two containers, and your files are in the first one. To wake up the old one, use docker start. Look with docker ps -a now and then: many people find dozens of forgotten ones.</Note>
  <h2>Pets and cattle</h2>
  <p>People often say containers are “cattle, not pets”. A pet has a name, and when it is ill you nurse it. In a herd, one animal is replaced by another. Ana treats her shop container the second way. If it misbehaves, she does not log in and repair it. She removes it and runs a new one from the image.</p>
  <p>This works only if nothing important lives inside. A fix you make by hand in a running container is gone with the next <code>rm</code>. Put changes in the Dockerfile, and data in a volume, which is the next lesson. The comparison has a limit too: a database container can be replaced, but its data is very much a pet.</p>
  <Trade gain={['A fresh, known start every time: remove and run again', 'Stopped containers keep files and logs, so you can investigate a crash', 'Updating is simple: new image, new container']} cost={['Files inside vanish on rm, sometimes by surprise', 'Your app must handle SIGTERM, or each stop is slow and rough', 'Forgotten stopped containers use up disk space', 'Repairs by hand do not last, so every change needs a new image']} />
</>

/* ---------- 2. Volumes ---------- */
type VM = 'none' | 'bind' | 'named' | 'tmpfs'
type Ev = 'restart' | 'down' | 'downv'
const DB = `services:
  db:
    image: postgres:18
    environment:
      POSTGRES_PASSWORD: dev-only
      POSTGRES_DB: shop`
const VOL: Record<VM, { tab: string; place: string; where: string; k: string; yaml: string; keeps: Record<Ev, boolean> }> = {
  none: { tab: 'Nothing set', place: 'Anonymous volume 9f3c…', where: 'Postgres asks Docker for a volume by itself. It gets a random name that nobody remembers.', k: 'data', yaml: DB, keeps: { restart: true, down: false, downv: false } },
  bind: { tab: 'Bind mount', place: 'Your folder ./pgdata', where: 'A normal folder on your computer. Docker only shows it to the container.', k: 'host', yaml: DB + `
    volumes:
      - ./pgdata:/var/lib/postgresql`, keeps: { restart: true, down: true, downv: true } },
  named: { tab: 'Named volume', place: 'Volume lamp-shop_data', where: 'Storage that Docker looks after, under a name you chose.', k: 'data', yaml: DB + `
    volumes:
      - data:/var/lib/postgresql

volumes:
  data:`, keeps: { restart: true, down: true, downv: false } },
  tmpfs: { tab: 'tmpfs', place: 'Memory (RAM)', where: 'A folder that exists only in memory. It is never meant to be kept.', k: 'host', yaml: DB + `
    tmpfs:
      - /var/lib/postgresql`, keeps: { restart: false, down: false, downv: false } },
}
const EVS: [Ev, string, string][] = [['restart', 'docker compose restart', 'Stop, start'], ['down', 'docker compose down, then up -d', 'Remove, recreate'], ['downv', 'docker compose down -v, then up -d', 'Remove with -v']]
function SurviveLab() {
  const [m, setM] = useState<VM>('none'), v = VOL[m]
  const [orders, setOrders] = useState([1, 2, 3]), next = useRef(4)
  const [gen, setGen] = useState(1), [up, setUp] = useState(true), [lostVols, setLost] = useState(0)
  const [seen, setSeen] = useState<Record<string, boolean>>({})
  const [msg, setMsg] = useState('Three orders are in the database. Guess what survives, then press a button.')
  const { later, clear } = useLater()
  const pick = (x: VM) => { clear(); setM(x); setOrders([1, 2, 3]); next.current = 4; setGen(1); setUp(true); setLost(0); setMsg('A new database with three orders. Guess what survives, then press a button.') }
  const go = (e: Ev) => {
    const keep = v.keeps[e]
    setUp(false); setMsg(e === 'restart' ? 'Stopping the container…' : 'The container is being removed…')
    if (!keep) setOrders([])
    later(() => {
      setUp(true); if (e !== 'restart') setGen(gen + 1)
      setSeen(s => ({ ...s, [m + e]: true }))
      if (m === 'none' && e === 'down') setLost(lostVols + 1)
      setMsg(m === 'tmpfs' ? 'All orders are gone. A tmpfs is emptied as soon as the container stops, even without removing it.'
        : e === 'restart' ? 'All there. It is the same container with the same storage, so a restart loses nothing on disk.'
        : m === 'none' && e === 'down' ? 'The shop starts empty. The new container got a new anonymous volume. The old one, with your orders, is still on the disk under a random name, and nothing uses it.'
        : m === 'none' ? 'Gone for good. With -v the anonymous volume was deleted too.'
        : m === 'bind' ? `A new container, the same folder, all orders there. ${e === 'downv' ? 'Docker never deletes your own folder, not even with -v.' : 'The files were never inside the container.'}`
        : e === 'down' ? 'A new container, the same volume, all orders there. This is what you want for a database.' : 'Everything is gone. The -v means “and delete the volumes too”. Docker did not ask if you were sure.')
    }, 1100)
  }
  return <Stage title="What survives?" hint="One Postgres database, four ways to store its files.">
    <Tabs label="Storage" value={m} set={pick} items={(Object.keys(VOL) as VM[]).map(k => [k, VOL[k].tab] as const)} />
    <div className="g2" style={{ alignItems: 'start' }}>
      <div>
        <div style={{ height: 138 }}><AnimatePresence mode="wait" initial={false}>{up && <motion.div key={gen} {...top('box')} initial={{ y: -30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -30, opacity: 0 }} transition={{ duration: .3 }}>
          <b>Database container, number {gen}</b><div className="small">Postgres reads and writes at <code>/var/lib/postgresql</code></div><div>{orders.length ? `Sees ${orders.length} orders` : 'Sees an empty database'}</div></motion.div>}</AnimatePresence></div>
        <div aria-hidden style={{ height: 34, borderLeft: `4px ${up ? 'solid' : 'dashed'} var(--${v.k})`, marginLeft: 40, paddingLeft: 12 }} className="small">{up ? 'mounted' : 'not connected'}</div>
        <div {...top(v.k)}><b>{v.place}</b><div className="small" style={{ minHeight: 42 }}>{v.where}</div>
          <div className="cells" style={{ minHeight: 72, marginTop: 8, alignContent: 'start' }}><AnimatePresence>{orders.map(o => <motion.span key={o} className="cell" style={{ background: 'var(--k)' }} initial={{ scale: .5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ y: 30, opacity: 0 }}>order {o}</motion.span>)}</AnimatePresence>{!orders.length && <span className="small">Empty</span>}</div>
          <div className="small" style={{ minHeight: 21 }}>{lostVols > 0 && `Forgotten volumes on the disk: ${lostVols}`}</div></div>
      </div>
      <div className="code" style={{ margin: 0 }}><div className="bar"><span>compose.yaml</span></div><pre tabIndex={0} style={{ minHeight: 280 }}>{v.yaml}</pre></div>
    </div>
    <p className="say" style={{ minHeight: 84 }} aria-live="polite">{msg}</p>
    <div className="row"><Btn go disabled={!up || orders.length > 7} onClick={() => { setOrders([...orders, next.current]); setMsg(`Order ${next.current} was saved.`); next.current++ }}>Add an order</Btn>{EVS.map(([e, , t]) => <Btn key={e} disabled={!up || !orders.length} onClick={() => go(e)}>{t}</Btn>)}</div>
    <h3 style={{ margin: '24px 0 0' }}>What you have found out</h3>
    <div className="tw" style={{ margin: '6px 0 0' }}><table style={{ minWidth: 520 }}><thead><tr><th>Storage</th>{EVS.map(([e, c]) => <th key={e} style={{ font: '600 13px var(--code)' }}>{c}</th>)}</tr></thead>
      <tbody>{(Object.keys(VOL) as VM[]).map(k => <tr key={k}><td>{VOL[k].tab}</td>{EVS.map(([e]) => <td key={e}>{!seen[k + e] ? <span className="small">not tried</span> : VOL[k].keeps[e] ? <b className="good">Data kept</b> : <b className="bad">Data lost</b>}</td>)}</tr>)}</tbody></table></div>
  </Stage>
}

function LiveEdit() {
  const [bind, setBind] = useState(false), [text, setText] = useState('Lamps for every room'), [disk, setDisk] = useState('Lamps for every room'), [image, setImage] = useState('Lamps for every room')
  const [msg, setMsg] = useState('Change the title and save it.'), [busy, setBusy] = useState(false)
  const { later } = useLater(), inside = bind ? disk : image
  const save = () => { setDisk(text); setMsg(bind ? 'Saved. The container looks at the very same file, so its dev server noticed the change and reloaded.' : text === image ? 'Saved. Nothing is different from the image.' : 'Saved on your computer. The container does not see it: it has its own copy, made when the image was built.') }
  const build = () => { setBusy(true); setMsg('Building a new image, then replacing the container…'); later(() => { setImage(disk); setBusy(false); setMsg('The new image contains the new file, and a new container uses it. Correct, but slow if you do it after every edit.') }, 1500) }
  const file = (t: string, k: string, s: string, sub: string) => <div {...top(k)}><b>{t}</b><div className="small">{sub}</div><div className="mono" style={{ marginTop: 8, minHeight: 44, overflowWrap: 'anywhere' }}>{s}</div></div>
  return <Stage title="Edit on your computer, watch the container">
    <Tabs label="How the code gets in" value={bind ? 'b' : 'c'} set={x => { setBind(x === 'b'); setMsg(x === 'b' ? 'Your folder now covers the copy in the image. Change the title and save it.' : 'The container uses the copy inside the image. Change the title and save it.') }} items={[['c', 'Copied into the image'], ['b', 'Bind mount']]} />
    <form className="row" onSubmit={e => { e.preventDefault(); save() }}><label style={{ flex: '1 1 260px', fontWeight: 600, fontSize: 15 }}>Title in src/title.txt<input type="text" maxLength={40} value={text} onChange={e => setText(e.target.value)} /></label><Btn type="submit" go style={{ alignSelf: 'end' }}>Save the file</Btn><Btn disabled={busy || bind} onClick={build} style={{ alignSelf: 'end' }}>docker compose up -d --build</Btn></form>
    <div className="g2" style={{ marginTop: 16 }}>{file('Your computer', 'host', disk, './src/title.txt')}{file('The container', 'box', inside, bind ? '/app/src is your folder' : '/app/src came with the image')}</div>
    <p className="say" style={{ minHeight: 84, marginBottom: 0 }} aria-live="polite">{msg}</p>
  </Stage>
}
const VN: NodeDef[] = [{ id: 'a', x: 14, y: 20, name: 'db-1', kind: 'box' }, { id: 'b', x: 14, y: 80, name: 'db-2', kind: 'box' }, { id: 'v', x: 80, y: 50, name: 'Volume data', kind: 'data' }]
export const Volumes = () => <>
  <p>A hotel room is cleaned out after each guest. Whatever you leave in the drawer is gone. If something matters, you put it in the hotel safe or you take it home. The room is a container. The safe is a <b>volume</b>.</p>
  <p>You saw that files inside a container vanish with <code>docker rm</code>. That is good for the app, because every start is clean. It is a disaster for a database. So you connect a folder from outside the container to a path inside it. This is called a <b>mount</b>. The program writes to the path as usual, and the bytes land somewhere safer.</p>
  <SurviveLab />
  <h2>What happens underneath</h2>
  <p>A container sees one file tree. Most of it comes from the image, plus a thin writable layer on top. A mount puts another folder over one path in that tree. The program cannot tell the difference. Because the folder does not belong to the container, removing the container leaves it alone.</p>
  <ul><li><b>A mount covers what was there.</b> If the image has files at that path, a bind mount hides them. An empty volume behaves differently: Docker first copies the image’s files into it.</li>
    <li><b>Some images ask for a volume themselves.</b> Postgres does. That is why “Nothing set” above did not even warn you. The data went into an <b>anonymous volume</b>, and the next container got a new one.</li>
    <li><b>tmpfs</b> lives in memory. It is handy for scratch files, and for test databases that should be fast and forgetful. Under memory pressure, parts of it may still be written to swap on the disk.</li></ul>
  <Note title="Postgres 18 moved its folder">Older guides mount the volume at /var/lib/postgresql/data. For the postgres:18 image and later, mount it at /var/lib/postgresql. With the old path, the container may refuse to start, or the data lands in an anonymous volume instead. When you upgrade an old project, back up first, because a new major version cannot simply open the old files.</Note>
  <h2>Bind mounts make development pleasant</h2>
  <p>Ana wants to change a line and see it at once. With the code copied into the image, she must rebuild after every edit. With a bind mount, the container reads her own files.</p>
  <LiveEdit />
  <Code title="compose.yaml for development" src={`services:
  app:
    build: .
    command: npm run dev           # a dev server that reloads on changes
    volumes:
      - ./src:/app/src             # your code, live
      - ./config:/app/config:ro    # ro = read-only, the app cannot change it
    ports:
      - "127.0.0.1:8080:3000"`} />
  <h2>Which one, and when?</h2>
  <Table head={['', 'Named volume', 'Bind mount', 'tmpfs']} rows={[
    ['Best for', 'Databases, uploads, anything to keep', 'Source code in development, single config files', 'Scratch files, throwaway test databases'],
    ['Who looks after it', 'Docker', 'You', 'Nobody. It disappears'],
    ['On Windows and Mac', 'Fast: it is inside the Linux VM', 'Slower, if the files are on the Windows or Mac side', 'Fast'],
    ['Works on another machine', 'Yes, it needs no particular path', 'Only if the folder exists there', 'Yes'],
    ['Main risk', 'down -v deletes it', 'The container can change or delete your real files', 'Uses memory, and is empty after each stop'],
  ]} />
  <h2>On Windows: keep the project inside WSL</h2>
  <p>Docker Desktop on Windows runs Linux containers in a small Linux virtual machine. If your project is on <code>C:</code> or <code>H:</code>, every file read has to cross from Linux to Windows and back. For a <code>node_modules</code> folder with tens of thousands of small files, you feel it. Change notices may not arrive either, so live reload stays silent.</p>
  <p>The cure is to keep the project in the Linux file system, for example <code>~/projects/lamp-shop</code> inside your WSL distribution, and not under <code>/mnt/c</code>. Open it with your editor’s WSL support. Named volumes are already on the Linux side.</p>
  <h2>Permissions: “permission denied”</h2>
  <p>Linux checks user <b>numbers</b>, not names. If the app in the container runs as user 1000 and the mounted folder belongs to user 0 (root), it cannot write there. The reverse also hurts: a container that runs as root can leave files on a Linux machine that your own user cannot delete. For bind mounts, run the container with your own number. For volumes, prepare the folder in the Dockerfile with the right owner before the first use.</p>
  <Code title="Users and folders" src={{ 'Linux or WSL': `# run as yourself, so new files belong to you
docker run --rm --user "$(id -u):$(id -g)" -e HOME=/tmp -v "$PWD:/work" -w /work node:24-slim npm install`, Dockerfile: `# an empty named volume takes over this folder and its owner
RUN mkdir -p /app/uploads && chown node:node /app/uploads
USER node` }} />
  <h2>Two things that go wrong</h2>
  <Scenarios label="Volume problems" items={{
    two: { name: 'Two databases, one volume', title: 'Two databases must not share one volume', nodes: VN, phoneWidth: 36, wires: [['a', 'v'], ['b', 'v']], steps: [
      { say: 'One Postgres, one volume. It keeps part of the data in its own memory and assumes nobody else touches the files.', moves: [{ from: 'a', to: 'v', label: 'write page 7' }], show: { a: 'Page 7 in memory', b: '', v: 'Page 7, version 1' }, off: ['b'] },
      { say: 'Ana wants more speed and starts a second Postgres on the same volume. Docker allows it. A volume can be mounted many times.', moves: [{ from: 'v', to: 'b', label: 'read page 7' }], show: { b: 'Page 7 in memory' } },
      { say: 'Both change the same page, each from its own copy in memory.', moves: [{ from: 'a', to: 'v', label: 'version 2a' }, { from: 'b', to: 'v', label: 'version 2b', tone: 'bad' }], show: { a: 'Order 41 added', b: 'Order 42 added' } },
      { say: 'The last write wins and the other order is lost. Soon the index and the table no longer agree. Postgres has a lock file against this, but across containers you cannot rely on it.', show: { v: 'Damaged' }, hot: ['v'] },
      { say: 'The rule: one database, one volume. To share the work, use the database’s own replication, where each copy has its own volume.', moves: [{ from: 'a', to: 'v', label: 'the only writer' }], show: { b: 'Gets its own volume', v: 'Healthy' }, off: ['b'] }] },
    backup: { name: 'No backup', title: 'A volume is not a backup', nodes: [{ id: 'd', x: 14, y: 50, name: 'Database', kind: 'box' }, { id: 'v', x: 50, y: 50, name: 'Volume', kind: 'data' }, { id: 'f', x: 86, y: 50, name: 'Another place', kind: 'host' }], phoneWidth: 44, wires: [['d', 'v'], ['v', 'f']], steps: [
      { say: 'The volume survives a removed container. That protects you from one kind of accident only.', moves: [{ from: 'd', to: 'v', label: 'orders' }], show: { d: 'Running', v: '4,000 orders', f: 'Nothing' } },
      { say: 'It does not protect you from a wrong DELETE, a broken disk, or a tired “down -v”.', show: { v: 'Empty', d: 'Running, no data' }, moves: [{ from: 'd', to: 'v', label: 'DELETE', tone: 'bad' }], hot: ['v'] },
      { say: 'So let the database write a proper copy with its own tool, and store it somewhere else.', moves: [{ from: 'v', to: 'f', label: 'pg_dump' }], show: { v: '4,000 orders', d: 'Running', f: 'shop.dump' }, hot: ['f'] },
      { say: 'Then test it: restore the copy into an empty database once in a while. A backup you never restored is only a hope.', moves: [{ from: 'f', to: 'v', label: 'restore' }], show: { f: 'shop.dump, tested' } }] },
  }} />
  <Code title="Backups and housekeeping" src={`# a database: use its own tool, while it runs
docker compose exec db pg_dump -U postgres -Fc -f /tmp/shop.dump shop
docker compose cp db:/tmp/shop.dump ./shop.dump

# any volume: stop the app first, then pack the files
docker run --rm -v lamp-shop_data:/from:ro -v "\${PWD}:/to" alpine tar czf /to/shop_data.tgz -C /from .

docker volume ls                  # all volumes
docker volume ls -f dangling=true # volumes no container uses
docker volume prune               # deletes unused anonymous volumes. Add -a for named ones too`} />
  <Note title="One letter deletes the database">docker compose down removes the containers and keeps named volumes. docker compose down -v deletes the volumes as well, without a question. It is common in guides as a “clean start”. On a real server, read it as “delete the database”. If a volume must never go this way, create it yourself and mark it external: true.</Note>
  <Trade gain={['Containers stay throwaway while the data lives on', 'You can update Postgres to a new small version by swapping the container', 'Bind mounts give instant feedback in development']} cost={['Data now lives outside the image, so you must back it up yourself', 'Volumes are easy to forget and easy to delete', 'Bind mounts are slow across the Windows border', 'File owners and permissions become your problem']} />
</>

/* ---------- 3. Networking ---------- */
type Cfg = { url: string; host: string; cont: string; app: string; addr: string; other: string }
const START: Record<string, [string, Cfg]> = {
  ok: ['A working setup', { url: '8080', host: '8080', cont: '3000', app: '3000', addr: '0.0.0.0', other: 'n' }],
  a: ['Broken 1', { url: '8080', host: '8080', cont: '3000', app: '3000', addr: '127.0.0.1', other: 'n' }],
  b: ['Broken 2', { url: '8080', host: '8080', cont: '8080', app: '3000', addr: '0.0.0.0', other: 'n' }],
  c: ['Broken 3', { url: '3000', host: '8080', cont: '3000', app: '3000', addr: '0.0.0.0', other: 'n' }],
  d: ['Broken 4', { url: '8080', host: '8080', cont: '3000', app: '3000', addr: '0.0.0.0', other: 'y' }],
}
type Res = { stop: number; ok: boolean; sees: string; why: ReactNode; checks: (boolean | null)[] }
function send(c: Cfg): Res {
  const taken = c.other === 'y' && c.host === '8080', toBlog = c.other === 'y' && c.url === '8080'
  const start = !taken
  if (toBlog) return { stop: 1, ok: false, sees: 'Ana’s blog, not the shop', checks: [start, false, null, null], why: taken ? <>The blog container took port 8080 first. Two programs cannot own the same port on one machine, so Docker refused to start the shop: <code>port is already allocated</code>. The request went to the blog. Give the shop another host port, and open that one.</> : <>Port 8080 belongs to the blog. The shop is fine, but its door on your computer is {c.host}. Open that one.</> }
  if (!start) return { stop: 1, ok: false, sees: 'Connection refused', checks: [false, null, null, null], why: <>The shop container did not start, because the blog already owns host port 8080. Nothing answers on {c.url}. Choose another host port for the shop.</> }
  if (c.url !== c.host) return { stop: 1, ok: false, sees: 'Connection refused', checks: [true, false, null, null], why: <>Nothing on your computer listens on port {c.url}. The published door is <b>{c.host}</b>, the number on the left of <code>-p {c.host}:{c.cont}</code>. {c.url === c.cont && 'The number on the right exists only inside the container. '}Type the left number in the browser.</> }
  if (c.cont !== c.app) return { stop: 2, ok: false, sees: 'Connection reset, or an empty reply', checks: [true, true, false, null], why: <>Docker carried the request into the container, to port {c.cont}. Nobody listens there. The app listens on {c.app}. The number on the right of <code>-p</code> must be the app’s own port.</> }
  if (c.addr === '127.0.0.1') return { stop: 2, ok: false, sees: 'Connection reset, or an empty reply', checks: [true, true, true, false], why: <>So close. The port is right, but the app only accepts visitors from <code>127.0.0.1</code>, which means “from inside this same container”. Docker’s request comes in through the container’s network card, so it is turned away. Listen on <code>0.0.0.0</code>, meaning every address.</> }
  return { stop: 3, ok: true, sees: 'The lamp shop', checks: [true, true, true, true], why: <>It arrived. The browser asked for port {c.host} on your computer, Docker forwarded it to port {c.cont} in the container, and the app was listening there on every address.</> }
}
const CHECKS = ['The shop container starts', 'The browser knocks on the right host port', 'The container port is the app’s port', 'The app accepts visitors from outside']
function PortLab() {
  const [id, setId] = useState('ok'), [c, setC] = useState(START.ok[1]), [r, setR] = useState<Res | null>(null), [n, setN] = useState(0)
  const narrow = useNarrow(), still = useReducedMotion()
  const chg = (k: keyof Cfg) => (v: string) => { setC({ ...c, [k]: v }); setR(null) }
  const PX = narrow ? [9, 36, 66, 90] : [11, 38, 66, 89], pos = (i: number) => narrow ? { left: '50%', top: PX[i] + '%' } : { left: PX[i] + '%', top: '50%' }
  const path = Array.from({ length: (r?.stop ?? 0) + 1 }, (_, i) => PX[i] - (i && i === r?.stop ? (narrow ? 7.5 : 10) : 0) + '%'), P = (...x: string[]) => x.map(v => [v, v] as const)
  const node = (i: number, k: string, name: string, text: ReactNode) => <div className={`node k-${k}${r && r.stop === i && !r.ok ? ' hot' : ''}`} style={{ ...pos(i), width: narrow ? '62%' : undefined }}><b>{name}</b><div>{text}</div></div>
  return <Stage title="Get the request to the app" hint="Four setups are broken. Send a request, read where it stops, and repair it.">
    <Tabs label="Setup" value={id} set={x => { setId(x); setC(START[x][1]); setR(null) }} items={Object.keys(START).map(k => [k, START[k][0]] as const)} />
    <div className="g3">
      <Pick label="You open localhost:" value={c.url} set={chg('url')} items={P('8080', '3000', '5000')} />
      <Pick label="Host port (left of -p)" value={c.host} set={chg('host')} items={P('8080', '3000', '5000')} />
      <Pick label="Container port (right of -p)" value={c.cont} set={chg('cont')} items={P('3000', '8080')} />
      <Pick label="The app listens on port" value={c.app} set={chg('app')} items={P('3000', '8080')} />
      <Pick label="The app listens on address" value={c.addr} set={chg('addr')} items={P('0.0.0.0', '127.0.0.1')} />
      <Pick label="A blog already uses 8080" value={c.other} set={chg('other')} items={[['n', 'No'], ['y', 'Yes']]} />
    </div>
    <div className="code" style={{ margin: '6px 0 14px' }}><pre tabIndex={0} style={{ whiteSpace: 'pre-wrap' }}>{`docker run -d -p ${c.host}:${c.cont} lamp-shop\n`}<span className="cm">{`server.listen(${c.app}, '${c.addr}')   // inside the app`}</span></pre></div>
    <div className="flow" style={{ height: narrow ? 430 : 190 }}>
      <div aria-hidden style={{ position: 'absolute', border: '3px dashed var(--box)', borderRadius: 16, ...(narrow ? { left: '6%', right: '6%', top: '49%', bottom: 0 } : { left: '54%', right: 0, top: 0, bottom: 0 }) }}><span className="small" style={{ position: 'absolute', right: 12, top: 5 }}>the container</span></div>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden><line {...(narrow ? { x1: 50, x2: 50, y1: PX[0], y2: PX[3] } : { y1: 50, y2: 50, x1: PX[0], x2: PX[3] })} stroke="var(--line)" strokeWidth={3} vectorEffect="non-scaling-stroke" /></svg>
      {node(0, 'user', 'Browser', `localhost:${c.url}`)}
      {node(1, 'host', 'Your computer', c.other === 'y' ? c.host === '8080' ? '8080: the blog' : `${c.host}: shop, 8080: blog` : `Port ${c.host} is open`)}
      {node(2, 'box', 'Container port', `${c.cont}, on its own network card`)}
      {node(3, 'box', 'Shop app', `${c.addr}:${c.app}`)}
      {r && !still && <motion.i key={n} className="dot k-user" style={{ zIndex: 3, width: 20, height: 20, margin: -10, background: r.ok ? 'var(--data)' : 'var(--bad)' }} initial={pos(0)} animate={narrow ? { left: '50%', top: path } : { left: path, top: '50%' }} transition={{ duration: .45 * path.length, ease: 'easeInOut' }} />}
    </div>
    <div className="row" style={{ marginTop: 14 }}><Btn go onClick={() => { setR(send(c)); setN(n + 1) }}>Send a request</Btn>{r && <span>The browser shows: <b className={r.ok ? 'good' : 'bad'}>{r.sees}</b></span>}</div>
    <div className="g2" style={{ marginTop: 14 }}>
      <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>{CHECKS.map((t, i) => { const s = r?.checks[i]; return <li key={t} style={{ display: 'flex' }}><b className={s ? 'good' : s === false ? 'bad' : 'small'} style={{ flex: '0 0 26px' }}>{s ? '✓' : s === false ? '×' : '?'}</b><span>{t}{s === false && <b>: stopped here</b>}</span></li> })}</ul>
      <p style={{ minHeight: narrow ? 210 : 160, margin: 0 }} aria-live="polite">{r ? r.why : 'Nothing sent yet. Where do you think it will stop?'}</p></div>
  </Stage>
}

const NN: NodeDef[] = [{ id: 'a', x: 13, y: 74, name: 'shop', kind: 'box' }, { id: 'n', x: 50, y: 20, name: 'Docker DNS', kind: 'host' }, { id: 'd', x: 87, y: 74, name: 'db', kind: 'box' }]
const NW: [string, string][] = [['a', 'n'], ['a', 'd']]
export const Network = () => <>
  <p>A big office has one street address and many rooms. Each room has its own phone, and room phones may all have the number 3000 without any trouble. To reach a room from outside, the reception must connect you: “calls to line 8080 go to room 12, phone 3000”.</p>
  <p>Your computer is the building. Each container is a room with its <b>own network</b>: its own address and its own set of ports. A <b>port</b> is just a number that says which program on that address should get the message. By default, nothing from outside is connected. The option <code>-p 8080:3000</code> is the reception rule: host port 8080 goes to container port 3000. The outside is always on the left.</p>
  <PortLab />
  <h2>The three questions when “it does not load”</h2>
  <p>Look at the error you get, because it tells you how far you came. “Connection refused” usually means nothing answers on that host port. “Connection reset” or an empty reply usually means Docker took the call, but nobody picked up inside.</p>
  <Table head={['Question', 'How to check', 'Typical repair']} rows={[
    ['Is it running, and which ports are published?', <code>docker ps</code>, 'Read the PORTS column. No arrow there means no -p'],
    ['What does the app say it listens on?', <code>docker logs shop</code>, 'Make it 0.0.0.0, not localhost or 127.0.0.1'],
    ['Who else owns this host port?', <><code>docker ps</code>, or on Windows <code>netstat -ano | findstr :8080</code></>, 'Pick another left number, such as -p 8081:3000'],
  ]} />
  <Note title="127.0.0.1 inside is not your computer">Many development servers listen on localhost only. That is a safe default on your laptop, but in a container it means nobody outside can get in. Look for a host setting. For Vite it is <Nb>npm run dev -- --host 0.0.0.0</Nb>. And remember that EXPOSE in a Dockerfile is only a note for the reader. It opens nothing.</Note>
  <h2>Containers talking to each other</h2>
  <p>Ana’s shop must reach Postgres. Both are containers. For this you need no published ports at all, only a shared network. Docker’s <b>bridge network</b> is like a small switch inside the machine, with the containers plugged into it.</p>
  <Scenarios label="Container to container" items={{
    own: { name: 'Your own network', title: 'A network you created: names work', nodes: NN, phoneWidth: 38, wires: NW, steps: [
      { say: <>Ana created a network called shop-net and started both containers on it. The app wants to reach <code>db:5432</code>.</>, show: { a: 'Wants db:5432', n: 'Knows all names', d: 'Listens on 5432' } },
      { say: 'It asks for the address behind the name. Docker runs a small name service (DNS) in each network you create.', moves: [{ from: 'a', to: 'n', label: 'who is db?' }], hot: ['n'] },
      { say: 'The container’s name is its address in the book. If the database is replaced and gets a new IP address, the name still works.', moves: [{ from: 'n', to: 'a', label: '172.18.0.3' }] },
      { say: 'Now they talk directly, on the container’s own port, 5432. No -p was needed, so nobody outside can reach the database.', moves: [{ from: 'a', to: 'd', label: 'db:5432' }], show: { a: 'Connected', d: 'Connected' } }] },
    def: { name: 'Default network', title: 'The default network: no names', nodes: NN, phoneWidth: 38, wires: NW, steps: [
      { say: 'This time Ana just used docker run, without --network. Both containers land on the default bridge.', show: { a: 'Wants db:5432', n: 'No names here', d: 'Listens on 5432' } },
      { say: 'The app asks for db and gets no answer. The default bridge has no name service for containers.', moves: [{ from: 'n', to: 'a', label: 'not found', tone: 'bad' }], show: { a: 'getaddrinfo ENOTFOUND db' }, hot: ['a'] },
      { say: 'The raw IP address would work. But it can change each time the container starts, so it is a bad thing to write in a config file.', moves: [{ from: 'a', to: 'd', label: '172.17.0.3', tone: 'quiet' }], show: { a: 'Works today' } },
      { say: 'All containers without a network share this one, also those from other projects. So make one network per project. Docker Compose does it for you.', hot: ['n'], show: { n: 'Shared by everyone' } }] },
    local: { name: 'The localhost trap', title: 'localhost means “me”, not “my computer”', nodes: NN, phoneWidth: 38, wires: NW, steps: [
      { say: <>On her laptop, without Docker, the setting was <code>localhost:5432</code> and it worked. Ana copies it into the container.</>, show: { a: 'Wants localhost:5432', n: 'Not asked', d: 'Listens on 5432' } },
      { say: 'Every container has its own localhost. The app is calling its own container, and there is no Postgres in there.', show: { a: 'ECONNREFUSED 127.0.0.1:5432' }, hot: ['a'], off: ['n', 'd'] },
      { say: 'The repair is one word: use the other container’s name.', moves: [{ from: 'a', to: 'd', label: 'db:5432' }], show: { a: 'Wants db:5432', d: 'Connected' } }] },
    host: { name: 'Reaching your computer', title: 'From a container to a program on your computer', nodes: [{ id: 'a', x: 14, y: 50, name: 'shop', kind: 'box' }, { id: 'g', x: 50, y: 50, name: 'Way out', kind: 'host' }, { id: 'p', x: 86, y: 50, name: 'Your computer', kind: 'host' }], phoneWidth: 44, wires: [['a', 'g'], ['g', 'p']], steps: [
      { say: 'Sometimes the other program is not in a container. Ana’s mail tester runs on Windows itself, on port 1025.', show: { a: 'Needs the mail tester', g: '', p: 'Mail tester on 1025' } },
      { say: 'localhost would again mean the container itself.', show: { a: 'localhost:1025 refused' }, hot: ['a'], off: ['g', 'p'] },
      { say: <>Docker Desktop offers a special name for this: <code>host.docker.internal</code>.</>, moves: [{ from: 'a', to: 'g', label: ':1025', phoneAt: .5 }], show: { a: 'Asks for the host', g: 'host.docker.internal' }, hot: ['g'] },
      { say: 'It leads to your computer. On a plain Linux server the name does not exist until you add it, with --add-host=host.docker.internal:host-gateway.', moves: [{ from: 'g', to: 'p', label: ':1025' }], show: { a: 'Connected', p: 'New mail' } }] },
  }} />
  <Code title="Two containers, one network" src={{ 'docker run': `docker network create shop-net
docker run -d --name db --network shop-net -e POSTGRES_PASSWORD=dev-only postgres:18
docker run -d --name shop --network shop-net -p 127.0.0.1:8080:3000 \\
  -e DATABASE_URL=postgres://postgres:dev-only@db:5432/postgres lamp-shop
docker network inspect shop-net   # who is connected, and with which address`, 'compose.yaml': `# Compose creates a network for the project. Service names are the host names.
services:
  shop:
    image: lamp-shop
    ports:
      - "127.0.0.1:8080:3000"
    environment:
      DATABASE_URL: postgres://postgres:dev-only@db:5432/postgres
  db:
    image: postgres:18            # no ports: only the shop can reach it
    environment:
      POSTGRES_PASSWORD: dev-only` }} />
  <p>In PowerShell, write each command on one line. The backslash at the end of a line is for Linux and Mac shells.</p>
  <h2>Who can knock on the door?</h2>
  <Table head={['You write', 'Who can connect', 'Use it for']} rows={[
    ['No -p', 'Only containers on the same network (and, on Linux, the machine itself)', 'Databases, caches, internal services'],
    [<Nb>-p 127.0.0.1:8080:3000</Nb>, 'Only programs on your computer', 'Development, or behind a web server on the same machine'],
    [<Nb>-p 8080:3000</Nb>, 'Anyone who can reach your machine: the café Wi-Fi, or the whole internet for a server', 'Things that are meant to be public'],
  ]} />
  <Note title="On a Linux server, your firewall may not help">ufw is a popular firewall tool on Ubuntu. Docker writes its own network rules, and traffic to a published port is redirected before ufw’s rules see it. So “ufw deny 5432” does not close a database started with -p 5432:5432. Do not publish it, or publish it on 127.0.0.1 only. A firewall outside the machine, from your cloud provider, still works.</Note>
  <Trade gain={['Many containers can use the same inside port without a fight', 'Services find each other by name', 'Private by default: nothing is open until you publish it']} cost={['Two port numbers to keep apart, and localhost has a new meaning', 'More places where a request can stop', 'A short -p opens the port to everyone, past ufw on Linux', 'A little extra work per packet. It rarely matters for web apps']} />
</>

/* ---------- 4. Settings, secrets, limits ---------- */
type Env = 'dev' | 'test' | 'prod'
const ENVS: Record<Env, { name: string; v: Record<string, string> }> = {
  dev: { name: 'Ana’s laptop', v: { DATABASE_URL: 'postgres://db/shop_dev', PAYMENTS: 'fake', LOG_LEVEL: 'debug' } },
  test: { name: 'Test server', v: { DATABASE_URL: 'postgres://db/shop_test', PAYMENTS: 'sandbox', LOG_LEVEL: 'info' } },
  prod: { name: 'Real shop', v: { DATABASE_URL: 'postgres://db.internal/shop', PAYMENTS: 'live', LOG_LEVEL: 'warn' } },
}
const PAY: Record<string, string> = { fake: 'Payments are pretend. No money moves.', sandbox: 'Payments go to the test system of the bank.', live: 'Real cards, real money.' }
function EnvLab() {
  const [place, setPlace] = useState<Env>('dev'), [noDb, setNoDb] = useState(false)
  const [run, setRun] = useState<Record<string, string> | null>(null), [gen, setGen] = useState(0)
  const [msg, setMsg] = useState('Choose a place, then start the shop with these settings.')
  const file = Object.fromEntries(Object.entries(ENVS[place].v).filter(([k]) => !(noDb && k === 'DATABASE_URL')))
  const crashed = run && !run.DATABASE_URL, stale = run && JSON.stringify(run) !== JSON.stringify(file)
  const up = () => { if (run && !stale) return setMsg('Nothing changed in the settings, so Compose leaves the container alone.'); setRun(file); setGen(gen + 1); setMsg(file.DATABASE_URL ? `${run ? 'The settings changed, so Compose removed the old container and made a new one.' : 'A container was created with these settings.'} The image is the same as everywhere else.` : 'The app checked its settings at the start, found no DATABASE_URL and stopped with exit code 1. Good: a loud failure now is better than a strange one tonight.') }
  const restart = () => setMsg(stale ? 'The same container started again, with its old settings. Environment variables are fixed when the container is created. Use docker compose up -d.' : 'The same container started again, with the same settings.')
  return <Stage title="One image, three places" hint="Switch the place while the shop is running, then try restart and up.">
    <Tabs label="Place" value={place} set={x => { setPlace(x); setMsg(run ? 'You changed the settings file. The running container has not noticed.' : 'Now start the shop with these settings.') }} items={(Object.keys(ENVS) as Env[]).map(k => [k, ENVS[k].name] as const)} />
    <div className="g3">
      <div {...top('image')}><b>Image</b><div className="mono" style={{ marginTop: 8 }}>lamp-shop:1.4</div><div className="small">sha256:3fa9c1…</div><p className="small" style={{ marginTop: 10 }}>Built once. The same bytes in all three places.</p></div>
      <div {...top('host')}><b>Settings file</b><div style={{ marginTop: 8, minHeight: 142 }}>{Object.entries(file).map(([k, v]) => <div key={k} className="mono" style={{ fontSize: 13, overflowWrap: 'anywhere', marginBottom: 5 }}><b>{k}</b>={v}</div>)}</div>
        <label className="small"><input type="checkbox" checked={noDb} onChange={e => { setNoDb(e.target.checked); setMsg('You changed the settings file. Nothing happens until you apply it.') }} /> Forget DATABASE_URL</label></div>
      <motion.div key={gen} initial={gen ? { y: -20, opacity: 0 } : false} animate={{ y: 0, opacity: 1 }} {...top('box')}><b>Container {gen || ''}</b><div style={{ marginTop: 8, minHeight: 142 }}>{!run ? 'Not created yet.' : crashed ? <><b className="bad">Exited (1)</b><div className="mono" style={{ fontSize: 13, marginTop: 6 }}>DATABASE_URL is missing</div></> : <>
        <div>Database: <span className="mono">{run.DATABASE_URL.split('/').pop()}</span></div><div>{PAY[run.PAYMENTS]}</div><div>Logs: {run.LOG_LEVEL === 'debug' ? 'every detail' : run.LOG_LEVEL === 'info' ? 'the main events' : 'only problems'}</div></>}</div><b className="small" style={{ visibility: stale ? 'visible' : 'hidden', color: 'var(--ink)' }}>Uses older settings than the file</b></motion.div>
    </div>
    <p className="say" style={{ minHeight: 84 }} aria-live="polite">{msg}</p>
    <div className="row"><Btn go onClick={up}>docker compose up -d</Btn><Btn disabled={!run} onClick={restart}>docker compose restart</Btn></div>
  </Stage>
}

type Way = 'image' | 'env' | 'file'
const WAY: Record<Way, [string, string]> = { image: ['Written in the image', 'ENV DB_PASSWORD=lamp-9-secret   # in the Dockerfile'], env: ['Environment variable', 'docker run -e DB_PASSWORD=lamp-9-secret lamp-shop'], file: ['Secret file', 'cat /run/secrets/db_password    # only this one file'] }
const LOOK: { id: string; name: string; r: Record<Way, [boolean, string]> }[] = [
  { id: 'pull', name: 'Someone downloads the image', r: { image: [true, 'docker history shows the line, password included. Deleting it in a later layer does not help: the old layer is still in the image.'], env: [false, 'The image holds no password. It was given when the container started.'], file: [false, 'The image holds no password.'] } },
  { id: 'inspect', name: 'docker inspect', r: { image: [true, '"Env": ["DB_PASSWORD=lamp-9-secret"]. It stands there in plain text.'], env: [true, '"Env": ["DB_PASSWORD=lamp-9-secret"]. It stands there in plain text.'], file: [false, 'You see that a file is mounted at /run/secrets/db_password, but not what is in it.'] } },
  { id: 'crash', name: 'A crash report prints all settings', r: { image: [true, 'Error tools often attach every environment variable. Now the password sits in your logs, and perhaps with another company.'], env: [true, 'Error tools often attach every environment variable. Now the password sits in your logs, and perhaps with another company.'], file: [false, 'The report contains DB_PASSWORD_FILE=/run/secrets/db_password. Only a path.'] } },
  { id: 'exec', name: 'Someone may run docker commands', r: { image: [true, 'docker exec shows it at once.'], env: [true, 'docker exec shop env shows it at once.'], file: [true, 'docker exec shop cat /run/secrets/db_password prints it. Whoever controls Docker controls everything in it. No method protects you here.'] } },
]
function SecretLab() {
  const [w, setW] = useState<Way>('env'), [t, setT] = useState<string | null>(null), [seen, setSeen] = useState<Record<string, boolean>>({})
  const hit = LOOK.find(l => l.id === t)?.r[w]
  return <Stage title="Can they read the password?" hint="Choose where the password lives, then try to find it.">
    <Tabs label="Where the password lives" value={w} set={x => { setW(x); setT(null) }} items={(Object.keys(WAY) as Way[]).map(k => [k, WAY[k][0]] as const)} />
    <div className="code" style={{ margin: '0 0 14px' }}><pre tabIndex={0} style={{ whiteSpace: 'pre-wrap', minHeight: 78 }}>{WAY[w][1]}</pre></div>
    <div className="row">{LOOK.map(l => <Btn key={l.id} aria-pressed={t === l.id} onClick={() => { setT(l.id); setSeen({ ...seen, [w + l.id]: true }) }}>{l.name}</Btn>)}</div>
    <p className="say" style={{ minHeight: 110 }} aria-live="polite">{hit ? <><b className={hit[0] ? 'bad' : 'good'}>{hit[0] ? 'Found. ' : 'Not found. '}</b>{hit[1]}</> : 'Pick one of the four.'}</p>
    <div className="tw" style={{ margin: 0 }}><table style={{ minWidth: 560 }}><thead><tr><th>Password lives in</th>{LOOK.map(l => <th key={l.id} style={{ fontSize: 14 }}>{l.name}</th>)}</tr></thead><tbody>{(Object.keys(WAY) as Way[]).map(k => <tr key={k}><td>{WAY[k][0]}</td>{LOOK.map(l => <td key={l.id}>{!seen[k + l.id] ? <span className="small">not tried</span> : l.r[k][0] ? <b className="bad">Found</b> : <b className="good">Hidden</b>}</td>)}</tr>)}</tbody></table></div>
  </Stage>
}

const CPUS = 4, RAM = 8, WORK = 60
/** Fair split of the CPUs: nobody gets more than they ask for, the rest is shared equally. */
const split = (a: number, b: number): [number, number] => a + b <= CPUS ? [a, b] : a < CPUS / 2 ? [a, CPUS - a] : b < CPUS / 2 ? [CPUS - b, b] : [CPUS / 2, CPUS / 2]
type Run = 'idle' | 'run' | 'done' | 'limit' | 'host'
function LimitLab() {
  const [want, setWant] = useState(3), [cpu, setCpu] = useState(4), [ml, setMl] = useState('none'), [cl, setCl] = useState('none')
  const [st, setSt] = useState<Run>('idle'), [mem, setMem] = useState(0), [work, setWork] = useState(0), [t, setT] = useState(0)
  const on = st === 'run', ask = on ? Math.min(cpu, cl === 'none' ? CPUS : +cl) : 0, [shop, job] = split(3, ask)
  const ms = Math.round(60 * 3 / shop), free = RAM - 2
  const reset = () => { setSt('idle'); setMem(0); setWork(0); setT(0) }
  useTick(() => {
    const m = Math.min(want, mem + want / 14); setT(t + 1)
    if (ml !== 'none' && m > +ml) { setMem(0); return setSt('limit') }
    if (m > free) { setMem(0); return setSt('host') }
    setMem(m); const w = work + job; setWork(Math.min(WORK, w))
    if (w >= WORK) { setSt('done'); setMem(0) }
  }, 200, on)
  const say: Record<Run, string> = {
    idle: 'The shop is busy and uses 3 of the 4 CPUs. Now start the report job next to it, with no limits, and watch the shop’s answer time.',
    run: ms > 60 ? `Both want more CPU than the machine has. The kernel shares it, so the shop gets ${shop} instead of 3, and visitors wait longer.` : 'The job runs inside its limit. The shop still gets all the CPU it asks for.',
    done: `The report finished after ${t} pretend seconds, with exit code 0. ${cl !== 'none' && +cl < cpu ? 'The CPU limit made it slower. Nothing was killed.' : 'Try again with a CPU limit of 1 and compare the time.'}`,
    limit: `The job wanted more than ${ml} GB, its memory limit. The kernel killed it: exit code 137. The shop did not notice.`,
    host: 'No limit, so the job kept taking until the whole machine ran out of memory. The kernel had to kill something. Here it chose the biggest process, the job. On another day it can be your database.',
  }
  const bar = (name: string, parts: [string, number, string][], max: number, unit: string) => <div style={{ marginBottom: 14 }}><div className="row" style={{ justifyContent: 'space-between' }}><b>{name}</b><span className="small">{parts.reduce((s, p) => s + p[1], 0).toFixed(1)} of {max} {unit}</span></div>
    <div style={{ display: 'flex', height: 38, background: 'var(--line)', borderRadius: 8, overflow: 'hidden', marginTop: 4 }}>{parts.map(([n, v, k]) => <div key={n} style={{ width: v / max * 100 + '%', background: `var(--${k})`, color: 'var(--on)', transition: 'width .2s linear', borderRight: v ? '2px solid var(--panel)' : 0 }} />)}</div>
    <div className="row small" style={{ gap: '2px 16px', marginTop: 6 }}>{parts.map(([n, v, k]) => <span key={n}><i aria-hidden style={{ display: 'inline-block', width: 12, height: 12, borderRadius: 3, background: `var(--${k})`, marginRight: 6 }} />{n} {v.toFixed(1)}</span>)}</div></div>
  const free1 = (f: () => void) => { f(); reset() }
  return <Stage title="A noisy neighbour" hint="A simple model: one machine with 4 CPUs and 8 GB of memory. Numbers are for learning, not measured.">
    <div className="row" style={{ gap: 24, alignItems: 'start' }}><Slider label="Memory the report job wants" value={want} set={v => free1(() => setWant(v))} min={1} max={10} show={want + ' GB'} /><Slider label="CPUs the report job wants" value={cpu} set={v => free1(() => setCpu(v))} min={1} max={4} show={cpu + (cpu > 1 ? ' CPUs' : ' CPU')} /></div>
    <div className="g2" style={{ marginTop: 14 }}><Pick label="Memory limit for the job" value={ml} set={v => free1(() => setMl(v))} items={[['none', 'None'], ['2', '2 GB'], ['4', '4 GB']]} /><Pick label="CPU limit for the job" value={cl} set={v => free1(() => setCl(v))} items={[['none', 'None'], ['1', '1 CPU'], ['2', '2 CPUs']]} /></div>
    <div className="code" style={{ margin: '4px 0 16px' }}><pre tabIndex={0} style={{ whiteSpace: 'pre-wrap', minHeight: 78 }}>{`docker run -d${ml === 'none' ? '' : ` --memory ${ml}g --memory-swap ${ml}g`}${cl === 'none' ? '' : ` --cpus ${cl}`} report-job`}</pre></div>
    <div className="panel">{bar('CPU', [['Shop', shop, 'box'], ['Report job', job, 'image']], CPUS, 'CPUs')}{bar('Memory', [['System', 1, 'host'], ['Shop', 1, 'box'], ['Report job', mem, 'image']], RAM, 'GB')}</div>
    <div className="g3" style={{ marginTop: 14 }}>
      <div className="panel"><span className="small">A shop page takes</span><div className={'big' + (ms > 60 ? ' bad' : '')}>{ms} ms</div></div>
      <div className="panel"><span className="small">Report job</span><div className="big">{st === 'idle' ? 'Not started' : on ? Math.round(work / WORK * 100) + '%' : st === 'done' ? 'Exited (0)' : 'Exited (137)'}</div></div>
      <div className="panel"><span className="small">Pretend seconds</span><div className="big">{t}</div></div></div>
    <p className="say" style={{ minHeight: 110 }} aria-live="polite">{say[st]}</p>
    <div className="row"><Btn go disabled={on} onClick={() => { reset(); setSt('run') }}>Start the report job</Btn><Btn disabled={st === 'idle'} onClick={reset}>Clear</Btn></div>
  </Stage>
}
export const Settings = () => <>
  <p>A coffee machine is the same model in every office. What differs is the water tank, the price on the button and the language on the screen. Nobody builds a new machine for each office. They change the settings on the spot.</p>
  <p>Treat your image the same way. Build it once, test that exact image, and send the same one to the real shop. Everything that differs from place to place comes in from outside when the container starts. The usual way is <b>environment variables</b>: named pieces of text that a program receives at its start.</p>
  <EnvLab />
  <p>Why not build a “prod image” and a “test image”? Because then you never tested what you shipped. A second build, a week later, may contain a newer library. With one image, the only difference is a short list that you can read.</p>
  <Code title="One image, settings from outside" src={{ 'compose.yaml': `services:
  shop:
    image: lamp-shop:1.4
    env_file: .env.\${PLACE:-dev}      # .env.dev, unless PLACE says otherwise
    environment:
      CURRENCY: USD                   # the same everywhere. Wins over the same name in env_file`, 'docker run': `docker run -d --env-file .env.dev -e CURRENCY=USD --name shop lamp-shop:1.4
docker exec shop env                  # what did the container really get?`, 'config.js': `// check once at the start, and fail with a clear message
const need = ['DATABASE_URL', 'PAYMENTS']
const missing = need.filter(k => !process.env[k])
if (missing.length) {
  console.error('Missing settings: ' + missing.join(', '))
  process.exit(1)
}` }} />
  <Note title="Restart does not read new settings">Settings are fixed when a container is created. After you edit compose.yaml or an env file, docker compose restart brings back the same container with the old values. Use docker compose up -d. It sees the change and makes a new container.</Note>
  <h2>Passwords and keys are different</h2>
  <p>A log level can be public. A database password or an AI API key cannot. We call these <b>secrets</b>. The question for each one is: who can see it by accident?</p>
  <SecretLab />
  <p>With Compose, a secret arrives as a small file in <code>/run/secrets</code>, only in the services that ask for it. Many official images understand this. For Postgres you add <code>_FILE</code> to the variable’s name and give it the path.</p>
  <Code title="Secrets as files" src={{ 'compose.yaml': `services:
  db:
    image: postgres:18
    environment:
      POSTGRES_PASSWORD_FILE: /run/secrets/db_password
    secrets: [db_password]
  shop:
    image: lamp-shop:1.4
    environment:
      DB_PASSWORD_FILE: /run/secrets/db_password
    secrets: [db_password]

secrets:
  db_password:
    file: ./secrets/db_password.txt   # keep it out of Git and out of the image`, 'config.js': `import { readFileSync } from 'node:fs'

// your own app must read the file itself
const password = readFileSync(process.env.DB_PASSWORD_FILE, 'utf8').trim()`, '.dockerignore': `.env*
secrets/
.git` }} />
  <p>Be honest about what this gives you. The file on your computer is still plain text. Compose does not encrypt it. It closes the accidental leaks: logs, crash reports, <code>docker inspect</code>, the image itself. For a team or a real company, a secret manager (from your cloud, or a tool such as Vault) adds encryption, a record of who read what, and easy replacement. If a secret was ever in an image or in Git, treat it as public and replace it.</p>
  <h2>Limits: how much may one container take?</h2>
  <p>By default there is no limit. A container can use all the CPU and all the memory of the machine (on Windows, of the Linux VM). So one greedy container can hurt all the others. This is called a <b>noisy neighbour</b>.</p>
  <LimitLab />
  <p>Try three runs: no limits, then a CPU limit of 1, then a memory limit of 2 GB. CPU and memory behave very differently, and the reason is simple.</p>
  <ul><li><b>CPU is time.</b> If a container has used its share, the kernel lets it wait a moment. The work takes longer, but it gets done.</li>
    <li><b>Memory is space.</b> It cannot be handed out later. When the container is at its limit and nothing can be freed, the kernel kills a process in it. This is the <b>OOM killer</b> (out of memory). If that is the main process, you see exit code 137.</li></ul>
  <p>If the machine has swap (disk used as slow extra memory), <code>--memory 2g</code> alone allows up to another 2 GB of swap. The container then gets very slow before it dies. Setting <code>--memory-swap</code> to the same value turns that off.</p>
  <Code title="Set limits, and look" src={{ 'compose.yaml': `services:
  report:
    image: report-job
    deploy:
      resources:
        limits:
          cpus: "1"
          memory: 2g`, Commands: `docker stats                       # live use of CPU and memory, per container
docker run -d --name report --memory 2g --memory-swap 2g --cpus 1 report-job
docker inspect -f '{{.State.OOMKilled}} {{.State.ExitCode}}' report
docker update --cpus 2 report      # change the limit while it runs` }} />
  <p>How do you choose a number? Run the app under normal and busy load, watch <code>docker stats</code>, and set the memory limit clearly above the highest value you saw. Too tight, and a busy evening kills your shop. On Windows there is one more ceiling: by default, WSL 2 gives its virtual machine half of your computer’s memory. All containers share that.</p>
  <h2>What if it dies? Restart policies</h2>
  <p>A <b>restart policy</b> tells Docker what to do when the main process ends. Docker waits a little longer after each failed try, so a broken app does not spin at full speed.</p>
  <Table head={['Policy', 'App crashes', 'App finishes (code 0)', 'You stop it, then Docker restarts', 'Use it for']} rows={[
    [<code>no</code>, 'Stays down', 'Stays down', 'Stays down', 'The default. Tests and one-time jobs'],
    [<Nb>on-failure:5</Nb>, 'Restarts, at most 5 times', 'Stays down', 'Stays down', 'Jobs that may fail and should be tried again'],
    [<Nb>always</Nb>, 'Restarts', 'Restarts', 'Comes back, even though you stopped it', 'Services that must always be up'],
    [<Nb>unless-stopped</Nb>, 'Restarts', 'Restarts', 'Stays down, as you left it', 'A good choice for most servers'],
  ]} />
  <p>“Docker restarts” includes a reboot of the machine. One warning: a restart policy hides trouble. An app that runs over its memory limit every hour looks “up” all day. Watch the restart count with <code>docker inspect -f '{'{{.RestartCount}}'}' shop</code>. And a policy reacts only when the process <b>ends</b>. An app that hangs is still running, so it needs a health check, which comes later in the course.</p>
  <Trade gain={['The image you tested is the image you ship', 'Settings are short, visible and easy to compare', 'Limits keep one bad container from taking down the rest']} cost={['A missing or misspelled variable shows up only when the app runs', 'Secrets need their own care. No method hides them from a Docker admin', 'Memory limits that are too tight kill healthy apps', 'CPU limits can waste free CPUs and make your app slower than it has to be']} />
</>

export const quizzes: Record<string, Q[]> = {
  lifecycle: [
    { q: 'Ana’s container stopped last night. This morning she types docker run again, and the uploaded photos are missing. What happened?', options: ['Stopping a container deletes the files it has written', 'Docker cleans up stopped containers during the night', 'She got a new container, and the photos are in the old one', 'The photos were only kept in the memory of the process'], answer: 2, why: 'docker run always creates a new container. The old one still exists with its files. docker ps -a shows it, and docker start wakes it up.' },
    { q: 'Each docker stop takes exactly 10 seconds and the exit code is 137. What is the most likely reason?', options: ['The app never reacts to SIGTERM, so Docker has to kill it', 'The app crashed because of a bug in its shutdown code', 'Docker needs 10 seconds to save the container’s files', 'The container has too little CPU to stop any faster'], answer: 0, why: '137 is 128 plus 9, and signal 9 is SIGKILL. Docker asked politely, waited its 10 seconds and then used force. Handle SIGTERM in the app, or try --init.' }],
  volumes: [
    { q: 'Postgres stores its data in a named volume. Which command makes the data disappear?', options: ['docker compose restart', 'docker compose down -v', 'docker compose up -d --build', 'docker compose down'], answer: 1, why: 'The -v deletes the volumes too. Plain down removes containers and networks but keeps named volumes.' },
    { q: 'Ana develops on Windows. Her project is on the C: drive and live reload in the container is slow and unreliable. What helps most?', options: ['Give the container more memory and more CPUs', 'Use a tmpfs mount for the source code folder', 'Publish the port on 0.0.0.0 instead of 127.0.0.1', 'Move the project into the Linux file system of WSL'], answer: 3, why: 'With files on the Windows side, every read crosses into the Linux VM, and change notices may not arrive. Inside WSL, the files are already on the Linux side.' }],
  networking: [
    { q: 'docker run -p 8080:3000 shop is running. The app’s log says “listening on 127.0.0.1:3000”. What does the browser get at localhost:8080?', options: ['The shop, because the port numbers match', 'The shop, but only from this computer', 'An error, because the app only accepts calls from inside its container', 'An error, because 8080 should be the right-hand number'], answer: 2, why: 'The ports are right. The address is the problem: inside a container, 127.0.0.1 is the container itself. The app must listen on 0.0.0.0.' },
    { q: 'The shop container must reach the db container on the same network you created. Which address belongs in its settings?', options: ['db:5432', 'localhost:5432', 'host.docker.internal:5432', '172.17.0.3:5432'], answer: 0, why: 'On a network you create, container names work as host names. localhost would be the shop container itself, and an IP address can change.' }],
  'config-and-limits': [
    { q: 'A container has a limit of 1 CPU and 1 GB of memory. The app now wants 2 CPUs and 2 GB. No swap. What happens?', options: ['It is slowed down for both, but it keeps running', 'It is killed as soon as it asks for the second CPU', 'Docker raises both limits if the machine has room', 'The CPU limit slows it, and the memory limit gets it killed'], answer: 3, why: 'CPU is time, so the app can wait for more. Memory is space. Going over the limit ends with the OOM killer and usually exit code 137.' },
    { q: 'You changed a variable in compose.yaml and ran docker compose restart. The app still uses the old value. Why?', options: ['The image has to be rebuilt after each change of a variable', 'Restart reuses the same container, and its settings were fixed at creation', 'Compose reads its file only once, when the machine boots', 'Variables in compose.yaml only count for the build step'], answer: 1, why: 'Run docker compose up -d. Compose sees that the settings changed and replaces the container with a new one from the same image.' }],
}
