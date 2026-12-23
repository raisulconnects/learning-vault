import { useState, type CSSProperties, type ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Btn, Code, Note, Stage, Table, Tabs, Trade, useLater, useTick, type Q } from '../ui.tsx'

const GRID: CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: 16 }
const Switch = ({ on, set, children, ...p }: { on: boolean; set: (v: boolean) => void; children: ReactNode; disabled?: boolean }) =>
  <Btn {...p} aria-pressed={on} onClick={() => set(!on)} style={on ? { background: 'var(--ink)', color: 'var(--bg)' } : undefined}>{children}: {on ? 'on' : 'off'}</Btn>

/* ========== Compose ========== */
type Part = 'web' | 'build' | 'port' | 'env' | 'dep' | 'db' | 'mount' | 'health' | 'cache' | 'vol' | 'net'
const YAML: [Part | null, string][] = [
  [null, 'services:'], ['web', '  web:'], ['build', '    build: .'], ['port', '    ports:\n      - "8080:3000"'],
  ['env', '    environment:\n      DATABASE_URL: postgres://lamp:${DB_PASSWORD}@db:5432/lamp\n      REDIS_URL: redis://cache:6379'],
  ['dep', '    depends_on:\n      db:\n        condition: service_healthy'],
  ['db', '  db:\n    image: postgres:18\n    environment:\n      POSTGRES_USER: lamp\n      POSTGRES_DB: lamp\n      POSTGRES_PASSWORD: ${DB_PASSWORD}'],
  ['mount', '    volumes:\n      - shop-data:/var/lib/postgresql'],
  ['health', '    healthcheck:\n      test: ["CMD-SHELL", "pg_isready -h 127.0.0.1 -U lamp -d lamp"]\n      interval: 2s\n      timeout: 3s\n      retries: 15'],
  ['cache', '  cache:\n    image: redis:8'], ['vol', 'volumes:\n  shop-data:'],
]
const PART: Record<Part, { t: string; say: ReactNode; lit: string[] }> = {
  web: { t: 'A service called web', lit: ['web'], say: <>A <b>service</b> is one kind of container in your app. The name matters: it is also the address the others use to reach it.</> },
  build: { t: 'Build it here', lit: ['web'], say: <>Make this image from the Dockerfile in the current folder. The other two services use ready-made images instead. By hand: <code>docker build .</code></> },
  port: { t: 'A door to the outside', lit: ['port', 'web'], say: <>Port 8080 on your computer leads to port 3000 in the web container. It is the only door. Postgres and Redis have none, so nobody outside can knock on them. By hand: <code>-p 8080:3000</code></> },
  env: { t: 'Settings, with names as addresses', lit: ['web', 'db', 'cache'], say: <>Look at <code>@db:5432</code> and <code>cache:6379</code>. No IP addresses: inside the network, a service name works like a phone book entry. <code>{'${DB_PASSWORD}'}</code> is filled in from a file called <code>.env</code>.</> },
  dep: { t: 'Wait for the database', lit: ['web', 'db'], say: <>Start db first, and hold web back until db’s health check passes. You will try this yourself further down.</> },
  db: { t: 'A service called db', lit: ['db'], say: <>A container from the official Postgres image. On its first start it creates the user and the database you name here.</> },
  mount: { t: 'Plug the disk in', lit: ['db', 'vol'], say: <>Everything Postgres writes to that folder really goes to the volume, so the data outlives the container. From version 18 the folder is <code>/var/lib/postgresql</code>. Older guides show a longer path.</> },
  health: { t: 'A question asked again and again', lit: ['db'], say: <>Every 2 seconds Docker runs this small command in the container. “Are you ready for connections?” After a yes, the container is marked healthy.</> },
  cache: { t: 'A service called cache', lit: ['cache'], say: <>Redis, with nothing to configure. Two lines, and lamp-shop has a cache.</> },
  vol: { t: 'A named volume', lit: ['vol'], say: <>This asks Docker to create and keep the volume. <code>docker compose down</code> leaves it alone. By hand: <code>docker volume create</code></> },
  net: { t: 'A network you never wrote', lit: ['net'], say: <>It is not in the file. Compose makes a private network for each project and puts every service on it. That is why the names work, and why two projects on one computer do not see each other.</> },
}
function FileMap() {
  const [p, set] = useState<Part>('port')
  const lit = (id: string) => PART[p].lit.includes(id)
  const Box = ({ id, k, name, sub, style }: { id: Part; k: string; name: string; sub: string; style?: CSSProperties }) =>
    <button type="button" className={'k-' + k} aria-pressed={p === id} onClick={() => set(id)} style={{ border: '3px solid var(--k)', background: 'var(--panel)', borderRadius: 12, padding: 0, overflow: 'hidden', textAlign: 'left', outline: lit(id) ? '5px solid var(--sun)' : undefined, outlineOffset: 0, ...style }}>
      <b style={{ display: 'block', background: 'var(--k)', color: 'var(--on)', padding: '5px 9px', font: '700 15px var(--head)' }}>{name}</b><span style={{ display: 'block', padding: '6px 9px', fontSize: 13.5, lineHeight: 1.35 }}>{sub}</span></button>
  return <Stage title="The file on one side, what it creates on the other" hint="Press a part of the file, or a box.">
    <div style={GRID}>
      <div className="code" style={{ margin: 0, padding: '10px 0', overflowX: 'auto' }}><div style={{ width: 'max-content', minWidth: '100%' }}>{YAML.map(([id, t], i) => id
        ? <button type="button" key={i} aria-pressed={p === id} aria-label={PART[id].t} onClick={() => set(id)} style={{ display: 'block', width: '100%', border: 0, textAlign: 'left', whiteSpace: 'pre', font: '13px/1.6 var(--code)', padding: '1px 14px', background: p === id ? 'var(--sun)' : 'transparent', color: p === id ? '#0c1a2b' : 'inherit' }}>{t}</button>
        : <div key={i} style={{ font: '13px/1.6 var(--code)', padding: '1px 14px' }}>{t}</div>)}</div></div>
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <div style={{ textAlign: 'center' }}><span className="small">Your browser</span><br /><span aria-hidden style={{ display: 'inline-block', width: 3, height: 20, background: 'var(--ink)' }} /></div>
        <div style={{ display: 'flex', justifyContent: 'center', position: 'relative', zIndex: 1, marginBottom: -17 }}><button type="button" aria-pressed={p === 'port'} onClick={() => set('port')} style={{ background: 'var(--ink)', color: 'var(--bg)', border: 0, borderRadius: 99, padding: '7px 16px', font: '600 14px var(--code)', outline: lit('port') ? '5px solid var(--sun)' : undefined }}>door 8080</button></div>
        <div style={{ border: `3px dashed ${lit('net') ? 'var(--ink)' : 'var(--host)'}`, outline: lit('net') ? '5px solid var(--sun)' : undefined, borderRadius: 16, padding: '30px 14px 12px' }}>
          <Box id="web" k="box" name="web" sub="your image, listens on 3000" style={{ width: '60%', display: 'block', margin: '0 auto' }} />
          <div aria-hidden style={{ display: 'flex', justifyContent: 'space-around', padding: '0 22%' }}>{['db', 'cache'].map(x => <i key={x} style={{ width: 3, height: 24, background: 'var(--host)' }} />)}</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}><Box id="db" k="box" name="db" sub="postgres:18" /><Box id="cache" k="box" name="cache" sub="redis:8" /></div>
          <button type="button" aria-pressed={p === 'net'} onClick={() => set('net')} style={{ border: 0, background: 'none', padding: '12px 0 0', width: '100%', fontSize: 14, color: 'var(--ink)', textDecoration: 'underline' }}>private network: lamp-shop_default</button></div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, padding: '0 17px' }}><div><i aria-hidden style={{ display: 'block', width: 3, height: 20, background: 'var(--data)', margin: 'auto' }} /><Box id="vol" k="data" name="shop-data" sub="volume, on your disk" style={{ width: '100%' }} /></div></div>
        <div className="panel" aria-live="polite" style={{ marginTop: 16, minHeight: 170 }}><h3 style={{ marginBottom: 6 }}>{PART[p].t}</h3><p>{PART[p].say}</p></div>
      </div>
    </div>
  </Stage>
}

