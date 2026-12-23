/* A small imitation of the docker command line, for teaching. It keeps a pretend machine
   in memory: images, containers, volumes and networks. Nothing here talks to real Docker.
   Where the text is ours and not Docker's, the line starts with "Playground:". */

export type Result = { out: string; err?: boolean }
export type Layer = { id: string; text: string; mb: number }
export type FileEntry = { text: string; by: string | null } // by: id of the container that wrote it
export type Files = Map<string, FileEntry>
type Def = {
  repo: string; tags: string[]; layers: Layer[]; cmd: string; kind: 'once' | 'shell' | 'serve'
  port?: number; mem: number; files?: Record<string, string>; env?: string[]; volume?: string; cwd?: string; musl?: boolean
}
export type Image = { id: string; tags: string[]; layers: Layer[]; created: number; def: Def }
export type Port = { host: number; container: number }
export type Mount = { type: 'volume' | 'bind'; name: string; target: string; ro: boolean }
export type State = 'running' | 'exited' | 'restarting'
export type Container = {
  id: string; name: string; image: string; imageId: string; def: Def; argv: string[]; cmd: string
  state: State; exitCode: number; oom: boolean; restarts: number
  created: number; started: number; finished: number; wakeAt: number | null
  ports: Port[]; mounts: Mount[]; network: string; ip: string; env: string[]
  files: Files; deleted: Set<string>; logs: string[]; logsRead: boolean
  rm: boolean; restart: string; mem: number | null; keepOpen: boolean
}
export type Volume = { name: string; anon: boolean; files: Files; created: number }
export type Network = { name: string; id: string; builtIn: boolean; subnet: number }
export type Page = { ok: boolean; title: string; body: string; from?: string }

class Fail extends Error {}
const fail = (m: string): never => { throw new Fail(m) }
const daemon = (m: string): never => fail('Error response from daemon: ' + m)
const NOTE = 'Playground: '

/** A stable pretend digest: the same text always gives the same id. */
export function hex(text: string, n = 64): string {
  let out = ''
  for (let k = 0; out.length < n; k++) {
    let h = 0x811c9dc5 ^ (k * 0x9e3779b1)
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193)
    h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 13
    out += (h >>> 0).toString(16).padStart(8, '0')
  }
  return out.slice(0, n)
}
const layer = (text: string, mb: number): Layer => ({ id: hex(text, 12), text, mb })
const short = (id: string) => id.slice(0, 12)
const size = (mb: number) => mb >= 1000 ? (mb / 1000).toFixed(2) + 'GB' : mb >= 1 ? Math.round(mb) + 'MB' : mb > 0 ? Math.round(mb * 1000) + 'kB' : '0B'

/* ---------- the pretend Docker Hub ---------- */
const DEBIAN = layer('Debian slim base files', 78), ALPINE = layer('Alpine base files', 8)
const NODE = layer('Node.js 24', 160)
const PG = '/var/lib/postgresql'
const NGINX_PAGE = 'Welcome to nginx!'
const NGINX: Omit<Def, 'tags' | 'layers'> = {
  repo: 'nginx', cmd: '/docker-entrypoint.sh nginx -g "daemon off;"', kind: 'serve', port: 80, mem: 8,
  files: { '/usr/share/nginx/html/index.html': NGINX_PAGE, '/usr/share/nginx/html/50x.html': 'An error occurred.', '/etc/nginx/nginx.conf': 'worker_processes auto;', '/etc/nginx/conf.d/default.conf': 'server { listen 80; root /usr/share/nginx/html; }' },
}
const HUB: Def[] = [
  { repo: 'hello-world', tags: ['latest'], layers: [layer('One tiny program, /hello', .01)], cmd: '/hello', kind: 'once', mem: 1 },
  { repo: 'alpine', tags: ['latest'], layers: [ALPINE], cmd: '/bin/sh', kind: 'shell', mem: 1, musl: true, files: { '/etc/alpine-release': '3', '/etc/hostname': '' } },
  { ...NGINX, tags: ['latest'], layers: [DEBIAN, layer('nginx program', 74), layer('nginx start scripts', .01)] },
  { ...NGINX, tags: ['alpine'], musl: true, layers: [ALPINE, layer('nginx program for Alpine', 44), layer('nginx start scripts', .01)] },
  { repo: 'postgres', tags: ['18', 'latest'], layers: [DEBIAN, layer('Postgres users and locales', 27), layer('Postgres 18 program', 345), layer('Postgres start script', .02)], cmd: 'docker-entrypoint.sh postgres', kind: 'serve', port: 5432, mem: 40, env: ['PG_MAJOR=18', 'PGDATA=/var/lib/postgresql/18/docker'], volume: PG },
  { repo: 'redis', tags: ['8', 'latest'], layers: [DEBIAN, layer('Redis 8 program', 58), layer('Redis start script', .01)], cmd: 'docker-entrypoint.sh redis-server', kind: 'serve', port: 6379, mem: 10, volume: '/data', cwd: '/data' },
  { repo: 'node', tags: ['24-slim'], layers: [DEBIAN, NODE], cmd: 'docker-entrypoint.sh node', kind: 'shell', mem: 30, files: { '/usr/local/bin/node': '(program)', '/usr/local/bin/npm': '(program)' } },
  { repo: 'node', tags: ['latest', '24'], layers: [DEBIAN, layer('Compilers, git and other build tools', 830), layer('Node.js 24, on the full base', 160)], cmd: 'docker-entrypoint.sh node', kind: 'shell', mem: 30, files: { '/usr/local/bin/node': '(program)', '/usr/local/bin/npm': '(program)' } },
]
const LAMP: Def = {
  repo: 'lamp-shop', tags: ['latest'], cmd: 'docker-entrypoint.sh node server.js', kind: 'serve', port: 3000, mem: 60, cwd: '/app', env: ['NODE_ENV=production'],
  layers: [DEBIAN, NODE, layer('WORKDIR /app', 0), layer('COPY package*.json ./', .05), layer('RUN npm ci --omit=dev', 24), layer('COPY . .', .2)],
  files: { '/app/package.json': '{ "name": "lamp-shop", "scripts": { "start": "node server.js" } }', '/app/package-lock.json': '{ "lockfileVersion": 3 }', '/app/server.js': '// lamp-shop: a small web shop that reads its lamps from Postgres' },
}
export const IMAGE_NAMES = HUB.flatMap(d => d.tags.map(t => `${d.repo}:${t}`))