type Wait = 'none' | 'started' | 'healthy'
type Try = { start: number; end: number; ok: boolean }
const LEN = 9
function plan(w: Wait, warm: boolean, restart: boolean) {
  const ready = warm ? 1.2 : 5.5, checks: number[] = []
  for (let c = 2; ; c += 2) { checks.push(c); if (c >= ready) break }
  let start = w === 'none' ? 0 : w === 'started' ? .4 : checks[checks.length - 1]
  const tries: Try[] = []
  for (let n = 0; ; n++) {
    const end = start + 2, ok = end >= ready
    tries.push({ start, end, ok })
    if (ok || !restart) break
    start = end + .1 * 2 ** n
  }
  return { ready, checks, tries, ok: tries[tries.length - 1].ok }
}
function StartOrder() {
  const [w, setW] = useState<Wait>('none'), [warm, setWarm] = useState(false), [restart, setRestart] = useState(false)
  const [t, setT] = useState(0), [run, setRun] = useState(false), [guess, setGuess] = useState<boolean | null>(null)
  const P = plan(w, warm, restart), done = t >= LEN
  useTick(() => { const n = Math.min(LEN, t + .1); setT(n); if (n >= LEN) setRun(false) }, 60, run)
  const reset = () => { setT(0); setRun(false); setGuess(null) }
  const go = (g: boolean) => { setGuess(g); setT(0); setRun(true) }
  const log: [number, string, boolean?][] = [[0, w === 'none' ? 'Compose starts db and web together' : 'Compose starts db'],
    ...(w === 'started' ? [[.4, 'db is running, so Compose starts web'] as [number, string]] : []),
    ...(w === 'healthy' ? P.checks.map(c => [c, c >= P.ready ? 'health check: accepting connections. Compose starts web' : 'health check: no response yet'] as [number, string]) : []),
    [P.ready, 'db: database system is ready to accept connections'],
    ...P.tries.map(x => [x.end, x.ok ? 'web: connected, listening on 3000' : 'web: Error: connect ECONNREFUSED db:5432', !x.ok] as [number, string, boolean])]
  log.sort((a, b) => a[0] - b[0])
  const bar = (from: number, to: number, bg: string, text: string, key: string, fg = 'var(--on)') => t > from && <div key={key} style={{ position: 'absolute', top: 0, bottom: 0, left: from / LEN * 100 + '%', width: (Math.min(t, to) - from) / LEN * 100 + '%', background: bg, color: fg, borderRadius: 5, overflow: 'hidden', whiteSpace: 'nowrap', font: '600 13px/38px var(--body)', paddingLeft: 7 }}>{text}</div>
  const lane = (name: string, bars: ReactNode) => <div style={{ display: 'grid', gridTemplateColumns: '52px 1fr', gap: 8, alignItems: 'center', marginBottom: 8 }}><b className="mono">{name}</b><div style={{ position: 'relative', height: 38, background: 'var(--stage)', borderRadius: 6 }}>{bars}</div></div>
  return <Stage title="Will web survive the start?" hint="Pick the settings, make a guess, and watch. Times are typical, not exact.">
    <Tabs label="How web waits for db" value={w} set={v => { setW(v); reset() }} items={[['none', 'No depends_on'], ['started', 'depends_on: db'], ['healthy', 'Wait for healthy']]} />
    <div className="row" style={{ marginBottom: 14 }}><Switch on={!warm} set={v => { setWarm(!v); reset() }}>First start, empty volume</Switch><Switch on={restart} set={v => { setRestart(v); reset() }}>Restart web if it crashes</Switch></div>
    <div className="panel">
      {lane('db', <>{bar(0, P.ready, 'var(--soft)', warm ? 'starting' : 'first setup, not ready', 'a')}{bar(P.ready, LEN, 'var(--data)', 'ready', 'b')}
        {w === 'healthy' && P.checks.filter(c => t >= c).map(c => <i key={c} aria-hidden style={{ position: 'absolute', left: `calc(${c / LEN * 100}% - 4px)`, top: -4, bottom: -4, width: 8, borderRadius: 4, border: '2px solid var(--panel)', background: c >= P.ready ? 'var(--sun)' : 'var(--ink)' }} />)}</>)}
      {lane('web', P.tries.map((x, i) => <span key={i}>{bar(x.start, x.end, 'var(--soft)', 'starting', 's')}{x.ok ? bar(x.end, LEN, 'var(--box)', 'serving', 'o') : bar(x.end, i < P.tries.length - 1 ? P.tries[i + 1].start : LEN, 'var(--bad)', restart ? '' : 'crashed, exit 1', 'c')}</span>))}
      <div className="small" style={{ display: 'flex', justifyContent: 'space-between', marginLeft: 60 }}><span>0 s</span><span>{t.toFixed(1)} s</span><span>{LEN} s</span></div>
      {w === 'healthy' && <p className="small" style={{ margin: '4px 0 0' }}>Upright marks are health checks. The yellow one passed.</p>}
    </div>
    <div className="term" style={{ marginTop: 12, height: 172, overflowY: 'auto', fontSize: 13 }} tabIndex={0} aria-label="Log">{t === 0 && !run ? <span className="cm">$ docker compose up</span> : log.filter(l => l[0] <= t).map((l, i) => <div key={i} className={l[2] ? 'er' : ''}>{l[0].toFixed(1)}s  {l[1]}</div>)}</div>
    <div className="say" style={{ minHeight: 88 }} aria-live="polite">{done ? <><b>{guess === P.ok ? 'You guessed it. ' : 'Not what you expected? '}</b>{
      !P.ok ? w === 'none' ? 'Both started at once. Web was quick, Postgres was still creating its files, and nobody was listening on port 5432 yet.' : 'The order was right, and it still failed. Plain depends_on waits until db has started, not until it is ready. Started is a person walking into the office. Ready is a person who has logged in.'
        : P.tries.length > 1 ? `Web crashed ${P.tries.length - 1} ${P.tries.length === 2 ? 'time' : 'times'} and Docker kept starting it again, until the database was ready. It heals, but the log is noisy and visitors saw errors.`
          : w === 'healthy' ? 'Web started only after a health check said yes. Slower by a few seconds, and it works every time.' : 'It worked, by luck. Postgres already had its files and was faster than web. Now switch “First start” on: this is why it can work for you and break for a new colleague.'}</> : run ? 'Starting…' : 'What do you think will happen?'}</div>
    <div className="row"><Btn go disabled={run} onClick={() => go(true)}>I think it works</Btn><Btn go disabled={run} onClick={() => go(false)}>I think it crashes</Btn><Btn disabled={run || !t} onClick={reset}>Clear</Btn></div>
  </Stage>
}

type App = { c: 'none' | 'stopped' | 'running'; vol: number | null; made: number }
function UpDown() {
  const [s, set] = useState<App>({ c: 'none', vol: null, made: 0 })
  const [out, setOut] = useState<[string, string]>(['', 'Nothing exists yet. Start with “up -d”.'])
  const names = ['web', 'db', 'cache']
  const all = (w: string) => names.map(n => ` Container lamp-shop-${n}-1  ${w}`).join('\n')
  const cmds: [string, boolean, () => void][] = [
    ['up -d', s.c !== 'running', () => { set({ c: 'running', vol: s.vol ?? 0, made: s.made + (s.c === 'none' ? 1 : 0) }); setOut(['up -d', s.c === 'stopped' ? all('Started') : ` Network lamp-shop_default  Created\n${s.vol === null ? ' Volume lamp-shop_shop-data  Created\n' : ''}${all('Started')}`]) }],
    ['stop', s.c === 'running', () => { set({ ...s, c: 'stopped' }); setOut(['stop', all('Stopped')]) }],
    ['down', s.c !== 'none', () => { set({ ...s, c: 'none' }); setOut(['down', all('Removed') + '\n Network lamp-shop_default  Removed']) }],
    ['down -v', s.c !== 'none' || s.vol !== null, () => { set({ ...s, c: 'none', vol: null }); setOut(['down -v', `${s.c !== 'none' ? all('Removed') + '\n Network lamp-shop_default  Removed\n' : ''} Volume lamp-shop_shop-data  Removed${s.vol ? `\n\nThe volume held ${s.vol} ${s.vol === 1 ? 'order' : 'orders'}. Gone. Docker did not ask.` : ''}`]) }],
    ['logs web', s.c !== 'none', () => setOut(['logs web', 'web-1  | connected to db\nweb-1  | listening on 3000' + (s.vol ? `\nweb-1  | POST /orders 201` : '')])],
    ['exec db psql …', s.c === 'running', () => setOut(['exec db psql -U lamp -c "select count(*) from orders"', ` count\n-------\n     ${s.vol}\n(1 row)`])],
  ]
  return <Stage title="What each command keeps and what it removes" hint="Place a few orders first. Then find out which command loses them.">
    <div className="g2">
      <div className="panel" style={{ minHeight: 250 }}>
        <span className="small">Containers{s.c !== 'none' && `, set number ${s.made}`}{s.c === 'none' && ': none'}</span>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, margin: '6px 0 14px', height: 62 }}><AnimatePresence>{s.c !== 'none' && names.map(n => <motion.div key={n + s.made} initial={{ scale: .7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: .7, opacity: 0 }} style={{ background: s.c === 'running' ? 'var(--box)' : 'var(--soft)', color: 'var(--on)', borderRadius: 9, padding: '8px 10px', lineHeight: 1.25, fontSize: 13.5 }}><b>{n}</b><br />{s.c === 'running' ? 'running' : 'stopped'}</motion.div>)}</AnimatePresence></div>
        <span className="small">Network</span><div style={{ height: 34, margin: '4px 0 12px' }}>{s.c === 'none' ? <span className="small">none</span> : <span className="cell" style={{ background: 'var(--host)' }}>lamp-shop_default</span>}</div>
        <span className="small">Volume</span><div style={{ height: 34, marginTop: 4 }}>{s.vol === null ? <span className="small">none</span> : <span className="cell" style={{ background: 'var(--data)' }}>shop-data: {s.vol} {s.vol === 1 ? 'order' : 'orders'}</span>}</div>
      </div>
      <div className="term" style={{ height: 250, overflowY: 'auto', whiteSpace: 'pre-wrap', fontSize: 13 }} aria-live="polite" tabIndex={0} aria-label="Output">{out[0] && <div className="in">$ docker compose {out[0]}</div>}{out[1]}</div>
    </div>
    <div className="row" style={{ marginTop: 14 }}><Btn go disabled={s.c !== 'running'} onClick={() => { set({ ...s, vol: s.vol! + 1 }); setOut(['', `A customer bought a lamp. The order is in Postgres, and Postgres keeps its files in the volume.`]) }}>Place an order</Btn>
      {cmds.map(([n, ok, f]) => <Btn key={n} disabled={!ok} onClick={f} style={{ fontFamily: 'var(--code)', fontSize: 14 }}>{n}</Btn>)}</div>
  </Stage>
}

export const Compose = () => <>
  <p>Think of a small band. You could call each musician, tell them where to stand and which song to play. Or you hand everybody one sheet of music and say “go”.</p>
  <p>Ana’s shop now needs three containers: the web app, Postgres for orders and Redis as a cache. By hand that means a network, a volume and three long <code>docker run</code> commands, in the right order, typed the same way by everyone. <b>Docker Compose</b> is the sheet of music. You describe the whole app in one file, <code>compose.yaml</code>, and one command makes it real.</p>
  <FileMap />
  <h2>You say what you want, not how to do it</h2>
  <p>The file is a description, not a script. When you run <code>docker compose up</code>, Compose compares the file with what is running now and changes only the difference. Edit one line about web and run it again: web is replaced, db and cache are left alone. Run it a third time and nothing happens. That is why the same command is right for the first start and for every change after it.</p>
  <p>Underneath there is no new kind of container. Compose talks to the same Docker engine and creates ordinary containers, networks and volumes. You can see them with <code>docker ps</code>.</p>
  <h2>Started is not the same as ready</h2>
  <p>This is the bug nearly everybody meets first. A database needs time before it can answer. On its very first start it also has to create all its files. Your web app does not know that.</p>
  <StartOrder />
  <p>Waiting for healthy solves the start. It does not solve everything: Compose looks at this only when <em>it</em> starts things. If Postgres restarts in the middle of the night, web has to survive that by itself. So a good app also tries to connect again after a short pause.</p>
  <p>One detail in the health check is easy to miss. On its first start, the Postgres image briefly runs a private helper server that only accepts connections from inside its own container, through a local socket. A check without <code>-h 127.0.0.1</code> can talk to that helper and report “ready” too early.</p>
  <h2>Up, down, and the dangerous little v</h2>
  <UpDown />
  <Note title="Two letters that delete your database">docker compose down removes containers and the network, and keeps your volumes. Add -v and the volumes go too, with all the data in them. It is handy for a clean start on your laptop. On a server it can be a very bad day.</Note>
  <h2>The commands for a normal day</h2>
  <Table head={['Command', 'What it does', 'Good to know']} rows={[
    [<code>docker compose up -d</code>, 'Create or update everything, in the background', 'Without -d the logs fill your terminal, and Ctrl+C stops the app'],
    [<code>docker compose up -d --build</code>, 'Build your image again first', 'Forgetting --build is why “my change is not there”'],
    [<code>docker compose logs -f web</code>, 'Follow the output of one service', 'Leave out the name to see them all mixed together'],
    [<code>docker compose exec db psql -U lamp</code>, 'Run a command in a running container', 'Use the service name, not the container name'],
    [<code>docker compose ps</code>, 'What is running, and is it healthy', 'Add -a to see crashed ones too'],
    [<code>docker compose restart web</code>, 'Stop and start the same container', 'It does not read changes in the file. For that, use up -d'],
    [<code>docker compose config</code>, 'Show the final file with all settings filled in', 'Careful when sharing the output: passwords are in it'],
  ]} />
  <h2>Three extras worth knowing</h2>
  <p><b>.env</b> keeps values out of the file. Compose reads it from the project folder and fills in every <code>{'${NAME}'}</code>. It does not put them all into your containers: only the ones you mention. Keep <code>.env</code> out of git, and commit a <code>.env.example</code> with empty values.</p>
  <p><b>Profiles</b> mark services as optional. Tools you need once a week stay off until you ask.</p>
  <p><b>Watch</b> is for development. Save a file, and Compose copies it into the running container. Change <code>package.json</code>, and it builds a new image. On Windows and Mac this is often faster than sharing the whole folder, because files do not have to cross into Docker’s Linux VM on every read.</p>
  <Code title="compose.yaml and friends" src={{ 'Watch and profiles': `services:
  web:
    build: .
    develop:
      watch:
        - action: sync             # copy the changed file in
          path: ./src
          target: /app/src
        - action: rebuild          # new packages need a new image
          path: package.json

  adminer:                         # a web page to look into the database
    image: adminer
    ports:
      - "127.0.0.1:8081:8080"      # only reachable from this computer
    profiles: [tools]              # off unless you ask for it`, Commands: `docker compose up --watch             # start, then follow file changes
docker compose --profile tools up -d  # also start the optional tools
docker compose -f compose.yaml -f compose.prod.yaml up -d
                                      # two files: the second adds and overrides`, '.env': `# read by Compose. Do not commit this file.
DB_PASSWORD=use-a-long-random-one` }} />
  <p>With <code>sync</code>, the app inside the container still has to notice the new file. Node does that when you start it with <code>node --watch</code>.</p>
  <h2>When is Compose enough?</h2>
  <p>Compose works with <b>one Docker engine</b>, which in practice means one machine. That is its limit and also why it is so simple.</p>
  <Table head={['Your situation', 'Compose?', 'Why']} rows={[
    ['Development on a laptop', 'Yes, this is its home', 'A new colleague clones the project and runs one command'],
    ['Automatic tests', 'Yes', 'A real Postgres for each run, thrown away afterwards'],
    ['A small shop or internal tool on one server', 'Yes', 'As long as a few seconds of downtime per update is fine'],
    ['Updates without any gap', 'Not by itself', 'Compose stops the old container, then starts the new one'],
    ['The app must survive a dead server', 'No', 'There is only one machine. Nobody is left to start it elsewhere'],
    ['Many machines, automatic scaling', 'No', 'This is the job of a container service or Kubernetes'],
  ]} />
  <Trade gain={['The whole app in one readable file, kept in git', 'The same start command for everybody', 'Private network and working names for free', 'Easy to throw away and build again']} cost={['One machine only', 'A short gap when a container is replaced', 'You must add health checks and waiting yourself', 'It is easy to forget that a laptop file is not a safe server file']} />
</>