/* ---------- reading a command line ---------- */
type Tok = { v: string; op?: boolean }
/** Split like a shell does. Operators outside quotes (&& ; > >> |) are marked. */
export function tokenize(line: string, env?: Record<string, string>): Tok[] {
  const out: Tok[] = []
  let cur = '', quote = '', open = false
  const end = () => { if (open) out.push({ v: cur }); cur = ''; open = false }
  for (let i = 0; i < line.length; i++) {
    const c = line[i], two = line.slice(i, i + 2)
    if (env && c === '$' && quote !== "'") {
      const m = line.slice(i).match(/^\$(?:\{(\w+)\}|(\w+))/)
      if (m) { cur += env[m[1] ?? m[2]] ?? ''; open = true; i += m[0].length - 1; continue }
    }
    if (quote) {
      if (c === quote) quote = ''
      else if (c === '\\' && quote === '"' && /["\\$]/.test(line[i + 1] ?? '')) cur += line[++i]
      else cur += c
    } else if (c === '"' || c === "'") { quote = c; open = true }
    else if (/\s/.test(c)) end()
    else if (['&&', '||', '>>'].includes(two)) { end(); out.push({ v: two, op: true }); i++ }
    else if (';>|<&'.includes(c)) { end(); out.push({ v: c, op: true }) }
    else { cur += c; open = true }
  }
  if (quote) fail(`${NOTE}a quote (${quote}) was opened but never closed.`)
  end()
  return out
}

type Spec = Record<string, [short: string, takesValue: boolean]>
type Flags = { has: (n: string) => boolean; all: (n: string) => string[]; one: (n: string) => string | undefined; rest: string[] }
/** early: stop at the first plain word, because what follows belongs to the container. */
function parse(name: string, args: string[], spec: Spec, early = false): Flags {
  const got: [string, string][] = [], rest: string[] = []
  const unknown = (f: string) => fail(`${NOTE}"docker ${name}" does not know ${f} here. It may exist in real Docker.\nIn the playground you can use: ${Object.entries(spec).map(([l, [s]]) => (s ? `-${s}, ` : '') + '--' + l).join('  ') || 'no flags'}`)
  for (let i = 0; i < args.length; i++) {
    const a = args[i]
    const value = (flag: string) => args[++i] ?? fail(`flag needs an argument: ${flag}\n\nUsage:  docker ${name} [OPTIONS]\n\nRun 'docker ${name} --help' for more information`)
    if (a.startsWith('--') && a.length > 2) {
      const eq = a.indexOf('='), l = eq < 0 ? a.slice(2) : a.slice(2, eq), s = spec[l] ?? unknown('--' + l)
      if (s[1]) got.push([l, eq < 0 ? value('--' + l) : a.slice(eq + 1)])
      else if (eq < 0 || a.slice(eq + 1) === 'true') got.push([l, 'true'])
      else if (a.slice(eq + 1) !== 'false') fail(`invalid argument "${a.slice(eq + 1)}" for "--${l}" flag`)
    } else if (a.startsWith('-') && a.length > 1) {
      for (let j = 1; j < a.length; j++) {
        const hit = Object.entries(spec).find(([, [s]]) => s === a[j]) ?? unknown('-' + a[j])
        if (!hit[1][1]) { got.push([hit[0], 'true']); continue }
        got.push([hit[0], a.slice(j + 1).replace(/^=/, '') || value(`'${a[j]}' in -${a[j]}`)]); break
      }
    } else { rest.push(a); if (early) { rest.push(...args.slice(i + 1)); break } }
  }
  const all = (n: string) => got.filter(g => g[0] === n).map(g => g[1])
  return { has: n => all(n).length > 0, all, one: n => all(n).at(-1), rest }
}
const need = (f: Flags, name: string, usage: string, min = 1, max = Infinity) => {
  const n = f.rest.length
  if (n >= min && n <= max) return
  const s = min === 1 ? '' : 's'
  fail(`docker: 'docker ${name}' requires ${max === min ? min : `at least ${min}`} argument${s}\n\nUsage:  docker ${name} ${usage}\n\nRun 'docker ${name} --help' for more information`)
}
const table = (rows: string[][]) => {
  const w = rows[0].map((_, i) => Math.max(...rows.map(r => r[i].length)) + 3)
  return rows.map(r => r.map((c, i) => i === r.length - 1 ? c : c.padEnd(w[i])).join('')).join('\n')
}
const clean = (path: string, cwd = '/') => {
  const out: string[] = []
  for (const p of (path.startsWith('/') ? path : cwd + '/' + path).split('/')) { if (p === '..') out.pop(); else if (p && p !== '.') out.push(p) }
  return '/' + out.join('/')
}
const NAME = /^[a-zA-Z0-9][a-zA-Z0-9_.-]+$/
const FIRST = ['brave', 'calm', 'clever', 'eager', 'gentle', 'happy', 'keen', 'lucid', 'quiet', 'sharp'], LAST = ['curie', 'darwin', 'hopper', 'lovelace', 'noether', 'raman', 'tesla', 'turing', 'wing', 'yalow']
const ROOT = ['bin', 'dev', 'etc', 'home', 'proc', 'root', 'sys', 'tmp', 'usr', 'var']

type Cmd = { argv: string[]; to?: string; append?: boolean; join: ';' | '&&' }
type Ran = { out: string; code: number; hold?: number }
const INNER = 'ls, cat, echo, env, touch, rm, pwd, whoami, hostname, getent hosts NAME, sleep, sh -c "..."'

export class MiniDocker {
  images: Image[] = []
  containers: Container[] = []
  volumes: Volume[] = []
  networks: Network[] = []
  /** Folders on the pretend host computer, for bind mounts. */
  hostDirs = new Map<string, Files>([['site', new Map([['index.html', { text: 'Hello from my own folder!', by: null }]])]])
  buildCache = new Map<string, number>()
  private now: () => number
  private newId: () => string
  private count = 0
  private subnets = 17

  constructor(opt: { now?: () => number; id?: () => string } = {}) {
    this.now = opt.now ?? Date.now
    this.newId = opt.id ?? (() => Array.from({ length: 64 }, () => Math.floor(Math.random() * 16).toString(16)).join(''))
    for (const name of ['bridge', 'host', 'none']) this.networks.push({ name, id: hex('net ' + name), builtIn: true, subnet: name === 'bridge' ? this.subnets++ : 0 })
  }

  /** Run one full command line, such as: docker run -d -p 8080:80 nginx */
  run(line: string): Result {
    try {
      this.settle()
      const text = line.trim().replace(/^\$\s+/, '').replace(/\$\((docker [^()]*)\)/g, (_, c: string) => {
        if (!/\s-\w*q/.test(c)) fail(`${NOTE}only lists of ids work inside $( ), such as $(docker ps -aq).`)
        const r = this.run(c); return r.err ? fail(r.out) : r.out.replace(/\n/g, ' ')
      })
      const toks = tokenize(text), op = toks.find(t => t.op)
      if (op) fail(/>/.test(op.v) ? `${NOTE}outside quotes, ${op.v} belongs to your own computer's shell, not to the container.\nTo write a file inside a container: docker exec NAME sh -c "echo hello > /note.txt"` : `${NOTE}one command at a time, please. "${op.v}" is not supported here.`)
      let a = toks.map(t => t.v)
      if (!a.length) return { out: '' }
      if (a[0] === 'curl') return this.curl(a.slice(1))
      if (a[0] === 'docker') a = a.slice(1)
      const r = this.command(a)
      return typeof r === 'string' ? { out: r } : r
    } catch (e) {
      if (e instanceof Fail) return { out: e.message, err: true }
      throw e
    }
  }

  /** Let time pass: sleeping containers finish, crashed ones with a restart policy try again. */
  settle() {
    for (const c of [...this.containers]) if (c.wakeAt !== null && this.now() >= c.wakeAt) {
      c.wakeAt = null
      if (c.state === 'running') this.finish(c, 0)
      else if (c.state === 'restarting') { c.restarts++; if (this.blocked(c)) c.state = 'exited'; else this.boot(c) }
    }
  }

  /** What a browser on this computer would get from http://localhost:PORT */
  visit(port: number): Page {
    this.settle()
    const c = this.containers.find(x => x.state === 'running' && x.network !== 'none' && x.ports.some(p => p.host === port))
    if (!c) return { ok: false, title: 'This site can’t be reached', body: `localhost refused to connect. Nothing is listening on port ${port}.` }
    const inside = c.ports.find(p => p.host === port)!.container, from = c.name
    if (c.argv.length || inside !== c.def.port) return { ok: false, from, title: 'This page isn’t working', body: `The connection reached ${c.name} on its port ${inside}, but no program listens there.${c.def.port && !c.argv.length ? ` ${c.def.repo} listens on ${c.def.port}.` : ''}` }
    if (c.def.repo === 'nginx') {
      const f = this.read(c, '/usr/share/nginx/html/index.html')
      return f ? { ok: true, from, title: '200 OK', body: f.text || '(an empty page)' } : { ok: false, from, title: '403 Forbidden', body: 'nginx answered, but its folder has no index.html.' }
    }
    if (c.def.repo === 'lamp-shop') {
      const url = c.env.findLast(e => e.startsWith('DATABASE_URL='))?.slice(13) ?? '', host = url.match(/^\w+:\/\/(?:[^@/]*@)?([^:/?]+)/)?.[1] ?? 'db'
      if (host === 'localhost' || host === '127.0.0.1') return { ok: false, from, title: '500 Server error', body: 'connect ECONNREFUSED 127.0.0.1:5432. Inside a container, localhost means that container itself.' }
      const db = this.peer(c, host)
      if (!db) return { ok: false, from, title: '500 Server error', body: `Lamp-shop runs, but cannot find its database: getaddrinfo ENOTFOUND ${host}` }
      if (db.def.repo !== 'postgres' || db.argv.length) return { ok: false, from, title: '500 Server error', body: `connect ECONNREFUSED ${db.ip}:5432. ${db.name} is not running Postgres.` }
      return { ok: true, from, title: '200 OK', body: `Lamp-shop: desk lamp, floor lamp, night light. (Read from ${db.name}.)` }
    }
    return { ok: false, from, title: 'This page isn’t working', body: `${c.name} answers on this port, but ${c.def.repo} does not speak the language of web pages (HTTP).` }
  }

  /** Images whose layers include this one. More than one means the layer is shared on disk. */
  sharedBy(layerId: string) { return this.images.filter(i => i.layers.some(l => l.id === layerId)) }
  usersOf(volume: string) { return this.containers.filter(c => c.mounts.some(m => m.type === 'volume' && m.name === volume)) }
  /** Disk used by all images, counting each shared layer once. */
  diskMb() { return [...new Map(this.images.flatMap(i => i.layers).map(l => [l.id, l.mb])).values()].reduce((a, b) => a + b, 0) }
  status(c: Container) {
    const t = this.ago(c.state === 'running' ? c.started : c.finished)
    return c.state === 'running' ? `Up ${t}` : c.state === 'restarting' ? `Restarting (${c.exitCode}) ${t} ago` : `Exited (${c.exitCode}) ${t} ago`
  }

  /* ---------- commands ---------- */
  private command(a: string[]): string | Result {
    let [cmd = 'help', ...args] = a
    if (['image', 'container', 'system', 'volume', 'network'].includes(cmd)) {
      const sub = args.shift(), full = `${cmd} ${sub}`
      const alias: Record<string, string> = { 'image ls': 'images', 'image list': 'images', 'image rm': 'rmi', 'image pull': 'pull', 'image build': 'build', 'image inspect': 'inspect', 'container ls': 'ps', 'container list': 'ps', 'container ps': 'ps', 'volume list': 'volume ls', 'network list': 'network ls', 'volume remove': 'volume rm', 'network remove': 'network rm' }
      const own = ['run', 'stop', 'start', 'restart', 'kill', 'rm', 'logs', 'exec', 'inspect', 'stats']
      cmd = alias[full] ?? (cmd === 'container' && own.includes(sub ?? '') ? sub! : full)
      if (!sub) fail(`${NOTE}"docker ${a[0]}" needs one more word. Type docker help to see the list.`)
    }
    if (cmd === 'help' || cmd === '--help' || cmd === '-h') return HELP
    if (cmd === 'version' || cmd === '--version' || cmd === '-v') return `${NOTE}this is a practice imitation, so it has no Docker version. On your computer: docker version`
    if (cmd === 'compose') fail(`${NOTE}Compose is not part of this imitation. See the lesson “Several containers with Compose”.`)
    const f = Object.hasOwn(this.table, cmd) ? this.table[cmd] : undefined
    if (!f) return fail(`${NOTE}"docker ${cmd}" is not something this imitation knows. It may exist in real Docker.\nType docker help to see what works here.`)
    // For run and exec, --help after the image or container name belongs to the inner command.
    if (args[0] === '--help' || (args.includes('--help') && cmd !== 'run' && cmd !== 'exec')) return HELP.split('\n').filter(l => l.trimStart().startsWith(cmd + ' ')).join('\n') || HELP
    return f(args)
  }

  private table: Record<string, (args: string[]) => string | Result> = {
    pull: args => {
      const f = parse('pull', args, { quiet: ['q', false] }); need(f, 'pull', '[OPTIONS] NAME[:TAG|@DIGEST]', 1, 1)
      const { text, ref } = this.pull(f.rest[0])
      return f.has('quiet') ? `docker.io/library/${ref}` : `${ref.includes(f.rest[0]) && !f.rest[0].includes(':') ? 'Using default tag: latest\n' : ''}${text}\ndocker.io/library/${ref}`
    },
    images: args => {
      const f = parse('images', args, { all: ['a', false], quiet: ['q', false] })
      const list = this.images.filter(i => (f.has('all') || i.tags.length) && (!f.rest[0] || i.tags.some(t => t === f.rest[0] || t.split(':')[0] === f.rest[0])))
      if (f.has('quiet')) return list.map(i => short(i.id)).join('\n')
      const rows = list.flatMap(i => (i.tags.length ? i.tags : ['<untagged>']).map(t => {
        const mb = i.layers.reduce((s, l) => s + l.mb, 0)
        return [t, short(i.id), size(mb), size(mb * .3), this.containers.some(c => c.imageId === i.id) ? 'U' : '']
      })).sort((x, y) => x[0].localeCompare(y[0]))
      return table([['IMAGE', 'ID', 'DISK USAGE', 'CONTENT SIZE', 'EXTRA'], ...rows]) + (rows.some(r => r[4]) ? '\n\nU = in use by a container' : '')
    },
    rmi: args => {
      const f = parse('rmi', args, { force: ['f', false] }); need(f, 'rmi', '[OPTIONS] IMAGE [IMAGE...]')
      return this.each(f.rest, n => {
        const i = this.image(n) ?? daemon(`No such image: ${this.ref(n)}`), byTag = i.tags.includes(this.ref(n)), users = this.containers.filter(c => c.imageId === i.id)
        if (byTag && i.tags.length > 1) { i.tags = i.tags.filter(t => t !== this.ref(n)); return `Untagged: ${this.ref(n)}` }
        if (!byTag && i.tags.length > 1 && !f.has('force')) daemon(`conflict: unable to delete ${short(i.id)} (must be forced) - image is referenced in multiple repositories`)
        const run = users.find(c => c.state !== 'exited')
        if (run) daemon(`conflict: unable to delete ${n} (cannot be forced) - image is being used by running container ${short(run.id)}`)
        if (users[0] && !f.has('force')) daemon(byTag ? `conflict: unable to remove repository reference "${n}" (must force) - container ${short(users[0].id)} is using its referenced image ${short(i.id)}` : `conflict: unable to delete ${n} (must be forced) - image is being used by stopped container ${short(users[0].id)}`)
        const gone = i.tags.map(t => `Untagged: ${t}`)
        if (users[0]) { i.tags = []; return [...gone, `${NOTE}the image lost its name, but its layers stay while container ${users[0].name} exists.`].join('\n') }
        return [...gone, ...this.dropImage(i)].join('\n')
      })
    },
    run: args => this.runContainer(args),
    ps: args => {
      const f = parse('ps', args, { all: ['a', false], quiet: ['q', false] })
      const list = this.containers.filter(c => f.has('all') || c.state !== 'exited').reverse()
      if (f.has('quiet')) return list.map(c => short(c.id)).join('\n')
      return table([['CONTAINER ID', 'IMAGE', 'COMMAND', 'CREATED', 'STATUS', 'PORTS', 'NAMES'], ...list.map(c => {
        const cmd = c.cmd.length > 20 ? c.cmd.slice(0, 19) + '…' : c.cmd
        return [short(c.id), c.image, `"${cmd}"`, this.ago(c.created) + ' ago', this.status(c), c.state === 'running' ? this.portText(c) : '', c.name]
      })])
    },
    stop: args => {
      const f = parse('stop', args, { time: ['t', true], timeout: ['', true] }); need(f, 'stop', '[OPTIONS] CONTAINER [CONTAINER...]')
      return this.each(f.rest, n => { this.halt(this.container(n)); return n })
    },
    kill: args => {
      const f = parse('kill', args, {}); need(f, 'kill', '[OPTIONS] CONTAINER [CONTAINER...]')
      return this.each(f.rest, n => {
        const c = this.container(n)
        if (c.state !== 'running') daemon(`cannot kill container: ${n}: container ${c.id} is not running`)
        this.halt(c, true); return n
      })
    },
    start: args => {
      const f = parse('start', args, {}); need(f, 'start', '[OPTIONS] CONTAINER [CONTAINER...]')
      const r = this.each(f.rest, n => this.startAgain(n))
      return typeof r === 'string' ? r : { ...r, out: `${r.out}\nError: failed to start containers: ${f.rest.join(', ')}` }
    },
    restart: args => {
      const f = parse('restart', args, { time: ['t', true] }); need(f, 'restart', '[OPTIONS] CONTAINER [CONTAINER...]')
      return this.each(f.rest, n => {
        const c = this.container(n)
        if (c.state !== 'exited') { c.state = 'exited'; c.wakeAt = null; c.finished = this.now() }
        return this.startAgain(n)
      })
    },
    rm: args => {
      const f = parse('rm', args, { force: ['f', false], volumes: ['v', false] }); need(f, 'rm', '[OPTIONS] CONTAINER [CONTAINER...]')
      return this.each(f.rest, n => {
        const c = this.container(n)
        if (c.state !== 'exited' && !f.has('force')) daemon(`cannot remove container "${c.name}": container is ${c.state}: stop the container before removing or force remove`)
        this.dropContainer(c, f.has('volumes')); return n
      })
    },
    logs: args => {
      const f = parse('logs', args, { follow: ['f', false], tail: ['n', true] }); need(f, 'logs', '[OPTIONS] CONTAINER', 1, 1)
      const c = this.container(f.rest[0]), t = f.one('tail'); c.logsRead = true
      if (t !== undefined && t !== 'all' && !/^\d+$/.test(t)) fail(`invalid argument "${t}" for "-n, --tail" flag: use a whole number or all`)
      const lines = c.logs.join('\n').split('\n'), text = (t && t !== 'all' ? lines.slice(Math.max(0, lines.length - +t)) : lines).join('\n')
      return text + (f.has('follow') && c.state === 'running' ? `\n${NOTE}real Docker would now wait here for new lines until you press Ctrl+C.` : '')
    },
    exec: args => {
      const f = parse('exec', args, { interactive: ['i', false], tty: ['t', false], env: ['e', true] }, true); need(f, 'exec', '[OPTIONS] CONTAINER COMMAND [ARG...]', 2)
      const c = this.container(f.rest[0]), argv = f.rest.slice(1)
      if (c.state === 'restarting') daemon(`Container ${c.id} is restarting, wait until the container is running`)
      if (c.state !== 'running') daemon(`container ${c.id} is not running`)
      if (/^(\/bin\/)?(sh|bash|ash)$/.test(argv[0]) && argv.length === 1) fail(`${NOTE}it cannot hold a shell open inside a container. Give the command directly, for example:\ndocker exec ${c.name} ls /\ndocker exec ${c.name} sh -c "echo hello > /note.txt"`)
      this.check(argv, c.def)
      const r = this.inner(c, argv, f.all('env'))
      return { out: r.hold === undefined ? r.out : `${NOTE}that command would only wait, so it was skipped.`, ...(r.code ? { err: true } : {}) }
    },
    inspect: args => {
      const f = parse('inspect', args, {}); need(f, 'inspect', '[OPTIONS] NAME|ID [NAME|ID...]')
      return JSON.stringify(f.rest.map(n => this.describe(n)), null, 2)
    },
    'volume create': args => {
      const f = parse('volume create', args, {}); need(f, 'volume create', '[OPTIONS] [VOLUME]', 0, 1)
      const n = f.rest[0]
      if (n !== undefined) this.checkVolume(n)
      return this.volume(n ?? this.newId(), n === undefined).name
    },
    'volume ls': args => {
      const f = parse('volume ls', args, { quiet: ['q', false] })
      return f.has('quiet') ? this.volumes.map(v => v.name).join('\n') : table([['DRIVER', 'VOLUME NAME'], ...this.volumes.map(v => ['local', v.name])])
    },
    'volume rm': args => {
      const f = parse('volume rm', args, { force: ['f', false] }); need(f, 'volume rm', '[OPTIONS] VOLUME [VOLUME...]')
      return this.each(f.rest, n => {
        const v = this.volumes.find(x => x.name === n), users = this.usersOf(n)
        if (!v) return f.has('force') ? n : daemon(`get ${n}: no such volume`)
        if (users.length) daemon(`remove ${n}: volume is in use - [${users.map(c => c.id).join(', ')}]`)
        this.volumes = this.volumes.filter(x => x !== v); return n
      })
    },
    'volume inspect': args => JSON.stringify(args.map(n => this.describe(n, 'volume')), null, 2),
    'volume prune': args => {
      const f = parse('volume prune', args, { force: ['f', false], all: ['a', false] })
      if (!f.has('force')) return this.ask(`This will remove ${f.has('all') ? 'all' : 'anonymous'} local volumes not used by at least one container.`)
      const gone = this.pruneVolumes(f.has('all'))
      return (gone.length ? `Deleted Volumes:\n${gone.join('\n')}\n\n` : '') + 'Total reclaimed space: 0B'
    },
    'network create': args => {
      const f = parse('network create', args, { driver: ['d', true] }); need(f, 'network create', '[OPTIONS] NETWORK', 1, 1)
      const n = f.rest[0]
      if ((f.one('driver') ?? 'bridge') !== 'bridge') fail(`${NOTE}only the bridge driver is imitated here.`)
      if (!/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(n)) daemon(`invalid network name "${n}"`)
      if (this.networks.some(x => x.name === n)) daemon(`network with name ${n} already exists`)
      const net = { name: n, id: this.newId(), builtIn: false, subnet: this.subnets++ }
      this.networks.push(net); return net.id
    },
    'network ls': args => {
      const f = parse('network ls', args, { quiet: ['q', false] })
      return f.has('quiet') ? this.networks.map(n => short(n.id)).join('\n') : table([['NETWORK ID', 'NAME', 'DRIVER', 'SCOPE'], ...this.networks.map(n => [short(n.id), n.name, n.name === 'none' ? 'null' : n.name === 'host' ? 'host' : 'bridge', 'local'])])
    },
    'network rm': args => {
      const f = parse('network rm', args, { force: ['f', false] }); need(f, 'network rm', 'NETWORK [NETWORK...]')
      return this.each(f.rest, n => {
        const net = this.networks.find(x => x.name === n || short(x.id) === n || x.id === n) ?? daemon(`network ${n} not found`)
        if (net.builtIn) daemon(`${net.name} is a pre-defined network and cannot be removed`)
        const on = this.containers.filter(c => c.network === net.name && c.state === 'running')
        if (on.length) daemon(`error while removing network: network ${n} has active endpoints (${on.map(c => `name:"${c.name}" id:"${short(c.id)}"`).join(', ')})`)
        this.networks = this.networks.filter(x => x !== net); return n
      })
    },
    'network inspect': args => JSON.stringify(args.map(n => this.describe(n, 'network')), null, 2),
    stats: args => {
      const f = parse('stats', args, { 'no-stream': ['', false], all: ['a', false] })
      const list = f.rest.length ? f.rest.map(n => this.container(n)) : this.containers.filter(c => c.state === 'running')
      return table([['CONTAINER ID', 'NAME', 'CPU %', 'MEM USAGE / LIMIT', 'MEM %'], ...list.map(c => {
        const on = c.state === 'running', use = on ? c.def.mem : 0, max = c.mem ?? 8192
        return [short(c.id), c.name, on ? '0.02%' : '0.00%', `${use}MiB / ${max >= 1024 ? +(max / 1024).toFixed(2) + 'GiB' : max + 'MiB'}`, (use / max * 100).toFixed(2) + '%']
      })]) + (f.has('no-stream') ? '' : `\n${NOTE}these are typical numbers, shown once. Real Docker keeps updating them until you press Ctrl+C.`)
    },
    'container prune': args => {
      if (!parse('container prune', args, { force: ['f', false] }).has('force')) return this.ask('This will remove all stopped containers.')
      const gone = this.pruneContainers()
      return (gone.length ? `Deleted Containers:\n${gone.join('\n')}\n\n` : '') + 'Total reclaimed space: 0B'
    },
    'image prune': args => {
      const f = parse('image prune', args, { force: ['f', false], all: ['a', false] })
      if (!f.has('force')) return this.ask(f.has('all') ? 'This will remove all images without at least one container associated to them.' : 'This will remove all dangling images.')
      const before = this.diskMb(), gone = this.pruneImages(f.has('all'))
      return (gone.length ? `Deleted Images:\n${gone.join('\n')}\n\n` : '') + `Total reclaimed space: ${size(before - this.diskMb())}`
    },
    'system prune': args => {
      const f = parse('system prune', args, { force: ['f', false], all: ['a', false], volumes: ['', false] }), all = f.has('all')
      if (!f.has('force')) return this.ask(['This will remove:', '  - all stopped containers', '  - all networks not used by at least one container', ...(f.has('volumes') ? ['  - all anonymous volumes not used by at least one container'] : []), all ? '  - all images without at least one container associated to them' : '  - all dangling images', all ? '  - all build cache' : '  - unused build cache'].join('\n'))
      const disk = () => { const m = new Map(this.buildCache); this.images.forEach(i => i.layers.forEach(l => m.set(l.id, l.mb))); return [...m.values()].reduce((x, y) => x + y, 0) }
      const before = disk(), con = this.pruneContainers()
      const nets = this.networks.filter(n => !n.builtIn && !this.containers.some(c => c.network === n.name)).map(n => n.name)
      this.networks = this.networks.filter(n => !nets.includes(n.name))
      const vols = f.has('volumes') ? this.pruneVolumes(false) : [], imgs = this.pruneImages(all)
      this.buildCache.clear()
      const part = (t: string, l: string[]) => l.length ? `Deleted ${t}:\n${l.join('\n')}\n\n` : ''
      return part('Containers', con) + part('Networks', nets) + part('Volumes', vols) + part('Images', imgs) + `Total reclaimed space: ${size(before - disk())}`
    },
    build: args => {
      const f = parse('build', args, { tag: ['t', true], 'no-cache': ['', false] })
      if (f.rest.length !== 1) fail(`ERROR: docker: 'docker build' requires 1 argument\n\nUsage:  docker build [OPTIONS] PATH | URL | -\n\n${NOTE}the missing part is usually the dot at the end. It means “this folder”.`)
      const where = f.rest[0].replace(/^\.\//, '').replace(/\/$/, '')
      if (!['.', '', 'lamp-shop'].includes(where)) fail(`ERROR: failed to build: unable to prepare context: path "${f.rest[0]}" not found\n${NOTE}the only project here is lamp-shop. Use a dot: docker build -t lamp-shop .`)
      const tags = f.all('tag')
      if (!tags.length) fail(`${NOTE}give the image a name, or you will have trouble finding it later: docker build -t lamp-shop .`)
      for (const t of tags) if (!/^[a-z0-9]+([._-][a-z0-9]+)*(:[\w][\w.-]*)?$/.test(t)) fail(`ERROR: failed to build: invalid tag "${t}": ${/[A-Z]/.test(t.split(':')[0]) ? 'repository name must be lowercase' : 'invalid reference format'}`)
      const refs = tags.map(t => this.ref(t))
      const official = refs.find(r => HUB.some(d => d.repo === r.split(':')[0]))
      if (official) fail(`${NOTE}please use another name than ${official}, so it is not mixed up with the official image.`)
      const have = new Set([...this.buildCache.keys(), ...this.images.flatMap(i => i.layers.map(l => l.id))]), fresh = f.has('no-cache')
      const cached = (l: Layer, base = false) => have.has(l.id) && (base || !fresh)
      const lines = ['#1 [internal] load build definition from Dockerfile', '#1 DONE 0.0s', '', '#2 [internal] load metadata for docker.io/library/node:24-slim', '#2 DONE 0.6s', '', '#3 [1/5] FROM docker.io/library/node:24-slim', LAMP.layers.slice(0, 2).every(l => cached(l, true)) ? '#3 CACHED' : '#3 DONE 6.2s']
      LAMP.layers.slice(2).forEach((l, i) => lines.push('', `#${i + 4} [${i + 2}/5] ${l.text}`, cached(l) ? `#${i + 4} CACHED` : `#${i + 4} DONE ${l.mb > 1 ? '7.4' : '0.1'}s`))
      LAMP.layers.forEach(l => this.buildCache.set(l.id, l.mb))
      let img = this.images.find(i => i.def.repo === 'lamp-shop')
      if (!img) { img = { id: hex('lamp-shop image'), tags: [], layers: LAMP.layers, created: this.now(), def: LAMP }; this.images.push(img) }
      for (const r of refs) { this.images.forEach(i => { i.tags = i.tags.filter(t => t !== r) }); img.tags.push(r) }
      return [...lines, '', '#8 exporting to image', ...refs.map(r => `#8 naming to docker.io/library/${r} done`), '#8 DONE 0.3s'].join('\n')
    },
  }

  /* ---------- run ---------- */
  private runContainer(args: string[]): Result {
    const f = parse('run', args, { detach: ['d', false], interactive: ['i', false], tty: ['t', false], name: ['', true], publish: ['p', true], env: ['e', true], volume: ['v', true], network: ['', true], net: ['', true], rm: ['', false], restart: ['', true], memory: ['m', true] }, true)
    need(f, 'run', '[OPTIONS] IMAGE [COMMAND] [ARG...]')
    const stop = (m: string): never => fail(`docker: ${m}\n\nRun 'docker run --help' for more information`)
    const refuse = (m: string): never => stop('Error response from daemon: ' + m)
    const [wanted, ...argv] = f.rest
    if (argv[0]?.startsWith('-')) fail(`${NOTE}"${argv[0]}" comes after the image name, so Docker would hand it to the program inside the container.\nPut flags before the image: docker run ${argv[0]} ... ${wanted}`)

    // Check everything first. A command that fails must leave nothing behind (except a finished download).
    const name = f.one('name')
    if (name !== undefined && !NAME.test(name)) refuse(`Invalid container name (${name}), only [a-zA-Z0-9][a-zA-Z0-9_.-] are allowed`)
    const ports = f.all('publish').map(p => this.port(p, stop))
    const mounts = f.all('volume').map(v => this.mount(v, refuse))
    mounts.forEach((m, i) => { if (mounts.findIndex(x => x.target === m.target) !== i) refuse(`Duplicate mount point: ${m.target}`) })
    const restart = f.one('restart') ?? 'no'
    if (!/^(no|always|unless-stopped|on-failure(:\d+)?)$/.test(restart)) refuse(`invalid restart policy: unknown policy '${restart}'; use one of 'no', 'always', 'on-failure', or 'unless-stopped'`)
    if (f.has('rm') && restart !== 'no') stop('conflicting options: cannot specify both --restart and --rm')
    const mem = f.one('memory') === undefined ? null : this.memory(f.one('memory')!, stop, refuse)
    const env = f.all('env').filter(e => e.includes('='))
    const network = f.one('network') ?? f.one('net') ?? 'bridge'
    if (network === 'host' || network.startsWith('container:')) fail(`${NOTE}--network ${network} is not imitated here. Use your own network: docker network create shop-net`)

    const ref = this.ref(wanted)
    const def = this.image(wanted)?.def ?? this.lookup(ref, `Unable to find image '${ref}' locally\ndocker: `)
    this.check(argv, def)
    let text = ''
    if (!this.image(wanted)) text = `Unable to find image '${ref}' locally\n${this.pull(wanted).text}\n`
    const img = this.image(wanted)!
    const bad = (m: string): never => fail(`${text}docker: Error response from daemon: ${m}\n\nRun 'docker run --help' for more information`)
    const twin = this.containers.find(c => c.name === name)
    if (twin) bad(`Conflict. The container name "/${name}" is already in use by container "${twin.id}". You have to remove (or rename) that container to be able to reuse that name.`)
    if (!this.networks.some(n => n.name === network)) bad(`failed to set up container networking: network ${network} not found`)
    const id = this.newId(), called = name ?? this.pickName()
    const taken = ports.find((p, i) => this.portUsed(p.host) || ports.findIndex(x => x.host === p.host) !== i)
    if (taken) bad(this.clash(called, id, taken.host))

    for (const m of mounts) if (m.type === 'volume') this.volume(m.name, false); else if (!this.hostDirs.has(m.name)) this.hostDirs.set(m.name, new Map())
    if (def.volume && !mounts.some(m => m.target === def.volume)) mounts.push({ type: 'volume', name: this.volume(this.newId(), true).name, target: def.volume, ro: false })
    // An empty volume starts with a copy of what the image has at that place.
    for (const m of mounts) if (m.type === 'volume') {
      const v = this.volumes.find(x => x.name === m.name)!
      if (!v.files.size) for (const [p, t] of Object.entries(def.files ?? {})) if (p.startsWith(m.target + '/')) v.files.set(p.slice(m.target.length + 1), { text: t, by: null })
    }
    const now = this.now()
    const c: Container = {
      id, name: called, image: wanted, imageId: img.id, def, argv, cmd: argv.length ? argv.join(' ') : def.cmd,
      state: 'running', exitCode: 0, oom: false, restarts: 0, created: now, started: now, finished: now, wakeAt: null,
      ports, mounts, network, ip: '', env, files: new Map(), deleted: new Set(), logs: [], logsRead: false,
      rm: f.has('rm'), restart, mem, keepOpen: f.has('detach') && (f.has('tty') || f.has('interactive')),
    }
    this.containers.push(c)
    this.boot(c)
    if (f.has('detach')) return { out: text + id }
    const running = (c.state as State) === 'running'
    const shell = def.kind === 'shell' && !argv.length || /^(\/bin\/)?(sh|bash|ash)$/.test(argv[0] ?? '') && argv.length === 1
    if (shell && f.has('interactive')) text += `${NOTE}it cannot hold a shell open, so it is as if you typed exit straight away.\n`
    if (c.logs.length) c.logsRead = true
    const tail = running ? `\n${NOTE}real Docker would stay attached here until you press Ctrl+C, which stops the container. It is left running for you. Add -d to run in the background.` : ''
    return { out: (text + c.logs.join('\n') + tail).trimEnd(), ...(c.exitCode && !running ? { err: true } : {}) }
  }

  private port(p: string, stop: (m: string) => never): Port {
    const m = p.match(/^(?:(?:\d{1,3}\.){3}\d{1,3}:)?(?:(\d+):)?(\d+)(?:\/tcp)?$/)
    if (!m) return /^[\d.:-]+(\/udp)?$/.test(p) && /\d-\d|udp/.test(p) ? fail(`${NOTE}port ranges and UDP are not imitated here. Use one pair, such as -p 8080:80`) : stop(`invalid publish opts format (should be host:container, such as 8080:80): ${p}`)
    const ok = (s: string, w: string) => +s >= 1 && +s <= 65535 ? +s : stop(`invalid ${w}: ${s}`)
    let host = m[1] === undefined ? 0 : ok(m[1], 'hostPort')
    if (!host) for (host = 32768; this.portUsed(host);) host++
    return { host, container: ok(m[2], 'containerPort') }
  }
  private mount(v: string, refuse: (m: string) => never): Mount {
    const m = v.match(/^((?:[A-Za-z]:[\\/])?[^:]*):([^:]*)(?::([^:]+))?$/)
    if (!m) return v.startsWith('/') && !v.includes(':') ? { type: 'volume', name: this.anonFor(), target: clean(v), ro: false } : refuse(`invalid volume specification: '${v}'`)
    const [, src, target, mode] = m
    if (!src || !target) refuse(`invalid spec: ${v}: empty section between colons`)
    if (!target.startsWith('/')) refuse(`invalid volume specification: '${v}': invalid mount config for type "volume": invalid mount path: '${target}' mount path must be absolute`)
    if (clean(target) === '/') refuse(`invalid volume specification: '${v}': invalid mount config for type "volume": invalid specification: destination can't be '/'`)
    if (mode && mode !== 'ro' && mode !== 'rw') refuse(`invalid mode: ${mode}`)
    const bind = /^[./~$%\\]|^[A-Za-z]:[\\/]/.test(src)
    if (!bind) this.checkVolume(src, `create ${src}: `)
    const name = bind ? src.replace(/^(\$\{?PWD\}?|%cd%|\.)(?=[\\/]|$)/i, '').replace(/\\/g, '/').replace(/^\/(?=.)/, src.startsWith('/') ? '/' : '').replace(/(.)\/$/, '$1') || 'this folder' : src
    return { type: bind ? 'bind' : 'volume', name, target: clean(target), ro: mode === 'ro' }
  }
  private anonFor() { return this.newId() }
  private memory(s: string, stop: (m: string) => never, refuse: (m: string) => never): number {
    const m = s.toLowerCase().match(/^(\d+(?:\.\d+)?)\s*([bkmg]?)b?$/)
    if (!m) return stop(`invalid argument "${s}" for "-m, --memory" flag: invalid size: '${s}'`)
    const mb = +m[1] * ({ '': 1 / 1048576, b: 1 / 1048576, k: 1 / 1024, m: 1, g: 1024 } as Record<string, number>)[m[2]]
    return mb < 6 ? refuse('Minimum memory limit allowed is 6MB') : Math.round(mb)
  }
  private checkVolume(n: string, pre = `create ${n}: `) {
    if (n.length < 2) daemon(`${pre}volume name is too short, names should be at least two alphanumeric characters`)
    if (!NAME.test(n)) daemon(`${pre}"${n}" includes invalid characters for a local volume name, only "[a-zA-Z0-9][a-zA-Z0-9_.-]" are allowed. If you intended to pass a host directory, use absolute path`)
  }
  private volume(name: string, anon: boolean): Volume {
    let v = this.volumes.find(x => x.name === name)
    if (!v) { v = { name, anon: anon || /^[0-9a-f]{64}$/.test(name), files: new Map(), created: this.now() }; this.volumes.push(v) }
    return v
  }
  private pickName(): string {
    for (;;) { const k = this.count++, n = `${FIRST[k * 3 % 10]}_${LAST[(k * 7 + Math.floor(k / 10)) % 10]}${k > 99 ? k : ''}`; if (!this.containers.some(c => c.name === n)) return n }
  }
  private portUsed(host: number) { return this.containers.some(c => c.state === 'running' && c.network !== 'none' && c.ports.some(p => p.host === host)) }
  private clash(name: string, id: string, port: number) { return `failed to set up container networking: driver failed programming external connectivity on endpoint ${name} (${id}): Bind for 0.0.0.0:${port} failed: port is already allocated` }
  private blocked(c: Container): string | null {
    if (!this.networks.some(n => n.name === c.network)) return `failed to set up container networking: network ${c.network} not found`
    const p = c.network === 'none' ? undefined : c.ports.find(x => this.portUsed(x.host))
    return p ? this.clash(c.name, c.id, p.host) : null
  }

  /* ---------- the life of a container ---------- */
  private startAgain(n: string) {
    const c = this.container(n)
    if (c.state === 'running') return n
    const why = this.blocked(c)
    if (why) daemon(why)
    c.restarts = 0; this.boot(c); return n
  }
  private boot(c: Container) {
    const net = this.networks.find(n => n.name === c.network)!, d = c.def
    const used = new Set(this.containers.filter(x => x !== c && x.state === 'running').map(x => x.ip))
    let last = 2; while (used.has(`172.${net.subnet}.0.${last}`)) last++
    c.ip = net.name === 'none' ? '' : `172.${net.subnet}.0.${last}`
    Object.assign(c, { state: 'running', started: this.now(), exitCode: 0, oom: false, wakeAt: null })
    if (c.mem !== null && c.mem < d.mem && !c.argv.length) { c.oom = true; return this.finish(c, 137) }
    if (c.argv.length) {
      if (/^(\/bin\/)?(sh|bash|ash)$/.test(c.argv[0]) && c.argv.length === 1) return c.keepOpen ? undefined : this.finish(c, 0)
      const r = this.inner(c, c.argv)
      if (r.out) c.logs.push(r.out)
      if (r.hold === undefined) return this.finish(c, r.code)
      c.wakeAt = r.hold === Infinity ? null : this.now() + r.hold * 1000
      return
    }
    if (d.kind === 'once') { c.logs.push(HELLO); return this.finish(c, 0) }
    if (d.kind === 'shell') return c.keepOpen ? undefined : this.finish(c, 0)
    if (d.repo === 'postgres') return this.bootPostgres(c)
    c.logs.push(d.repo === 'nginx' ? '/docker-entrypoint.sh: Configuration complete; ready for start up\n[notice] 1#1: start worker processes'
      : d.repo === 'redis' ? '1:M * Running mode=standalone, port=6379.\n1:M * Ready to accept connections tcp'
        : 'lamp-shop listening on http://0.0.0.0:3000')
  }
  private bootPostgres(c: Container) {
    const env = Object.fromEntries(c.env.map(e => [e.slice(0, e.indexOf('=')), e.slice(e.indexOf('=') + 1)])), mark = PG + '/18/docker/PG_VERSION'
    const old = this.read(c, mark)
    if (!old && !env.POSTGRES_PASSWORD && env.POSTGRES_HOST_AUTH_METHOD !== 'trust') { c.logs.push(PG_NO_PASSWORD); return this.finish(c, 1) }
    if (!old && c.mounts.some(m => m.target === PG + '/data')) { c.logs.push(PG_OLD_MOUNT); return this.finish(c, 1) }
    if (old) c.logs.push('PostgreSQL Database directory appears to contain a database; Skipping initialization')
    else if (this.write(c, mark, '18')) { c.logs.push('initdb: error: could not write to the data folder: Read-only file system'); return this.finish(c, 1) }
    else c.logs.push('PostgreSQL init process complete; ready for start up.')
    c.logs.push('LOG:  database system is ready to accept connections')
  }
  private finish(c: Container, code: number) {
    Object.assign(c, { state: 'exited', exitCode: code, finished: this.now(), wakeAt: null, ip: '' })
    const max = c.restart.startsWith('on-failure') ? (code ? +(c.restart.split(':')[1] ?? Infinity) : 0) : c.restart === 'no' ? 0 : Infinity
    if (c.restarts < max) { c.state = 'restarting'; c.wakeAt = this.now() + Math.min(60000, 1000 * 2 ** Math.min(c.restarts, 6)) }
    else if (c.rm) this.dropContainer(c, true)
  }
  /** Stop on request. A restart policy does not bring it back. */
  private halt(c: Container, kill = false) {
    if (c.state === 'exited') return
    if (c.state === 'running') c.exitCode = kill || c.argv.length || c.def.kind === 'shell' ? 137 : 0
    Object.assign(c, { state: 'exited', finished: this.now(), wakeAt: null, ip: '' })
    if (c.rm) this.dropContainer(c, true)
  }
  private dropContainer(c: Container, volumes: boolean) {
    const mine = c.mounts.filter(m => m.type === 'volume').map(m => m.name)
    this.containers = this.containers.filter(x => x !== c)
    if (volumes) this.volumes = this.volumes.filter(v => !(v.anon && mine.includes(v.name) && !this.usersOf(v.name).length))
  }
  private dropImage(i: Image): string[] {
    this.images = this.images.filter(x => x !== i)
    return [`Deleted: sha256:${i.id}`, ...i.layers.filter(l => !this.sharedBy(l.id).length).reverse().map(l => `Deleted: sha256:${hex(l.id)}`)]
  }
  private pruneContainers() { const gone = this.containers.filter(c => c.state === 'exited'); gone.forEach(c => this.dropContainer(c, false)); return gone.map(c => c.id) }
  private pruneImages(all: boolean) { return this.images.filter(i => (all || !i.tags.length) && !this.containers.some(c => c.imageId === i.id)).flatMap(i => [...i.tags.map(t => `untagged: ${t}`), ...this.dropImage(i).map(s => s.toLowerCase())]) }
  private pruneVolumes(all: boolean) { const gone = this.volumes.filter(v => (all || v.anon) && !this.usersOf(v.name).length); this.volumes = this.volumes.filter(v => !gone.includes(v)); return gone.map(v => v.name) }
  private ask(what: string): Result { return { out: `WARNING! ${what}\nAre you sure you want to continue? [y/N]\n${NOTE}it cannot wait for your answer, so nothing was removed. Add -f to say yes in advance.`, err: true } }
  /** Like docker: try each name, report each problem, carry on. */
  private each(names: string[], fn: (n: string) => string): string | Result {
    let err = false
    const out = names.map(n => { try { return fn(n) } catch (e) { if (!(e instanceof Fail)) throw e; err = true; return e.message } }).join('\n')
    return err ? { out, err } : out
  }

  /* ---------- finding things ---------- */
  private ref(n: string) { const s = n.replace(/^docker\.io\//, '').replace(/^library\//, ''); return s.includes(':') ? s : s + ':latest' }
  private image(n: string) { const r = this.ref(n); return this.images.find(i => i.tags.includes(r)) ?? (/^(sha256:)?[0-9a-f]{4,64}$/.test(n) ? this.images.find(i => i.id.startsWith(n.replace('sha256:', ''))) : undefined) }
  private container(n: string): Container { return this.containers.find(c => c.name === n.replace(/^\//, '')) ?? (/^[0-9a-f]+$/.test(n) ? this.containers.find(c => c.id.startsWith(n)) : undefined) ?? daemon(`No such container: ${n}`) }
  private lookup(ref: string, pre = ''): Def {
    const [repo, tag] = ref.split(':'), d = HUB.find(x => x.repo === repo && x.tags.includes(tag))
    if (d) return d
    if (repo === 'lamp-shop') return fail(`${pre}Error response from daemon: pull access denied for lamp-shop, repository does not exist or may require 'docker login'\n${NOTE}lamp-shop is your own project, so build it first: docker build -t lamp-shop .`)
    if (!/^[a-z0-9]+([._/-][a-z0-9]+)*$/.test(repo)) return fail('invalid reference format' + (/[A-Z]/.test(repo) ? `: repository name (${repo}) must be lowercase` : ''))
    return fail(`${NOTE}it has no image called ${ref}. It may exist on Docker Hub. Here you can use:\n${IMAGE_NAMES.join('  ')}`)
  }
  private pull(n: string): { text: string; image: Image; ref: string } {
    const ref = this.ref(n), def = this.lookup(ref), tag = ref.split(':')[1]
    const id = hex(def.repo + def.tags.join() + ' image')
    let image = this.images.find(i => i.id === id)
    const fresh = image?.tags.includes(ref), have = new Set([...this.buildCache.keys(), ...this.images.flatMap(i => i.layers.map(l => l.id))])
    const lines = fresh ? [] : def.layers.map(l => `${l.id}: ${have.has(l.id) ? 'Already exists' : 'Pull complete'}`)
    if (!image) { image = { id, tags: [], layers: def.layers, created: this.now(), def }; this.images.push(image) }
    if (!fresh) image.tags.push(ref)
    return { ref, image, text: [`${tag}: Pulling from library/${def.repo}`, ...lines, `Digest: sha256:${hex(id)}`, `Status: ${fresh ? 'Image is up to date' : 'Downloaded newer image'} for ${ref}`].join('\n') }
  }
  /** A running container that `c` can find by name. Works only on a network you made yourself. */
  private peer(c: Container, host: string) { return ['bridge', 'none'].includes(c.network) ? undefined : this.containers.find(x => x.state === 'running' && x.network === c.network && (x.name === host || short(x.id) === host)) }
  private portText(c: Container) {
    const p = c.network === 'none' ? [] : c.ports.map(x => `0.0.0.0:${x.host}->${x.container}/tcp`)
    return [...p, ...(c.def.port && !c.ports.some(x => x.container === c.def.port) ? [`${c.def.port}/tcp`] : [])].join(', ')
  }
  private ago(t: number) {
    const s = Math.max(0, Math.floor((this.now() - t) / 1000)), m = Math.floor(s / 60), h = Math.floor(m / 60)
    return s < 1 ? 'Less than a second' : s === 1 ? '1 second' : s < 60 ? `${s} seconds` : m === 1 ? 'About a minute' : m < 60 ? `${m} minutes` : h === 1 ? 'About an hour' : `${h} hours`
  }
  private describe(n: string, only?: 'volume' | 'network'): object {
    const c = only ? undefined : this.containers.find(x => x.name === n || (/^[0-9a-f]{4,}$/.test(n) && x.id.startsWith(n)))
    if (c) return {
      Id: c.id, Name: '/' + c.name, Image: c.image, State: { Status: c.state, ExitCode: c.exitCode, OOMKilled: c.oom }, RestartCount: c.restarts,
      Config: { Cmd: c.cmd, Env: this.envOf(c) },
      HostConfig: { Memory: (c.mem ?? 0) * 1048576, RestartPolicy: c.restart, PortBindings: Object.fromEntries(c.ports.map(p => [`${p.container}/tcp`, String(p.host)])) },
      Mounts: c.mounts.map(m => ({ Type: m.type, [m.type === 'bind' ? 'Source' : 'Name']: m.name, Destination: m.target, RW: !m.ro })),
      Networks: { [c.network]: { IPAddress: c.ip } },
    }
    const i = only ? undefined : this.image(n)
    if (i) return { Id: 'sha256:' + i.id, RepoTags: i.tags, Config: { Cmd: i.def.cmd, Env: i.def.env ?? [], ExposedPorts: i.def.port ? [`${i.def.port}/tcp`] : [], Volumes: i.def.volume ? [i.def.volume] : [] }, Layers: i.layers.map(l => `${l.id} ${l.text}`) }
    const v = only === 'network' ? undefined : this.volumes.find(x => x.name === n)
    if (v) return { Name: v.name, Driver: 'local', Mountpoint: `/var/lib/docker/volumes/${v.name}/_data`, Scope: 'local' }
    const w = only === 'volume' ? undefined : this.networks.find(x => x.name === n || x.id === n || short(x.id) === n)
    if (w) return { Name: w.name, Id: w.id, Driver: w.name === 'none' ? 'null' : w.name === 'host' ? 'host' : 'bridge', Containers: this.containers.filter(x => x.network === w.name && x.state === 'running').map(x => ({ Name: x.name, IPv4Address: x.ip })) }
    return fail(only ? `Error response from daemon: ${only === 'volume' ? `get ${n}: no such volume` : `network ${n} not found`}` : `[]\nerror: no such object: ${n}`)
  }
  private curl(a: string[]): Result {
    const url = a.find(x => !x.startsWith('-')) ?? '', m = url.match(/^(?:http:\/\/)?(?:localhost|127\.0\.0\.1)(?::(\d+))?\/?$/)
    if (!m) return { out: `${NOTE}curl only works for this pretend computer, for example: curl localhost:8080`, err: true }
    const p = this.visit(+(m[1] ?? 80))
    return p.ok ? { out: p.body } : { out: p.from ? `${p.title}\n${p.body}` : `curl: (7) Failed to connect to localhost port ${m[1] ?? 80}: Could not connect to server`, err: true }
  }

  /* ---------- files and commands inside a container ---------- */
  /** Finds what really holds a path: a mounted volume or folder, or the container itself. */
  private at(c: Container, path: string) {
    const m = c.mounts.filter(x => path === x.target || path.startsWith(x.target + '/')).sort((a, b) => b.target.length - a.target.length)[0]
    if (!m) return null
    return { ro: m.ro, key: path.slice(m.target.length + 1), files: m.type === 'volume' ? this.volumes.find(v => v.name === m.name)!.files : this.hostDirs.get(m.name)! }
  }
  private read(c: Container, path: string): FileEntry | undefined {
    const m = this.at(c, path)
    if (m) return m.files.get(m.key)
    return c.files.get(path) ?? (!c.deleted.has(path) && c.def.files?.[path] !== undefined ? { text: c.def.files[path], by: null } : undefined)
  }
  /** Returns the reason when it cannot write. */
  private write(c: Container, path: string, text: string): string | null {
    const m = this.at(c, path)
    if (m?.ro) return 'Read-only file system'
    if (m ? !m.key : this.list(c, path)) return 'Is a directory'
    if (m) m.files.set(m.key, { text, by: c.id })
    else { c.files.set(path, { text, by: c.id }); c.deleted.delete(path) }
    return null
  }
  /** Every visible file path in the container. */
  private paths(c: Container): string[] {
    const own = [...Object.keys(c.def.files ?? {}).filter(p => !c.deleted.has(p)), ...c.files.keys()].filter(p => !this.at(c, p))
    const mounted = c.mounts.flatMap(m => [...(m.type === 'volume' ? this.volumes.find(v => v.name === m.name)!.files : this.hostDirs.get(m.name)!).keys()].map(k => `${m.target}/${k}`)).filter(p => this.read(c, p))
    return [...new Set([...own, ...mounted])]
  }
  /** Names in a folder, or null when there is no such folder. */
  private list(c: Container, dir: string): string[] | null {
    const base = dir === '/' ? '/' : dir + '/', dirs = [...c.mounts.map(m => m.target), ...(c.def.cwd ? [c.def.cwd] : []), ...(c.def.volume ? [c.def.volume] : []), ...ROOT.map(r => '/' + r)]
    const under = [...this.paths(c), ...Object.keys(c.def.files ?? {}).map(p => p.slice(0, p.lastIndexOf('/'))), ...dirs].filter(p => p.startsWith(base) && p !== base)
    return under.length || dirs.includes(dir) || Object.keys(c.def.files ?? {}).some(p => p.slice(0, p.lastIndexOf('/')) === dir) ? [...new Set(under.map(p => p.slice(base.length).split('/')[0]))].sort() : null
  }
  private envOf(c: Container, extra: string[] = []) {
    const m = new Map<string, string>([['PATH', '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin'], ['HOSTNAME', short(c.id)]])
    for (const e of [...(c.def.env ?? []), ...c.env, ...extra]) { const i = e.indexOf('='); if (i > 0) m.set(e.slice(0, i), e.slice(i + 1)) }
    return [...m].map(([k, v]) => `${k}=${v}`)
  }
  private script(text: string, env: Record<string, string> = {}): Cmd[] {
    const out: Cmd[] = []; let cur: Cmd = { argv: [], join: ';' }
    const toks = tokenize(text, env)
    for (let i = 0; i < toks.length; i++) {
      const t = toks[i]
      if (!t.op) cur.argv.push(t.v)
      else if (t.v === '>' || t.v === '>>') { const to = toks[++i]; if (!to || to.op) fail(`${NOTE}${t.v} needs a file name after it.`); cur.to = to.v; cur.append = t.v === '>>' }
      else if (t.v === ';' || t.v === '&&') { if (!cur.argv.length) fail(`${NOTE}there is nothing before ${t.v}.`); out.push(cur); cur = { argv: [], join: t.v } }
      else fail(`${NOTE}"${t.v}" is not supported inside a container here. Use >, >>, && and ; only.`)
    }
    if (cur.argv.length) out.push(cur)
    return out
  }
  /** Refuse a command we cannot imitate before anything is created or changed. */
  private check(argv: string[], d: Def) {
    if (!argv.length) return
    if (d.kind === 'once') fail(`docker: Error response from daemon: failed to create task for container: exec: "${argv[0]}": executable file not found in $PATH\n${NOTE}hello-world holds one tiny program and nothing else, not even a shell.`)
    const w = argv[0].replace(/^\/(usr\/)?bin\//, '')
    if (['sh', 'bash', 'ash'].includes(w)) {
      if (argv.length === 1) return
      if (argv[1] !== '-c' || argv.length < 3) fail(`${NOTE}use it like this: sh -c "echo hello > /note.txt"`)
      for (const c of this.script(argv[2])) this.check(c.argv, d)
      return
    }
    if (w === 'ping' && !d.musl) fail(`exec: "ping": executable file not found in $PATH\n${NOTE}slim images leave out tools like ping. Try: getent hosts NAME`)
    if (w === 'tail' && argv.slice(1).join(' ') !== '-f /dev/null') fail(`${NOTE}tail only works as: tail -f /dev/null (a trick to keep a container running)`)
    if (w === 'sleep' && !/^(\d+|infinity)$/.test(argv[1] ?? '')) fail(`${NOTE}sleep needs a number of seconds, such as: sleep 30`)
    if (w === 'getent' && (argv[1] !== 'hosts' || !argv[2])) fail(`${NOTE}use it like this: getent hosts db`)
    if (!['ls', 'cat', 'echo', 'env', 'printenv', 'touch', 'rm', 'pwd', 'whoami', 'hostname', 'getent', 'ping', 'sleep', 'tail', 'true', 'false', 'exit'].includes(w)) fail(`${NOTE}it does not know "${argv[0]}" inside a container. It may work in real Docker.\nHere you can use: ${INNER}`)
  }
  private inner(c: Container, argv: string[], extra: string[] = []): Ran {
    const w = argv[0].replace(/^\/(usr\/)?bin\//, '')
    if (['sh', 'bash', 'ash'].includes(w)) {
      const env = Object.fromEntries(this.envOf(c, extra).map(e => [e.slice(0, e.indexOf('=')), e.slice(e.indexOf('=') + 1)]))
      const out: string[] = []; let code = 0
      for (const s of this.script(argv[2], env)) {
        if (s.join === '&&' && code) continue
        if (s.argv[0] === 'exit') { code = +(s.argv[1] ?? code) & 255; break }
        const path = s.to === undefined ? '' : clean(s.to, c.def.cwd)
        if (path && path !== '/dev/null') {
          const folder = path.slice(0, path.lastIndexOf('/')) || '/', say = (m: string) => out.push(c.def.musl ? `sh: can't create ${s.to}: ${m}` : `sh: 1: cannot create ${s.to}: ${m}`)
          if (!this.list(c, folder)) { say(c.def.musl ? 'nonexistent directory' : 'Directory nonexistent'); code = c.def.musl ? 1 : 2; continue }
          const old = s.append ? this.read(c, path)?.text : undefined
          // The shell opens the file before the command runs, so a refused file means the command never starts.
          const no = this.write(c, path, old ?? '')
          if (no) { say(no); code = c.def.musl ? 1 : 2; continue }
          const r = this.inner(c, s.argv, extra); code = r.code
          if (code) { if (r.out) out.push(r.out) } else this.write(c, path, old ? old + '\n' + r.out : r.out)
          continue
        }
        const r = this.inner(c, s.argv, extra); code = r.code
        if (r.out && path !== '/dev/null') out.push(r.out)
        if (r.hold !== undefined) return { out: out.join('\n'), code: 0, hold: r.hold }
      }
      return { out: out.join('\n'), code }
    }
    const args = argv.slice(1), names = args.filter(a => !a.startsWith('-')), full = (p: string) => clean(p, c.def.cwd), ok = (out = ''): Ran => ({ out, code: 0 })
    const every = (fn: (p: string) => Ran): Ran => names.reduce<Ran>((a, p) => { const r = fn(p); return { out: [a.out, r.out].filter(Boolean).join('\n'), code: r.code || a.code } }, ok())
    switch (w) {
      case 'echo': return ok((args[0] === '-n' ? args.slice(1) : args).join(' '))
      case 'env': return ok(this.envOf(c, extra).join('\n'))
      case 'printenv': { const v = this.envOf(c, extra).filter(e => !names[0] || e.startsWith(names[0] + '=')); return names[0] ? { out: v[0]?.slice(names[0].length + 1) ?? '', code: v.length ? 0 : 1 } : ok(v.join('\n')) }
      case 'pwd': return ok(c.def.cwd ?? '/')
      case 'whoami': return ok('root')
      case 'hostname': return ok(short(c.id))
      case 'false': return { out: '', code: 1 }
      case 'exit': return { out: '', code: +(args[0] ?? 0) & 255 }
      case 'sleep': return { out: '', code: 0, hold: args[0] === 'infinity' ? Infinity : +args[0] }
      case 'tail': return { out: '', code: 0, hold: Infinity }
      case 'cat': return every(p => { const f = this.read(c, full(p)); return f ? ok(f.text) : { out: `cat: ${c.def.musl ? `can't open '${p}'` : p}: ${this.list(c, full(p)) ? 'Is a directory' : 'No such file or directory'}`, code: 1 } })
      case 'ls': if (!names.length) names.push('.'); return every(p => { const l = this.list(c, full(p)); return l ? ok(l.join('\n')) : this.read(c, full(p)) ? ok(p) : { out: c.def.musl ? `ls: ${p}: No such file or directory` : `ls: cannot access '${p}': No such file or directory`, code: c.def.musl ? 1 : 2 } })
      case 'touch': return every(p => { const q = full(p); if (!this.list(c, q.slice(0, q.lastIndexOf('/')) || '/')) return { out: `touch: ${p}: No such file or directory`, code: 1 }; const no = this.write(c, q, this.read(c, q)?.text ?? ''); return no && no !== 'Is a directory' ? { out: `touch: ${p}: ${no}`, code: 1 } : ok() })
      case 'rm': return every(p => {
        const q = full(p), deep = args.some(a => /^-\w*r/i.test(a)), force = args.some(a => /^-\w*f/.test(a)), hits = this.paths(c).filter(x => x === q || deep && x.startsWith(q === '/' ? '/' : q + '/'))
        if (!hits.length) return this.list(c, q) ? (deep ? ok() : { out: `rm: cannot remove '${p}': Is a directory`, code: 1 }) : force ? ok() : { out: `rm: cannot remove '${p}': No such file or directory`, code: 1 }
        for (const x of hits) { const m = this.at(c, x); if (m?.ro) return { out: `rm: cannot remove '${p}': Read-only file system`, code: 1 }; if (m) m.files.delete(m.key); else { c.files.delete(x); if (c.def.files?.[x] !== undefined) c.deleted.add(x) } }
        return ok()
      })
      case 'getent': case 'ping': {
        const host = w === 'getent' ? args[1] : names.at(-1) ?? '', self = host === 'localhost' ? '127.0.0.1' : host === short(c.id) ? c.ip : this.peer(c, host)?.ip
        if (w === 'getent') return self ? ok(`${self.padEnd(15)} ${host}`) : { out: '', code: 2 }
        return self ? ok(`PING ${host} (${self}): 56 data bytes\n64 bytes from ${self}: seq=0 ttl=64 time=0.1 ms`) : { out: `ping: bad address '${host}'`, code: 1 }
      }
    }
    return ok()
  }
}

const HELLO = `
Hello from Docker!
This message shows that your installation appears to be working correctly.

To generate this message, Docker took the following steps:
 1. The Docker client contacted the Docker daemon.
 2. The Docker daemon pulled the "hello-world" image from the Docker Hub.
 3. The Docker daemon created a new container from that image which runs the
    executable that produces the output you are currently reading.
 4. The Docker daemon streamed that output to the Docker client, which sent it
    to your terminal.`.trim()
const PG_NO_PASSWORD = `Error: Database is uninitialized and superuser password is not specified.
       You must specify POSTGRES_PASSWORD to a non-empty value for the
       superuser. For example, "-e POSTGRES_PASSWORD=password" on "docker run".

       You may also use "POSTGRES_HOST_AUTH_METHOD=trust" to allow all
       connections without a password. This is *not* recommended.

       See PostgreSQL documentation about "trust":
       https://www.postgresql.org/docs/current/auth-trust.html`
const PG_OLD_MOUNT = `Error: in 18+, these Docker images are configured to store database data in a
       format which is compatible with "pg_ctlcluster" (specifically, using
       major-version-specific directory names).

       Counter to that, there appears to be PostgreSQL data in:
         /var/lib/postgresql/data (unused mount/volume)

       The suggested container configuration for 18+ is to place a single mount
       at /var/lib/postgresql which will then place PostgreSQL data in a
       subdirectory.`
export const HELP = `Commands this practice engine knows (put docker in front):

Images
  pull NAME              download an image
  images                 list images
  build -t lamp-shop .   build the lamp-shop project
  rmi NAME               remove an image

Containers
  run [flags] IMAGE [command]
      flags: -d  -it  --name N  -p 8080:80  -e KEY=value
             -v volume:/path  -v ./folder:/path  --network N
             --rm  --restart always  -m 256m
  ps [-a]                list running containers, or all with -a
  logs NAME              show what the program printed
  exec NAME command      run a command inside
  stop, start, restart, kill NAME
  rm [-f] NAME           remove a container
  inspect NAME           show the details
  stats --no-stream      show memory use

Volumes and networks
  volume create NAME, volume ls, volume rm NAME, volume prune -f
  network create NAME, network ls, network rm NAME

Cleaning up
  container prune -f     remove stopped containers
  image prune -a -f      remove images no container uses
  system prune -f        both kinds of leftovers, and more

Also: curl localhost:8080
Images here: ${IMAGE_NAMES.join('  ')}`