/* ========== Registries ========== */
type L = { base: number; deps: number; code: number }
type Lk = keyof L
const SIZE: Record<Lk, [string, number]> = { base: ['Node base image', 80], deps: ['npm packages', 60], code: ['your code', 2] }
const ORDER: Lk[] = ['code', 'deps', 'base']
const id = (k: Lk, v: number) => k + v
const ids = (l: L) => (Object.keys(l) as Lk[]).map(k => id(k, l[k]))
function Travel() {
  const still = useReducedMotion(), { later } = useLater()
  const [lap, setLap] = useState<L>({ base: 1, deps: 1, code: 1 }), [reg, setReg] = useState<L | null>(null), [srv, setSrv] = useState<L | null>(null)
  const [regHas, setRegHas] = useState<string[]>([]), [srvHas, setSrvHas] = useState<string[]>([])
  const [fly, setFly] = useState<{ dir: 'push' | 'pull'; ls: Lk[] } | null>(null)
  const [msg, setMsg] = useState<ReactNode>('Ana has built lamp-shop. The registry and the server are empty. Push it.')
  const [sum, setSum] = useState({ sent: 0, whole: 0 })
  const move = (dir: 'push' | 'pull') => {
    const from = dir === 'push' ? lap : reg!, has = dir === 'push' ? regHas : srvHas
    const ls = ORDER.filter(k => !has.includes(id(k, from[k]))), mb = ls.reduce((a, k) => a + SIZE[k][1], 0)
    const finish = () => {
      if (dir === 'push') { setReg(from); setRegHas([...new Set([...has, ...ids(from)])]) } else { setSrv(from); setSrvHas([...new Set([...has, ...ids(from)])]) }
      setFly(null); setSum({ sent: sum.sent + mb, whole: sum.whole + 142 })
      const kept = 3 - ls.length
      setMsg(ls.length === 0 ? `Nothing travelled. All three layers were already there, so only a small text file was checked.` : <>{dir === 'push' ? 'Pushed' : 'Pulled'} <b>{mb} MB</b> instead of 142. {kept ? `${kept} of 3 layers ${kept === 1 ? 'was' : 'were'} already there: “Layer already exists”.` : 'First time, so everything had to travel.'}</>)
    }
    if (still || !ls.length) return finish()
    setFly({ dir, ls }); setMsg(dir === 'push' ? 'The registry says which layers it is missing. Only those go up.' : 'The server compares the list with its own disk. Only missing layers come down.')
    later(finish, 1100)
  }
  const change = (what: Lk) => {
    setLap({ base: lap.base + (what === 'base' ? 1 : 0), deps: lap.deps + (what !== 'code' ? 1 : 0), code: lap.code + 1 })
    setMsg(what === 'code' ? 'One line changed. Only the top layer is new.' : what === 'deps' ? 'A new package. That layer is new, and so is the one built on top of it.' : 'A newer base image. Everything above stands on it, so all three layers are new.')
  }
  const stack = (l: L | null, has?: string[]) => <div style={{ display: 'grid', gap: 5, height: 152 }}>{ORDER.map(k => { const seen = l && (!has || has.includes(id(k, l[k])))
    return <motion.div key={k + (l?.[k] ?? '')} initial={{ opacity: 0, scale: .9 }} animate={{ opacity: 1, scale: 1 }} style={{ borderRadius: 8, padding: '4px 10px', fontSize: 14, lineHeight: 1.35, background: seen ? 'var(--image)' : 'transparent', border: seen ? 0 : '2px dashed var(--line)', color: seen ? 'var(--on)' : 'var(--soft)' }}><b>{l ? SIZE[k][0] : 'empty'}</b>{l && <><br />build {l[k]}, {SIZE[k][1]} MB</>}</motion.div> })}</div>
  const col = (t: string, k: string, body: ReactNode) => <div className={'panel k-' + k} style={{ borderTop: '6px solid var(--k)', position: 'relative' }}><h3 style={{ marginBottom: 8 }}>{t}</h3>{body}</div>
  const busy = !!fly
  const lane = (dir: 'push' | 'pull') => <div aria-hidden style={{ height: 34, position: 'relative', background: 'var(--panel)', borderRadius: 8, flex: '1 1 160px', overflow: 'hidden', fontSize: 14, lineHeight: '34px', color: 'var(--soft)', paddingLeft: 10 }}>{fly?.dir !== dir ? dir === 'push' ? 'to the registry' : 'to the server' : fly.ls.map((k, i) => <motion.span key={k} initial={{ left: '-20%' }} animate={{ left: '100%' }} transition={{ duration: .75, delay: i * .14, ease: 'easeIn' }} style={{ position: 'absolute', top: 5, height: 24, width: k === 'code' ? 18 : 48, borderRadius: 5, background: 'var(--image)' }} />)}</div>
  return <Stage title="Only the missing layers travel" hint="Change something, push, pull, and watch the megabytes. Sizes are examples.">
    <div className="g3">{col('Ana’s laptop', 'host', stack(lap))}{col('Registry', 'data', stack(reg))}{col('Server', 'host', stack(srv))}</div>
    <div className="row" style={{ marginTop: 12 }}>{lane('push')}{lane('pull')}</div>
    <div className="say" style={{ minHeight: 82 }} aria-live="polite">{msg}</div>
    <div className="row"><Btn disabled={busy} onClick={() => change('code')}>Change code</Btn><Btn disabled={busy} onClick={() => change('deps')}>Add a package</Btn><Btn disabled={busy} onClick={() => change('base')}>Newer base image</Btn>
      <Btn go disabled={busy} onClick={() => move('push')}>Push</Btn><Btn go disabled={busy || !reg} onClick={() => move('pull')}>Pull on the server</Btn></div>
    <p className="small" style={{ margin: '14px 0 0' }}>Sent so far: <b>{sum.sent} MB</b>. Sending whole images each time would be {sum.whole} MB.</p>
  </Stage>
}

type Ref = 'latest' | 'tag' | 'digest'
const DIG = ['sha256:3f9a', 'sha256:b17c', 'sha256:e502', 'sha256:7ad4', 'sha256:c86e', 'sha256:19fb', 'sha256:52d0', 'sha256:a4e3']
const FRESH = { ver: [0], wantV: 0, wantB: 0, a: 0, b: 0 }
function Tags() {
  const [m, setM] = useState<Ref>('latest')
  const [s, set] = useState(FRESH)          // ver[build] = version number of that build
  const [msg, setMsg] = useState('Two servers, one version. Publish a new one and see what happens to them.')
  const newest = s.ver.length - 1, vTop = s.ver[newest], of = (v: number) => s.ver.lastIndexOf(v)
  const target = m === 'latest' ? newest : m === 'tag' ? of(s.wantV) : s.wantB
  const ref = m === 'latest' ? 'lamp-shop:latest' : m === 'tag' ? `lamp-shop:1.${s.wantV}` : `lamp-shop@${DIG[s.wantB]}…`
  const full = s.ver.length >= DIG.length
  const publish = (same: boolean) => {
    set({ ...s, ver: [...s.ver, same ? vTop : vTop + 1] })
    setMsg(same ? `A quick fix was pushed under the old name 1.${vTop}. The label 1.${vTop} now hangs on another image. Nobody was told.`
      : m === 'latest' ? 'The label “latest” was taken off the old image and put on the new one. The running servers do not notice.' : `Version 1.${vTop + 1} is in the registry. Your servers do not care, because your file still names the old one.`)
  }
  const replace = (x: 'a' | 'b') => {
    const old = s[x]; set({ ...s, [x]: target })
    setMsg(`Server ${x.toUpperCase()} got new hardware and pulled ${ref}. ${target === old ? 'It got exactly the same image as before.' : m === 'digest' || (m === 'tag' && s.ver[target] !== s.ver[old]) ? 'It now runs the version you asked for in the file.' : 'It got different code, although nobody changed the file.'}`)
  }
  const bump = () => { set({ ...s, wantV: vTop, wantB: newest }); setMsg(`You changed one line in compose.yaml and saved it in git. Now roll it out: replace server A, then B.`) }
  const col = (b: number): CSSProperties => ({ background: `color-mix(in oklab, var(--image) ${100 - (b % 4) * 17}%, var(--ink))`, color: 'var(--on)' })
  const same = s.a === s.b
  const server = (x: 'a' | 'b') => <div className="panel k-host" style={{ borderTop: '6px solid var(--k)' }}><h3>Server {x.toUpperCase()}</h3><motion.div key={s[x]} initial={{ scale: .9 }} animate={{ scale: 1 }} style={{ ...col(s[x]), borderRadius: 9, padding: '8px 12px', margin: '8px 0 10px', lineHeight: 1.35 }}><b>code from build {s[x] + 1}</b><br /><span className="mono" style={{ fontSize: 13 }}>{DIG[s[x]]}…</span></motion.div>
    <div className="row"><Btn onClick={() => setMsg(`Server ${x.toUpperCase()} restarted its container. A restart uses the image that is already on the disk and does not ask the registry. Nothing changed.`)}>Restart</Btn><Btn onClick={() => replace(x)}>Replace server</Btn></div></div>
  return <Stage title="A tag is a label that can move" hint="Your compose.yaml says which image to use. Choose how it says so.">
    <Tabs label="How the file names the image" value={m} set={v => { setM(v); set(FRESH); setMsg(v === 'latest' ? 'Two servers, one version. Publish a new one and see what happens to them.' : v === 'tag' ? 'Your file names a version. Publish something, then replace a server.' : 'Your file names the exact content. Try to surprise it.') }} items={[['latest', 'latest'], ['tag', 'A version tag'], ['digest', 'A digest']]} />
    <p>In the file on both servers: <code style={{ background: 'var(--panel)', padding: '3px 8px', borderRadius: 5 }}>image: {ref}</code></p>
    <div className="panel" style={{ marginBottom: 14, minHeight: 156 }}><span className="small">In the registry</span><div className="cells" style={{ marginTop: 28, alignItems: 'flex-end', rowGap: 30 }}>{s.ver.map((v, i) => <motion.div key={i} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} style={{ position: 'relative', minWidth: 104 }}>
      <div style={{ position: 'absolute', bottom: '100%', left: 0, display: 'flex', gap: 3, paddingBottom: 3 }}>{of(v) === i && <span style={{ background: 'var(--sun)', color: '#0c1a2b', borderRadius: 5, padding: '1px 5px', font: '600 13px var(--code)' }}>1.{v}</span>}{i === newest && <motion.span layoutId="latest" style={{ background: 'var(--sun)', color: '#0c1a2b', borderRadius: 5, padding: '1px 5px', font: '600 13px var(--code)' }}>latest</motion.span>}</div>
      <div style={{ ...col(i), borderRadius: 8, padding: '6px 9px', fontSize: 13, lineHeight: 1.35 }}><b>build {i + 1}</b><br /><span style={{ fontFamily: 'var(--code)' }}>{DIG[i]}…</span></div></motion.div>)}</div></div>
    <div className="g2">{server('a')}{server('b')}</div>
    <p className={same ? 'good' : 'bad'} style={{ margin: '14px 0 0', fontWeight: 700 }}>{same ? 'Both servers run the same code.' : 'The two servers run different code. Some customers see one shop, some see the other.'}</p>
    <div className="say" style={{ minHeight: 82, marginTop: 6 }} aria-live="polite">{msg}</div>
    <div className="row"><Btn go disabled={full} onClick={() => publish(false)}>Publish version 1.{vTop + 1}</Btn><Btn disabled={full} onClick={() => publish(true)}>Push a fix over 1.{vTop}</Btn><Btn disabled={m === 'latest' || target === newest} onClick={bump}>Point the file at the newest</Btn><Btn onClick={() => { set(FRESH); setMsg('Back to one version on both servers.') }}>Start over</Btn></div>
  </Stage>
}

type Cpu = 'amd64' | 'arm64'
const MACH: Record<string, { name: string; cpu: Cpu; emu: boolean }> = { win: { name: 'Your Windows PC (Intel or AMD)', cpu: 'amd64', emu: true }, mac: { name: 'A Mac with an Apple chip', cpu: 'arm64', emu: true }, x86: { name: 'A normal Linux server', cpu: 'amd64', emu: false }, arm: { name: 'An Arm cloud server', cpu: 'arm64', emu: false } }
function Chips() {
  const [img, setImg] = useState<'amd64' | 'arm64' | 'both'>('arm64')
  return <Stage title="Which machines can run this image?" hint="A program is made for one family of processors. So is an image.">
    <Tabs label="Image built for" value={img} set={setImg} items={[['arm64', 'Built on a Mac: arm64'], ['amd64', 'Built on a PC: amd64'], ['both', 'Built for both']]} />
    <div className="g2">{Object.values(MACH).map(x => { const ok = img === 'both' || img === x.cpu
      return <div className="panel" key={x.name} style={{ minHeight: 148, borderLeft: `8px solid ${ok ? 'var(--data)' : x.emu ? 'var(--sun)' : 'var(--bad)'}` }}><b>{x.name}</b><div className="small">needs linux/{x.cpu}</div>
        <p style={{ margin: '8px 0 0' }}>{ok ? <b className="good">Runs at full speed.</b> : x.emu ? <><b>Usually runs, but slowly.</b> Docker Desktop imitates the other processor (emulation) and prints a platform warning.</> : <><b className="bad">Does not run.</b> <code>exec format error</code>, or at the pull: <code>no matching manifest</code>.</>}</p></div> })}</div>
  </Stage>
}

export const Registry = () => <>
  <p>Ana’s image is on her laptop. The server is somewhere else. She needs a place in between, like a library: she hands in the book once, and any server can borrow a copy. That place is a <b>registry</b>.</p>
  <p>Sending an image is a <b>push</b>. Fetching it is a <b>pull</b>. You have used one already: when you write <code>postgres:18</code>, Docker fetches it from Docker Hub, the default registry.</p>
  <Travel />
  <h2>What really gets sent</h2>
  <p>An image is a list of layers plus a small text file, the <b>manifest</b>, which names each layer by its fingerprint. A fingerprint (or <b>digest</b>) is a long number calculated from the content, such as <code>sha256:3f9a…</code>. Change one byte and the number is completely different.</p>
  <p>So both sides can compare lists before they move anything heavy. It also means a server can check that nothing was damaged or swapped on the way. The library comparison stops here: a library has a few copies of each book, while a registry stores each layer once, even if fifty of your images use it.</p>
  <h2>How to read an image name</h2>
  <div className="cells" style={{ margin: '14px 0', gap: 8 }}>{([['ghcr.io', 'which registry', 'data'], ['/ana', 'whose', 'host'], ['/lamp-shop', 'which image', 'image'], [':1.4.2', 'which label', 'box']] as const).map(([a, b, k]) => <div key={a} style={{ lineHeight: 1.4 }}><span className="cell" style={{ background: `var(--${k})`, fontSize: 16, display: 'block' }}>{a}</span><span className="small">{b}</span></div>)}</div>
  <p>Leave out the registry and Docker assumes Docker Hub. Leave out the tag and it assumes <code>latest</code>. So <code>postgres</code> really means <code>docker.io/library/postgres:latest</code>.</p>
  <h2>Why “latest” will bite you</h2>
  <p>A <b>tag</b> sounds like a version, but it is only a sticky label. Whoever can push can peel it off and stick it on another image. <code>latest</code> is not even special: Docker does not work out which image is newest. It is just the label used when you give none.</p>
  <Tags />
  <Note title="latest does not mean “keep me up to date”">Restarting a container does not look for a newer image. A new server does get the newest one. That is how two machines with the same file run different code, and why going back is hard: the name of the old version is gone.</Note>
  <p>Compose adds a surprise of its own. By its documentation, it looks for a newer image each time when the tag is <code>latest</code>, while other tags are only fetched when they are missing. So you run <code>up</code> to change one setting, and get new code with it.</p>
  <Table head={['You write', 'Can it change under you?', 'Easy to read?', 'Use it for']} rows={[
    [<code>:latest</code>, 'Yes, at any push', 'Yes, but it tells you nothing', 'Trying something for five minutes'],
    [<code>postgres:18</code>, 'Yes, on purpose: small fixes arrive', 'Yes', 'Base images you rebuild often'],
    [<code>:1.4.2</code>, 'Only if someone pushes over it. Some registries can forbid that', 'Yes', 'Your own releases. A good normal choice'],
    [<code>:git-8c1f2e</code>, 'In practice no: a new commit has a new name', 'It leads you to the exact code', 'Automatic builds'],
    [<code>@sha256:3f9a…</code>, 'Never. The name is the content', 'No', 'Strict security, or repeating a build exactly'],
  ]} />
  <p>You can use both at once: <code>postgres:18@sha256:…</code>. People read the tag, Docker obeys the digest. The price of any fixed name is that fixes no longer arrive by themselves. Somebody has to update it, and tools such as Renovate or Dependabot can open that change for you.</p>
  <Code title="Share an image" src={{ 'Docker Hub': `docker login
docker build -t ana/lamp-shop:1.4.2 .
docker push ana/lamp-shop:1.4.2

# on the server
docker pull ana/lamp-shop:1.4.2`, 'GitHub (GHCR)': `# use a GitHub token with permission to write packages
echo "$CR_PAT" | docker login ghcr.io -u ana --password-stdin
docker build -t ghcr.io/ana/lamp-shop:1.4.2 .
docker push ghcr.io/ana/lamp-shop:1.4.2`, 'Look at a digest': `# prints the digest and the platforms, without a full download
docker buildx imagetools inspect postgres:18` }} />
  <h2>Where to keep your images</h2>
  <Table head={['Registry', 'Good for', 'Watch out for']} rows={[
    ['Docker Hub', 'Official images, and open source everyone can find', 'Pull limits: 100 per 6 hours for each IP address without login, 200 with a free account, no fixed number on paid plans (checked December 2026)'],
    ['GitHub (ghcr.io)', 'Code that already lives on GitHub', 'New packages start private. Check storage and traffic prices for private ones'],
    ['GitLab registry', 'Code that already lives on GitLab', 'Old images fill your storage until you set a cleanup rule'],
    ['Amazon ECR, Google Artifact Registry, Azure ACR', 'Servers in that same cloud: close by, same logins', 'You pay for storage, and for traffic that leaves the cloud'],
    ['Your own (registry, Harbor)', 'Closed networks and strict rules', 'You do the backups, updates, logins and cleaning'],
  ]} />
  <p>The Docker Hub limit surprises teams because it counts by address. Twenty colleagues or build machines behind one office connection share the same 100. The fix is usually small: log in, or let your own registry keep a copy of the images you use.</p>
  <h2>“exec format error”: the wrong processor</h2>
  <p>A container has its own files but uses the machine’s real processor. Most PCs and many servers speak <b>amd64</b>. Apple’s chips, and a growing number of cloud servers, speak <b>arm64</b>. Pick how the image was built:</p>
  <Chips />
  <p>A <b>multi-platform image</b> is one name with a list behind it: one image for each processor. The machine that pulls picks its own. Docker engine 29 and Docker Desktop can build and store these without extra setup, unless you upgraded from an older engine and kept its old storage.</p>
  <Code title="Build for both and push" src={`docker build --platform linux/amd64,linux/arm64 \\
  -t ghcr.io/ana/lamp-shop:1.4.2 --push .`} />
  <p>Building for the other processor uses emulation, which can be many times slower for heavy work such as compiling. In automatic builds, it is often better to use one real machine of each kind.</p>
  <Trade gain={['Build once, run the same content on every server', 'Small updates, because layers are shared', 'Going back is a matter of naming the old version', 'The digest proves what you are running']} cost={['One more service with logins, limits and bills', 'If the registry is down, new servers cannot start', 'Old images pile up until you clean', 'A public image is public: anything you left inside can be read by all']} />
</>

/* ========== Production ========== */
type St = 'ok' | 'stopping' | 'starting' | 'broken' | 'unhealthy'
type Copy = { v: 1 | 2; st: St; n: number }
type Roll = { copies: Copy[]; mode: 'idle' | 'forward' | 'halted' | 'back' | 'done' | 'undone'; good: number; bad: number; hist: number[] }
type Cfg = { all: boolean; broken: boolean; check: boolean }
const NEWROLL: Roll = { copies: [0, 1, 2, 3].map(() => ({ v: 1, st: 'ok', n: 0 })), mode: 'idle', good: 0, bad: 0, hist: [] }
const inUse = (c: Copy, check: boolean) => c.st === 'ok' || (!check && (c.st === 'starting' || c.st === 'broken'))
function tick(s: Roll, c: Cfg): Roll {
  let mode = s.mode
  const want = mode === 'back' ? 1 : mode === 'forward' ? 2 : 0
  let copies = s.copies.map((x): Copy => {
    const n = x.n + 1
    if (x.st === 'stopping') return { v: want === 1 ? 1 : 2, st: 'starting', n: 0 }
    if (x.st === 'starting' && n >= 4) return { ...x, st: x.v === 2 && c.broken ? c.check ? 'unhealthy' : 'broken' : 'ok', n: 0 }
    return { ...x, n }
  })
  if (want) {
    // Without a check, "started" is good enough to go on to the next one.
    const busy = copies.some(x => x.st === 'stopping' || (x.st === 'starting' && (c.check || x.n < 1)))
    if (want === 2 && copies.some(x => x.st === 'unhealthy')) mode = 'halted'
    else if (!busy) {
      const left = copies.map((x, i) => x.v !== want ? i : -1).filter(i => i >= 0)
      const pick = c.all ? left : left.slice(0, 1)
      if (pick.length) copies = copies.map((x, i) => pick.includes(i) ? { ...x, st: 'stopping', n: 0 } : x)
      else if (!copies.some(x => x.st === 'starting')) mode = want === 2 ? 'done' : 'undone'
    }
  }
  const live = copies.filter(x => inUse(x, c.check))
  const ok = live.length ? Math.round(4 * live.filter(x => x.st === 'ok').length / live.length) : 0
  return { copies, mode, good: s.good + ok, bad: s.bad + 4 - ok, hist: [...s.hist, ok].slice(-48) }
}
const LOOK: Record<St, [string, string]> = { ok: ['serving', 'var(--box)'], stopping: ['stopping', 'var(--soft)'], starting: ['starting up', 'var(--soft)'], broken: ['answers with errors', 'var(--bad)'], unhealthy: ['check failed', 'var(--bad)'] }
function Rollout() {
  const [c, setC] = useState<Cfg>({ all: false, broken: false, check: true })
  const [s, set] = useState(NEWROLL)
  const moving = s.mode === 'forward' || s.mode === 'back'
  useTick(() => set(tick(s, c)), 420, s.mode !== 'idle' && !(s.mode === 'done' && s.hist.length > 0 && !c.broken) && s.mode !== 'undone' && s.bad < 400)
  const conf = (x: Partial<Cfg>) => { setC({ ...c, ...x }); set(NEWROLL) }
  const serving = s.copies.filter(x => x.st === 'ok').length
  const say = s.mode === 'idle' ? 'Four copies of lamp-shop run version 1. Choose what goes wrong, then deploy version 2.'
    : s.mode === 'forward' ? c.all ? 'All four copies are being replaced together. Who is left to answer?' : c.check ? 'One copy leaves the line, is replaced, and must pass its health check before the next one goes.' : 'One copy after another is replaced. As soon as a copy has started, it gets visitors, ready or not.'
      : s.mode === 'halted' ? c.all ? 'The new version never became healthy, and there is no old copy left to help. The shop is down until you roll back.' : 'The first new copy never became healthy, so the update stopped by itself. Three old copies still carry the shop. Nobody outside noticed.'
        : s.mode === 'back' ? 'Rolling back: the old image is still there, so this is the same update in reverse.'
          : s.mode === 'undone' ? `Back on version 1. The adventure cost ${s.bad} failed ${s.bad === 1 ? 'request' : 'requests'}.`
            : c.broken ? 'The update “succeeded”. Every copy now runs the broken version, and nobody told you. Roll back.' : s.bad ? `Version 2 is live, but ${s.bad} requests failed on the way.` : 'Version 2 is live. Not one request failed.'
  return <Stage title="Replace the shop while people are shopping" hint="Each moment, four visitors arrive. A load balancer shares them between the copies.">
    <Tabs label="Way of updating" value={c.all ? 'all' : 'one'} set={v => conf({ all: v === 'all' })} items={[['one', 'One at a time'], ['all', 'All at once']]} />
    <div className="row" style={{ marginBottom: 14 }}><Switch on={c.check} set={v => conf({ check: v })}>Health check</Switch><Switch on={c.broken} set={v => conf({ broken: v })}>Version 2 is broken</Switch></div>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 10 }}>{s.copies.map((x, i) => { const [t, bg] = LOOK[x.st], on = inUse(x, c.check)
      return <motion.div key={i} animate={{ y: x.st === 'stopping' ? 8 : 0 }} style={{ background: 'var(--panel)', borderRadius: 12, overflow: 'hidden', border: `3px solid ${bg}` }}><div style={{ background: bg, color: 'var(--on)', padding: '6px 10px', font: '700 16px var(--head)' }}>copy {i + 1}</div><div style={{ padding: '8px 10px', lineHeight: 1.4, fontSize: 14, minHeight: 82 }}><b>version {x.v}</b><br />{t}<br /><span className="small" style={{ fontSize: 13 }}>{on ? 'gets visitors' : 'no visitors'}</span></div></motion.div> })}</div>
    <div className="panel" style={{ marginTop: 12 }}><div className="row" style={{ justifyContent: 'space-between' }}><span>Answered: <b>{s.good}</b></span><span className={s.bad ? 'bad' : ''}>Failed: <b>{s.bad}</b></span><span>Healthy copies: <b>{serving} of 4</b></span></div>
      <div role="img" aria-label={`Recent traffic: ${s.good} answered, ${s.bad} failed`} style={{ display: 'grid', gridTemplateColumns: 'repeat(48, 1fr)', gap: 2, height: 48, marginTop: 10, background: 'var(--stage)', borderRadius: 6, overflow: 'hidden' }}>{s.hist.map((n, i) => <i key={i} style={{ display: 'flex', flexDirection: 'column' }}><b style={{ height: (4 - n) * 25 + '%', background: 'var(--bad)' }} /><b style={{ flex: 1, background: 'var(--data)' }} /></i>)}</div>
      <p className="small" style={{ margin: '6px 0 0' }}>Traffic over time. Red is the share of visitors who got an error.</p></div>
    <div className="say" aria-live="polite">{say}</div>
    <div className="row"><Btn go disabled={s.mode !== 'idle'} onClick={() => set({ ...s, mode: 'forward' })}>Deploy version 2</Btn><Btn disabled={s.mode === 'idle' || s.mode === 'back' || s.mode === 'undone' || !s.copies.some(x => x.v === 2)} onClick={() => set({ ...s, mode: 'back' })}>Roll back</Btn><Btn disabled={s.mode === 'idle' || (moving && !s.hist.length)} onClick={() => set(NEWROLL)}>Start over</Btn></div>
  </Stage>
}

type Pod = { id: number; m: number; wait: number }
function Machines() {
  const [k, setK] = useState<'one' | 'many'>('one')
  const start = (x: 'one' | 'many'): Pod[] => [0, 1, 2, 3, 4, 5].map(i => ({ id: i, m: x === 'one' ? 0 : i % 3, wait: 0 }))
  const [pods, setPods] = useState(() => start('one')), [off, setOff] = useState<number[]>([]), [msg, setMsg] = useState('Press a container to crash it. Then pull the plug on a machine.')
  const lost = pods.filter(p => off.includes(p.m)), room = [0, 1, 2].filter(m => !off.includes(m))
  useTick(() => {
    const next = pods.map(p => {
      if (off.includes(p.m)) {
        if (k === 'one' || !room.length) return p
        if (p.wait < 5) return { ...p, wait: p.wait + 1 }
        const load = (m: number) => pods.filter(q => q.m === m).length
        return { ...p, m: [...room].sort((a, b) => load(a) - load(b))[p.id % room.length], wait: 3 }
      }
      return p.wait ? { ...p, wait: p.wait - 1 } : p
    })
    setPods(next)
    if (k === 'many' && lost.length && next.every(p => !off.includes(p.m))) setMsg('Kubernetes counted: six copies wanted, fewer running. It started the missing ones on machines that still work. Nobody got out of bed.')
  }, 450, pods.some(p => p.wait > 0) || (k === 'many' && lost.length > 0 && room.length > 0))
  const pull = (m: number) => {
    if (off.includes(m)) { setOff(off.filter(x => x !== m)); setPods(pods.map(p => p.m === m ? { ...p, wait: 3 } : p)); setMsg(k === 'one' ? 'Power is back. The engine starts, sees the restart policy and starts the containers.' : 'The machine is back and has room. Copies are not moved back by themselves; new ones may land here.'); return }
    setOff([...off, m]); setPods(pods.map(p => p.m === m ? { ...p, wait: 0 } : p))
    setMsg(k === 'one' ? 'The machine is gone, and every container with it. A restart policy cannot help: it lives on the same dead machine. Somebody has to come and fix it.' : room.length === 1 ? 'That was the last machine. Even Kubernetes needs something to run on.' : 'One machine is gone. The others still answer. Now watch the missing copies.')
  }
  const crash = (p: Pod) => { setPods(pods.map(q => q === p ? { ...q, wait: 4 } : q)); setMsg('That container crashed. The restart policy starts it again, on the same machine. Both ways of working can do this.') }
  const live = pods.filter(p => !off.includes(p.m) && !p.wait).length
  return <Stage title="Crash a container, then lose a machine" hint={`Copies answering: ${live} of 6. Time is sped up a lot.`}>
    <Tabs label="Setup" value={k} set={v => { setK(v); setPods(start(v)); setOff([]); setMsg('Press a container to crash it. Then pull the plug on a machine.') }} items={[['one', 'One server with Compose'], ['many', 'Three machines with Kubernetes']]} />
    <div className="g3" style={{ minHeight: 236, gridTemplateColumns: k === 'one' ? 'minmax(0, 1fr)' : undefined }}>{(k === 'one' ? [0] : [0, 1, 2]).map(m => { const dead = off.includes(m)
      return <div key={m} className="panel" style={{ border: `3px solid ${dead ? 'var(--bad)' : 'var(--host)'}`, display: 'flex', flexDirection: 'column' }}><h3 style={{ marginBottom: 8 }}>Machine {m + 1}{dead && <span className="bad">, no power</span>}</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(76px, 1fr))', gap: 7, marginBottom: 12, flex: 1, alignContent: 'start', minHeight: 97 }}>{pods.filter(p => p.m === m).map(p => <motion.button type="button" layout key={p.id} disabled={dead || p.wait > 0} onClick={() => crash(p)} aria-label={`Crash web ${p.id + 1}`} style={{ border: 0, borderRadius: 8, minHeight: 44, background: dead ? 'var(--line)' : p.wait ? 'var(--soft)' : 'var(--box)', color: dead ? 'var(--ink)' : 'var(--on)', fontSize: 13.5, fontWeight: 600, padding: '4px 6px', lineHeight: 1.2 }}>{dead ? 'gone' : p.wait ? 'starting' : `web ${p.id + 1}`}</motion.button>)}</div>
        <Btn onClick={() => pull(m)}>{dead ? 'Give it power again' : 'Pull the plug'}</Btn></div> })}</div>
    <div className="say" style={{ marginBottom: 0 }} aria-live="polite">{msg}</div>
  </Stage>
}

const NEED = [['gap', 'A short gap during an update is not acceptable'], ['dead', 'The app must go on when a server dies'], ['swing', 'Traffic jumps up and down a lot'], ['many', 'We run dozens of services, with several teams'], ['ops', 'We have people who can look after a cluster']] as const
function Chooser() {
  const [on, set] = useState<string[]>([])
  const h = (x: string) => on.includes(x)
  const [t, d] = h('many') && h('ops') ? ['Kubernetes, rented from a cloud', 'You have the size and the people. Many services share the same rules, and the fixed cost is spread over all of them. Let a cloud provider run the control part.']
    : h('many') ? ['A managed container service, for now', 'You have the problem Kubernetes solves, but nobody to run it. A cluster without an owner becomes the next problem. Start with a managed service, or hire first.']
      : h('dead') || h('swing') ? ['A managed container service', 'You need more than one machine, but not a cluster of your own. You hand over an image, the provider runs copies on several machines and adds or removes them.']
        : h('gap') ? ['One server with Compose and a small trick, or a managed service', 'Run two copies behind a proxy such as Caddy, Traefik or nginx, and replace them one by one. If you do not want to script that, a managed service does it for you.']
          : ['One server with Compose', h('ops') ? 'You could run a cluster. Nothing on your list needs one yet, and the simplest thing that works is the easiest to fix at night.' : 'One server, one file, restart policies, health checks and tested backups. Many small businesses never need more.']
  return <Stage title="What do you really need?" hint="Choose what is true for you today, not what might be true in three years.">
    <div className="g2"><div style={{ display: 'grid', gap: 8 }}>{NEED.map(([k, n]) => <label key={k} className="panel" style={{ display: 'flex', gap: 12, alignItems: 'center', padding: '10px 14px', cursor: 'pointer', lineHeight: 1.35 }}><input type="checkbox" checked={h(k)} onChange={() => set(h(k) ? on.filter(x => x !== k) : [...on, k])} style={{ width: 20, height: 20, accentColor: 'var(--box)', flex: 'none' }} />{n}</label>)}</div>
      <div className="panel" aria-live="polite" style={{ minHeight: 230 }}><span className="small">A sensible start</span><h3 style={{ fontSize: 24, margin: '4px 0 10px' }}>{t}</h3><p>{d}</p></div></div>
  </Stage>
}

export const Production = () => <>
  <p>Starting a container on your laptop is like cooking for yourself. If it burns, you start again. <b>Production</b>, the place where real customers use your app, is a restaurant on a Friday evening. Things still burn. The guests should not notice.</p>
  <p>So the question changes from “does it run?” to “what happens when it breaks, and when I change it?”. Begin with the moment that causes most trouble: a new version.</p>
  <Rollout />
  <h2>What you just saw</h2>
  <p>Replacing copies one at a time is called a <b>rolling update</b>. By itself it only makes a failure slower. The health check is what makes it safe: it stops the update before the second copy is touched. Try it without the check and with a broken version, and you get a calm, orderly walk into a full outage.</p>
  <p>Two honest limits. A check finds only what it asks about: a page that says “ok” while checkout is broken still passes. And while the update runs, <b>both versions are live together</b>, so they must be able to share one database. Add a new column first, use it later, and remove the old one last.</p>
  <p>Plain <code>docker compose up</code> does not do rolling updates. It stops a container and starts its replacement, so there is a short gap. Docker’s own cluster mode (Swarm), managed services and Kubernetes can do them. In each of them, look up what happens on failure: Kubernetes stops a bad rollout, but you, or a tool you add, must give the command to go back.</p>
  <h2>Six things to set before real customers arrive</h2>
  <Table head={['What', 'Without it', 'What to do']} rows={[
    ['Restart policy', 'One crash or a reboot, and the shop stays closed', <><code>restart: unless-stopped</code>. Docker waits longer after each quick crash, up to a minute</>],
    ['Health check', 'A frozen app counts as “running”', 'Ask a small page that tests what matters. Keep it cheap'],
    ['Memory limit', 'One leak can take down everything on the server', 'Measure normal use, then allow some room above it'],
    ['Log rotation', 'The default log file grows until the disk is full', <>Use the <code>local</code> log driver, or set <code>max-size</code></>],
    ['Graceful stop', 'Orders are cut off in the middle at every update', 'Catch SIGTERM, finish the work, then exit'],
    ['Fixed versions', 'You cannot say what is running or go back to it', 'Version tags or digests, never latest'],
  ]} />
  <Note title="Unhealthy does not mean restarted">With plain Docker and Compose, a failed health check only changes a word in docker ps. The restart policy reacts when the process exits, not when it is stuck. Let the app exit when it cannot recover, watch the status from outside, or use a system that acts on it, such as Swarm or Kubernetes.</Note>
  <Code title="A careful setup for one server" src={{ 'compose.yaml': `services:
  web:
    image: ghcr.io/ana/lamp-shop:1.4.2
    restart: unless-stopped
    init: true                     # passes stop signals on, cleans up dead processes
    ports:
      - "127.0.0.1:3000:3000"      # a proxy on this server handles HTTPS
    environment:
      DATABASE_URL: \${DATABASE_URL}
    healthcheck:
      test: ["CMD", "node", "-e", "fetch('http://127.0.0.1:3000/health').then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
      interval: 10s
      timeout: 3s
      retries: 3
      start_period: 20s            # failures while booting do not count
    mem_limit: 512m
    cpus: 1
    stop_grace_period: 30s         # time to finish before it is killed
    logging:
      driver: local                # compact, and rotates by itself
      options:
        max-size: "20m"
        max-file: "5"`, 'Graceful stop (Node)': `const server = app.listen(3000)

process.on('SIGTERM', () => {
  server.close(async () => {   // no new visitors, finish the current ones
    await db.end()
    process.exit(0)
  })
  setTimeout(() => process.exit(1), 25_000).unref()  // shorter than the grace period
})`, 'Update and go back': `# change 1.4.2 to 1.4.3 in compose.yaml, then
docker compose pull
docker compose up -d --wait       # returns an error if it does not get healthy

# trouble? put 1.4.2 back and run it again
docker compose up -d --wait` }} />
  <h2>Stopping is part of the job</h2>
  <p>When Docker stops a container, it first sends a polite signal, <b>SIGTERM</b>: “please finish”. After a waiting time, 10 seconds for Linux containers unless you change it, it sends <b>SIGKILL</b>, which cannot be refused. An app that ignores the first signal always takes the full 10 seconds and then loses whatever it was doing.</p>
  <p>A common cause is a Dockerfile with <code>CMD npm start</code>. The signal goes to the shell or to npm and may never reach your app. Write <code>CMD ["node", "server.js"]</code> instead.</p>
  <h2>An image does not stay fresh</h2>
  <p>Your image contains a small Linux system and a Node version, frozen on the day you built it. Security holes are found every week, and nothing in a running container updates itself. So rebuild on a schedule, even when your own code did not change: weekly is a good habit.</p>
  <Code title="Rebuild with fresh parts" src={`docker build --pull --no-cache -t ghcr.io/ana/lamp-shop:1.4.3 .   # --pull: ask for the newest base
docker scout cves ghcr.io/ana/lamp-shop:1.4.3                   # list known holes`} />
  <h2>One machine, or many?</h2>
  <p>Everything so far protects you from a crashing <em>container</em>. The next step is a crashing <em>machine</em>.</p>
  <Machines />
  <p><b>Kubernetes</b> is a system that runs containers across many machines. You tell it the wanted state, “six copies of version 1.4.2”, and it compares wish and reality all day long, fixing the difference. That one idea gives you self-healing, rolling updates and scaling. In real life it is more patient than the picture: by default it waits about five minutes before it gives up on copies on a silent machine, in case it was only the network.</p>
  <p>Kubernetes does not need Docker on its machines. It uses the same kind of image with a smaller engine, usually containerd. So nothing you learned about images is wasted.</p>
  <h2>And what does it cost?</h2>
  <Table head={['', 'One server with Compose', 'Managed container service', 'Kubernetes']} rows={[
    ['Examples', 'A rented Linux server', 'Google Cloud Run, AWS ECS with Fargate, Azure Container Apps, Fly.io', 'Google GKE, Amazon EKS, Azure AKS, or your own'],
    ['Time to learn', 'A day or two', 'Some days', 'Weeks for the basics, and it keeps going'],
    ['A server dies', 'You are offline until you act', 'Copies start elsewhere', 'Copies start elsewhere'],
    ['Update without a gap', 'With extra work', 'Usually included', 'Included, when you add checks'],
    ['Who fixes the machines', 'You', 'The provider', 'Shared, or all of it is you'],
    ['Bill', 'Low and steady', 'By use. Cheap when quiet, watch it when busy', 'Has a base cost before the first visitor'],
    ['Freedom to move', 'Very high', 'The image moves, the settings around it do not', 'High, though each cloud has its own extras'],
  ]} />
  <Chooser />
  <p>And the database? The easiest advice for most small teams: run the web app in containers, and rent the database as a managed service. A web copy can be thrown away. A database cannot, and good backups are a job in themselves.</p>
  <Trade gain={['A bad version is stopped before customers meet it', 'Small crashes repair themselves', 'Going back takes one command, because the old image still exists', 'The same image works at every size, from one server to a cluster']} cost={['Health checks, limits and signals need thought and testing', 'Two versions live together during an update', 'You need several copies, so more memory', 'Every step up adds parts that can break and people who must know them']} />
</>

export const quizzes: Record<string, Q[]> = {
  compose: [
    { q: 'Web has “depends_on: db” in its short form. A new colleague starts the project for the first time, and web crashes with “connection refused”. Why?', options: ['Compose started web before the db container existed', 'The db container was running, but Postgres was not ready yet', 'The two containers were placed on different networks', 'Port 5432 was not published in the ports section'], answer: 1, why: 'The short form waits for “started”, not “ready”. The first start is slow because Postgres creates its files. Add a health check and condition: service_healthy. Publishing a port is not needed between services.' },
    { q: 'You run “docker compose down” and then “docker compose up -d”. What about the orders in Postgres, which uses a named volume?', options: ['They are gone, because the container was removed', 'They are gone, unless you made a backup first', 'They are still there, because down keeps volumes', 'They are still there, because down only pauses things'], answer: 2, why: 'The container really is removed and a new one is made. The data lives in the volume, and down leaves volumes alone unless you add -v.' },
  ],
  registries: [
    { q: 'Both servers say “image: lamp-shop:latest”. You push a new latest, then server B is replaced by a new machine. What runs now?', options: ['B runs the new code and A still runs the old code', 'Both run the new code, because the tag has moved', 'Both run the old code until you edit the file', 'B refuses to start, because the tags do not match'], answer: 0, why: 'A keeps the image it already pulled. B is empty, so it pulls whatever latest points to today. Same file, different code.' },
    { q: 'You build on a Mac with an Apple chip and push. The Linux server says “exec format error”. What is the best fix?', options: ['Give the start script permission to execute', 'Push the image again, since a layer was damaged', 'Install a newer version of Docker on the server', 'Build for linux/amd64 as well, then push again'], answer: 3, why: 'The programs in the image are made for arm64 and the server has an amd64 processor. Use --platform linux/amd64,linux/arm64.' },
  ],
  production: [
    { q: 'You replace four copies one at a time, without a health check. The new version starts, but answers every request with an error. What happens?', options: ['The update stops after the first bad copy', 'All four copies are replaced and the shop is down', 'Docker returns to the old version by itself', 'Only a quarter of the visitors will see errors'], answer: 1, why: 'Without a check, nothing tells the update that “started” is not “working”. It goes on politely until no good copy is left.' },
    { q: 'A web container on a Compose server hangs. The process is alive, and docker ps says “unhealthy”. It has “restart: unless-stopped”. What will Docker do?', options: ['Restart it after three failed health checks', 'Remove it and create a fresh container', 'Nothing, because the process has not exited', 'Stop sending it traffic until it recovers'], answer: 2, why: 'In plain Docker and Compose, the health status is only information. The restart policy reacts to an exit. Swarm and Kubernetes can act on failed checks.' },
  ],
}
