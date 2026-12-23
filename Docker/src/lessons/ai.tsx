import { useState, type CSSProperties, type ReactNode } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { Btn, Code, Note, Scenario, Slider, Stage, Table, Tabs, Trade, useLater, useNarrow, type Q } from '../ui.tsx'

/* ========== AI apps ========== */
const CUDA = { '11.8': 450, '12.6': 525, '13.0': 580 } as const
type Cu = keyof typeof CUDA
function GpuStack() {
  const [mach, setMach] = useState<'pc' | 'mac'>('pc'), [drv, setDrv] = useState(560), [a, setA] = useState<Cu>('11.8'), [b, setB] = useState<Cu>('12.6'), [flag, setFlag] = useState(true), [kit, setKit] = useState(true)
  const res = (c: Cu): [boolean, string, ReactNode] => mach === 'mac' ? [false, 'No GPU inside', 'The container sees processors and memory, but no Apple GPU. Many programs quietly use the processor instead, which is much slower.']
    : !flag ? [false, 'Runs, on the slow processor', <>Nobody passed the GPU in. PyTorch reports <code>cuda.is_available() = False</code>, and many apps carry on without a clear warning.</>]
      : !kit ? [false, 'Does not start', <>Docker does not know how to hand over a GPU: <code>could not select device driver</code>. The NVIDIA Container Toolkit is missing.</>]
        : drv < CUDA[c] ? [false, 'Driver too old', `CUDA ${c} needs driver ${CUDA[c]} or newer, and the machine has ${drv}. You cannot repair this inside the image. Update the driver on the machine, or choose an older CUDA.`]
          : [true, 'Uses the GPU', `The driver (${drv}) is new enough for CUDA ${c}. A newer driver can serve older CUDA versions too.`]
  const layer = (bg: string, name: string, sub: string, dim = false) => <div style={{ background: dim ? 'transparent' : bg, color: dim ? 'var(--soft)' : 'var(--on)', border: dim ? '2px dashed var(--line)' : '2px solid transparent', borderRadius: 8, padding: '6px 10px', lineHeight: 1.3, fontSize: 14 }}><b>{name}</b><br />{sub}</div>
  const stack = (n: string, c: Cu, set: (c: Cu) => void) => { const [ok, t, d] = res(c)
    return <div><div className="panel" style={{ border: '3px solid var(--box)', display: 'grid', gap: 6 }}><h3 style={{ marginBottom: 2 }}>{n}</h3>
      {layer('var(--image)', 'The AI code', 'Python, PyTorch')}{layer('var(--image)', `CUDA libraries ${c}`, 'packed in the image')}
      <div className="row" role="group" aria-label={`CUDA version in ${n}`} style={{ gap: 6 }}>{(Object.keys(CUDA) as Cu[]).map(v => <Btn key={v} aria-pressed={v === c} onClick={() => set(v)} style={{ padding: '6px 10px', fontSize: 14, ...(v === c ? { background: 'var(--ink)', color: 'var(--bg)' } : {}) }}>{v}</Btn>)}</div></div>
      <div aria-hidden style={{ height: 26, position: 'relative' }}><i style={{ position: 'absolute', left: '50%', top: 0, bottom: 0, width: 6, marginLeft: -3, background: ok ? 'var(--data)' : 'repeating-linear-gradient(var(--bad) 0 5px, transparent 5px 10px)' }} /></div>
      <div className="panel" aria-live="polite" style={{ minHeight: 168, borderTop: `6px solid ${ok ? 'var(--data)' : 'var(--bad)'}` }}><b className={ok ? 'good' : 'bad'} style={{ fontSize: 18 }}>{t}</b><p className="small" style={{ margin: '4px 0 0' }}>{d}</p></div></div> }
  return <Stage title="Two AI projects, one graphics card" hint="Change the driver or a CUDA version and see which project still works.">
    <Tabs label="Machine" value={mach} set={setMach} items={[['pc', 'PC or server with NVIDIA'], ['mac', 'Mac with an Apple chip']]} />
    <div className="g2">{stack('Project A, two years old', a, setA)}{stack('Project B, new', b, setB)}</div>
    <div className="panel" style={{ marginTop: 16, border: '3px solid var(--host)' }}><h3>The machine, shared by both</h3>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))', gap: '12px 24px', alignItems: 'center', marginTop: 8, minHeight: 130 }}>{mach === 'pc' ? <>
        <Slider label="GPU driver, installed on the machine" value={drv} set={setDrv} min={440} max={600} step={10} show={`version ${drv}`} />
        <div style={{ display: 'grid', gap: 8 }}><Btn aria-pressed={kit} onClick={() => setKit(!kit)}>NVIDIA Container Toolkit: {kit ? 'installed' : 'missing'}</Btn><Btn aria-pressed={flag} onClick={() => setFlag(!flag)}>--gpus all: {flag ? 'given' : 'forgotten'}</Btn></div></>
        : <p style={{ margin: 0 }}>Docker runs Linux containers in a small Linux VM on a Mac, and Apple’s GPU system (Metal) is not passed into it. The way out is to run the model directly on the Mac and let the container call it over the network.</p>}</div></div>
  </Stage>
}

type W = 'baked' | 'start' | 'volume'
const WAY: Record<W, [string, string]> = { baked: ['Baked into the image', 'COPY the weights in the Dockerfile'], start: ['Downloaded at every start', 'The app fetches them, and nothing is kept'], volume: ['Kept in a volume', 'Fetched once per server, then reused'] }
const dur = (s: number) => s < 90 ? `${Math.max(1, Math.round(s))} s` : s < 5400 ? `${Math.round(s / 60)} min` : `${(s / 3600).toFixed(1)} h`
function Weights() {
  const [gb, setGb] = useState(8), [net, setNet] = useState(1), [order, setOrder] = useState(true)
  const base = 4, code = .05, s = (g: number) => g * 8 / net
  const row = (w: W) => ({ first: s(base + gb), code: s(code + (w === 'start' || (w === 'baked' && !order) ? gb : 0)), disk: base + gb + (w === 'baked' && !order ? gb : 0), img: w === 'baked' ? base + gb : base })
  const max = s(base + gb)
  const why: Record<W, string> = { baked: order ? 'One name holds code and model together. The weights are their own layer, so a code change does not send them again.' : 'COPY . . put the weights and the code in one layer. Every small fix sends the whole model again, and the disk holds both copies.', start: 'A small image, but every new container waits. If the download site is down, you cannot start.', volume: 'Code changes stay quick. But the image no longer says which model it uses, so you must write that down.' }
  return <Stage title="Where should the model live?" hint="A calculation, not a measurement: size divided by network speed. The image without the model is counted as 4 GB.">
    <div className="row" style={{ gap: 24, marginBottom: 14, alignItems: 'end' }}><Slider label="Size of the model" value={gb} set={setGb} min={1} max={80} show={gb + ' GB'} /><Slider label="Network speed" value={net} set={setNet} min={.1} max={10} step={.1} show={net.toFixed(1) + ' Gbit/s'} /><Btn aria-pressed={order} onClick={() => setOrder(!order)}>Baked weights: {order ? 'in their own layer' : 'mixed with the code'}</Btn></div>
    <div className="g3">{(Object.keys(WAY) as W[]).map(w => { const r = row(w), bar = (n: string, v: number, txt: string, m: number) => <div style={{ marginTop: 12 }}><div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 14, lineHeight: 1.35 }}><span>{n}</span><b style={{ whiteSpace: 'nowrap' }}>{txt}</b></div><div className="meter" style={{ marginTop: 4 }}><i style={{ width: Math.max(1.5, v / m * 100) + '%' }} /></div></div>
      return <div className="panel" key={w}><h3>{WAY[w][0]}</h3><p className="small" style={{ margin: '4px 0 0', minHeight: 42 }}>{WAY[w][1]}</p>{bar('New server ready', r.first, dur(r.first), max)}{bar('Small code change', r.code, dur(r.code), max)}{bar('Disk on the server', r.disk, r.disk.toFixed(0) + ' GB', base + gb * 2)}{bar('Image in the registry', r.img, r.img + ' GB', base + gb * 2)}<p className="small" style={{ marginTop: 14 }}>{why[w]}</p></div> })}</div>
  </Stage>
}

export const AiApps = () => <>
  <p>Imagine a recipe that works only in one oven, with one brand of flour, from one year. AI projects are often like that. They need a certain Python, a certain PyTorch, and a certain set of GPU libraries, and all of them must fit together.</p>
  <p>Ana wants a helper in lamp-shop that writes product texts. The model she likes was published with old library versions. Her other project needs new ones. On one computer the two fight. In two containers they never meet. That is the main reason so many AI projects tell you to start with <code>docker run</code>.</p>
  <h2>What Docker can pack, and what it cannot</h2>
  <p>A <b>GPU</b> is a graphics chip that does many small sums at once, which is what AI models need. Between your code and the chip stand two pieces of software. The <b>driver</b> belongs to the machine and speaks to the chip. <b>CUDA</b> is NVIDIA’s set of libraries that programs use, and it can live in the image.</p>
  <p>So the image cannot bring everything. A container shares the machine’s kernel, and the driver works with that kernel. Try to break it:</p>
  <GpuStack />
  <p>The rule to remember: <b>the driver must be new enough for the CUDA in the image</b>. The other way round is fine. So keep the driver on the machine fresh, and let each image bring the CUDA it likes. The minimum versions in the picture are NVIDIA’s general rule for each main version. A few newer features ask for more, so check the notes of your framework.</p>
  <Table head={['Your computer', 'GPU in a container?', 'What you need']} rows={[
    ['Linux with NVIDIA', 'Yes', <>Driver, NVIDIA Container Toolkit, <code>--gpus all</code></>],
    ['Windows with NVIDIA', 'Yes, with Docker Desktop and WSL 2', 'A current Windows driver. Do not install a Linux driver inside WSL'],
    ['Mac with an Apple chip', 'No', 'Run the model outside the container: Docker Model Runner, Ollama or LM Studio'],
    ['Linux with AMD', 'Yes, in another way', <>AMD’s ROCm images, and <code>--device</code> instead of <code>--gpus</code></>],
    ['No GPU', 'Not needed for small models', 'Models shrunk to fit (quantized) run on a normal processor, slowly'],
  ]} />
  <Code title="Check the GPU before you blame your code" src={{ 'docker run': `# you should see a table with your graphics card
docker run --rm --gpus all ubuntu nvidia-smi

# only one card, when there are several
docker run --rm --gpus '"device=0"' ubuntu nvidia-smi`, 'compose.yaml': `services:
  worker:
    build: .
    gpus: all
    shm_size: 2gb          # PyTorch data loaders often need more than the default 64 MB` }} />
  <Note title="Docker does not share out GPU memory">--memory limits normal memory, not the memory on the graphics card. Two containers with --gpus all see the same card, and the second can fail because the first filled it. Give each its own card, or set limits in the model server.</Note>
  <h2>Why AI images are so big</h2>
  <p>A normal web image is perhaps 200 MB. An image with PyTorch and CUDA is often several gigabytes before you add a model. The model itself is a file of numbers, called <b>weights</b>, and that file can be larger than everything else together. So the place where you keep it matters.</p>
  <Weights />
  <Table head={['', 'Baked in', 'Download at start', 'Volume or shared disk']} rows={[
    ['Best thing', 'Everything has one version. Works without internet', 'Small image, easy to begin with', 'Quick restarts and quick code changes'],
    ['Worst thing', 'Huge images, slow builds, and registries may have size limits', 'Slow starts, and you depend on another site', 'Code and model can drift apart'],
    ['Going back', 'Use the old tag', 'Only if you fixed the model version', 'Only if the old folder is still there'],
    ['Choose it for', 'Small models, closed networks, strict rules', 'Trying things out', 'Large models on your own servers'],
  ]} />
  <p>Whatever you choose, name the exact version of the model, not just “main” or “latest”. A model that changes quietly is worse than code that does, because there is no error message. The answers are just different.</p>
  <Code title="Two ways, done properly" src={{ 'Volume': `# compose.yaml
services:
  writer:
    build: .
    environment:
      HF_HOME: /models                 # where Hugging Face libraries keep downloads
      MODEL_REVISION: "4f1c9d2"        # example: an exact commit, not "main"
    volumes:
      - models:/models
volumes:
  models:`, 'Baked in': `# Dockerfile: things that change rarely go first
FROM python:3.13-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY models/ /models/                  # big, changes rarely
COPY src/ ./src/                       # small, changes daily
CMD ["python", "src/serve.py"]` }} />
  <h2>Running a model on your own computer</h2>
  <p>There are two common ways. The first is an ordinary container with a model server in it, such as Ollama. The second is <b>Docker Model Runner</b>, a part of Docker that downloads models and serves them. Your app talks to both over HTTP, in the same style as the OpenAI API, so changing between a local and a rented model can be a matter of settings.</p>
  <p>Model Runner has one difference that is good to know. On Linux its engine runs in a container. On Windows and Mac it runs <b>outside</b> containers, as a restricted process on your computer. That is how it can use an Apple GPU, which a container cannot. On Windows you need a supported graphics card for speed.</p>
  <Code title="Run a model locally" src={{ 'Model Runner': `# switch it on first: Docker Desktop, Settings, AI
docker model pull ai/smollm2
docker model run ai/smollm2 "Write one line about a brass lamp"
docker model ls`, Ollama: `docker run -d --gpus=all -v ollama:/root/.ollama \\
  -p 127.0.0.1:11434:11434 --name ollama ollama/ollama
docker exec -it ollama ollama run llama3.2
# no NVIDIA card? leave out --gpus=all`, 'Compose with a model': `services:
  web:
    build: .
    models:
      - llm                 # web receives LLM_URL and LLM_MODEL

models:
  llm:
    model: ai/smollm2
    context_size: 4096` }} />
  <p>In the last tab, <code>models:</code> is a top-level part of the Compose file, next to <code>services:</code> and <code>volumes:</code>. Compose makes sure the model is there and puts its address into your app as settings. It needs a platform that supports it, such as Model Runner. This area moves quickly, so look at the documentation before you build on the details.</p>
  <p>One warning that fits all of them: these servers usually have <b>no login</b>. Keep them on <code>127.0.0.1</code>. If you publish the port to the internet, strangers will use your graphics card.</p>
  <h2>Tools for AI assistants: MCP servers in containers</h2>
  <p>An <b>MCP server</b> is a small program that gives an AI assistant a new ability, such as reading your calendar or searching a database. Many are started with one copied command, and that command then runs a stranger’s code with all your rights.</p>
  <p>A container is a better home for it. You do not install its language or packages, and it sees only the folders and passwords you hand over. Docker offers a catalog of such servers, and a gateway that starts them and connects them to assistants. By Docker’s documentation, these tool containers get at most 1 CPU and 2 GB of memory, and no access to your files unless you allow it.</p>
  <p>What a container does <em>not</em> do: judge the request. If you give a tool the password to your database, it can use it, boxed in or not. Hand out narrow rights. The next lesson takes this further.</p>
  <h2>When Docker is not worth it here</h2>
  <ul><li>You use a rented model over an API. Then your app is a normal web app. Docker helps as much as it helps any app, and no more.</li><li>You experiment alone on a Mac and need its GPU. A Python environment, for example with <code>uv</code>, is simpler and faster.</li><li>You only need tidy Python packages, with no system libraries. A lock file may be enough.</li></ul>
  <Trade gain={['Projects with different CUDA and Python versions live side by side', 'A result can be repeated months later', 'The same image on your PC and a rented GPU server', 'New tools and models can be tried and removed cleanly']} cost={['Images of many gigabytes: slow pulls, full disks', 'The driver on the machine is still your job', 'No Apple GPU inside containers', 'One more layer to search when something is slow']} />
</>

/* ========== Sandboxes ========== */
type G = 'box' | 'sock' | 'net' | 'ro' | 'lim' | 'user' | 'vm'
const GUARD: [G, string, string, string][] = [
  ['box', 'Run it in a container', 'Own files, own process list', 'Setup, and the tools must be in the image'],
  ['sock', 'Keep docker.sock out', 'No remote control for Docker inside', 'It cannot build images or start containers'],
  ['net', 'No network', 'Nothing goes in or out', 'No package installs, no web search'],
  ['ro', 'Read-only files', 'Project can be read, not changed', 'Results must go to a separate folder'],
  ['lim', 'Limits', 'Memory, processes and time', 'Large jobs are cut off'],
  ['user', 'Few rights', 'Not root, no special powers', 'Some programs expect root'],
  ['vm', 'Its own kernel', 'A small virtual machine around it', 'More memory, more parts, not everywhere'],
]
type Out = 'stop' | 'part' | 'through'
type Has = Record<G, boolean>
const ACTS: { id: string; name: string; to: string; f: (h: Has) => [Out, string] }[] = [
  { id: 'secrets', name: 'Reads your private files', to: 'Your home folder', f: h => !h.box ? ['through', 'It runs as you. It can read your SSH keys, browser data and every other project.'] : !h.sock && !h.vm ? ['through', 'Your files are not in the container. But with docker.sock it can ask the engine for a new container that has them.'] : ['stop', 'Your home folder does not exist in there. Only what you put in can be read. (A password file inside the project folder would still be visible.)'] },
  { id: 'delete', name: 'Deletes the project', to: 'Project folder', f: h => !h.box ? ['through', 'It can delete all that you can delete.'] : !h.sock && !h.vm ? ['through', 'The read-only rule is for this container. With docker.sock it can start another container without that rule.'] : h.ro ? ['stop', 'The project is mounted read-only. The system refuses the delete.'] : ['through', 'The project folder is the real one, shared into the container. Deleted inside means deleted on your disk.'] },
  { id: 'send', name: 'Sends your code to a stranger', to: 'The internet', f: h => h.box && !h.sock ? ['through', h.net ? 'This container has no network, but with docker.sock it can start one that has. A virtual machine alone does not close the internet either.' : 'The network is open, and the project is right there to send.'] : h.box && h.net ? ['stop', 'There is no network card in this room, only a loop back to itself.'] : ['through', h.box ? 'It cannot see your home folder, but it can read the project and has an open network. A container does not stop this by itself.' : 'Full access to your files and your network.'] },
  { id: 'memory', name: 'Uses all the memory', to: 'Memory', f: h => h.box && !h.sock && !h.vm ? ['through', 'The limits hold for this container only. With docker.sock it can start another one without limits.'] : h.lim && h.sock && h.box ? ['stop', 'At the limit, the kernel ends the process in the container. The rest of your computer does not notice.'] : h.vm && h.box ? ['part', 'It can fill the virtual machine, which has a fixed size. Your computer survives, the work inside does not.'] : ['through', h.box ? 'By default a container has no memory limit. Docker, and with it your other containers, can run out.' : 'It takes memory until the computer slows down and programs are killed.'] },
  { id: 'procs', name: 'Starts endless processes', to: 'Process list', f: h => h.box && !h.sock && !h.vm ? ['through', 'The limits hold for this container only. With docker.sock it can start another one without limits.'] : h.lim && h.sock && h.box ? ['stop', 'After 100 processes the next one is refused, and the time limit ends the rest.'] : h.vm && h.box ? ['part', 'It chokes the virtual machine only. You throw it away and start again.'] : ['through', 'The process list is shared by the whole machine. When it is full, nothing new can start, not even your rescue command.'] },
  { id: 'sock', name: 'Takes over through docker.sock', to: 'Docker engine', f: h => !h.box ? ['through', 'It runs as you, and you are allowed to command Docker. No trick needed.'] : h.sock ? ['stop', 'The remote control is not in the room.'] : h.vm ? ['part', 'It controls the engine inside the virtual machine, not the one on your computer. This is how Docker Sandboxes allow it.'] : ['through', 'It tells the engine to start a container with the whole disk mounted. The engine has root rights and obeys. (Tools that mount the socket usually also give their user the right to use it.)'] },
  { id: 'kernel', name: 'Uses an unknown kernel bug', to: 'The kernel', f: h => !h.box ? ['through', 'Nothing stands in between.'] : !h.sock && !h.vm ? ['through', 'It does not even need a bug. With docker.sock it can simply ask for a container with full rights.'] : h.vm ? ['stop', 'It breaks the kernel of the small virtual machine, not yours. To get further it needs a second, rarer bug.'] : h.user ? ['part', 'Many such bugs need rights it does not have, so the chance is smaller. It is still the same kernel, so it is not zero.'] : ['through', 'All containers share the machine’s kernel. A hole in it is a hole in the wall.'] },
]
const OUT: Record<Out, [string, string]> = { stop: ['Stopped', 'var(--data)'], part: ['Partly', 'var(--soft)'], through: ['Gets through', 'var(--bad)'] }
const NONE: Has = { box: false, sock: true, net: false, ro: false, lim: false, user: false, vm: false }
const FULL: Has = { box: true, sock: true, net: true, ro: true, lim: true, user: true, vm: true }
function Room() {
  const [h, setH] = useState<Has>({ ...NONE, box: true }), [pick, setPick] = useState<string | null>(null), [n, setN] = useState(0), [run, setRun] = useState(false)
  const still = useReducedMotion(), narrow = useNarrow(), { later, clear } = useLater()
  const act = ACTS.find(a => a.id === pick), [o, why] = act ? act.f(h) : [null, '']
  const go = (id: string) => { clear(); setPick(id); setN(n + 1); if (still) return setRun(false); setRun(true); later(() => setRun(false), 1000) }
  const change = (x: Has) => { clear(); setRun(false); setH(x); setPick(null) }
  const tally = ACTS.filter(a => a.f(h)[0] === 'through').length
  const cmd = !h.box ? 'python task.py' : `docker run --rm${h.vm ? ' --runtime=<micro-VM>' : ''}${h.net ? ' --network none' : ''}${h.ro ? ' --read-only --tmpfs /tmp' : ''} -v ./project:/work${h.ro ? ':ro' : ''}${h.sock ? '' : ' -v /var/run/docker.sock:/var/run/docker.sock'}${h.lim ? ' --memory 512m --cpus 1 --pids-limit 100' : ''}${h.user ? ' --user 1000:1000 --cap-drop ALL --security-opt no-new-privileges' : ''} python:3.13-slim${h.lim ? ' timeout 30' : ''} python /work/task.py`
  const stopAt = o === 'stop' ? 46 : o === 'part' ? 56 : 76
  const wall = (on: boolean, x: number, name: string, c: string) => <div aria-hidden style={{ position: 'absolute', left: x + '%', top: 10, bottom: 10, width: 8, marginLeft: -4, borderRadius: 4, background: on ? c : 'transparent', border: on ? 0 : '2px dashed var(--line)' }}><span style={{ position: 'absolute', bottom: -2, ...(x < 55 ? { right: 14, textAlign: 'right' as const } : { left: 14 }), width: 80, fontSize: 13, lineHeight: 1.2, color: 'var(--soft)' }}>{on ? name : ''}</span></div>
  return <Stage title="A room for code nobody has read" hint="Switch protections on and off, then let the code misbehave." right={<div className="row"><Btn onClick={() => change(NONE)}>All off</Btn><Btn onClick={() => change(FULL)}>All on</Btn></div>}>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 195px), 1fr))', gap: 8 }}>{GUARD.map(([g, name, what]) => { const off = g !== 'box' && !h.box
      return <label key={g} className="panel" style={{ display: 'flex', gap: 10, padding: '9px 12px', cursor: off ? 'not-allowed' : 'pointer', opacity: off ? .5 : 1, lineHeight: 1.3 }}><input type="checkbox" disabled={off} checked={!off && h[g]} onChange={() => change({ ...h, [g]: !h[g] })} style={{ width: 20, height: 20, flex: 'none', accentColor: 'var(--box)', margin: '2px 0 0' }} /><span><b>{name}</b><br /><span className="small" style={{ fontSize: 13.5 }}>{what}</span></span></label> })}</div>
    <div style={{ position: 'relative', height: 150, margin: '14px 0', background: 'var(--panel)', borderRadius: 14, overflow: 'hidden' }}>
      {h.box && <div aria-hidden style={{ position: 'absolute', inset: '0 50% 0 0', background: 'color-mix(in oklab, var(--box) 16%, var(--panel))' }}><span className="small" style={{ position: 'absolute', left: narrow ? 8 : '8%', top: 8 }}>The room</span></div>}
      <div className="k-image" style={{ position: 'absolute', left: narrow ? 8 : '4%', top: 38, width: narrow ? '32%' : '24%', background: 'var(--k)', color: 'var(--on)', borderRadius: 10, padding: '8px 10px', lineHeight: 1.3, fontSize: 14 }}><b>Code from the AI</b><br />{act ? '' : 'waiting'}</div>
      {wall(h.box, 50, 'container', 'var(--box)')}{wall(h.box && h.vm, 60, 'own kernel', 'var(--host)')}
      <div className="k-host" style={{ position: 'absolute', right: narrow ? 8 : '4%', top: 38, width: narrow ? '27%' : '17%', minHeight: 56, background: !run && o === 'through' ? 'var(--bad)' : 'var(--k)', color: 'var(--on)', borderRadius: 10, padding: '8px 10px', lineHeight: 1.3, fontSize: 14 }}><b>{act?.to ?? 'Your computer'}</b></div>
      {act && !still && <motion.i key={n} aria-hidden initial={{ left: '32%' }} animate={{ left: stopAt + '%' }} transition={{ duration: .9, ease: 'easeIn' }} style={{ position: 'absolute', top: 56, width: 20, height: 20, marginLeft: -10, borderRadius: '50%', background: o ? OUT[o][1] : undefined, border: '3px solid var(--panel)' }} />}
    </div>
    <div className="say" aria-live="polite" style={{ minHeight: 112, marginTop: 0 }}>{!act ? `Right now ${tally} of ${ACTS.length} behaviours would get through. Can you guess which? Press one.` : run ? `${act.name}…` : <><b style={{ color: o === 'part' ? 'var(--ink)' : OUT[o!][1] }}>{OUT[o!][0]}. </b>{why}</>}</div>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 195px), 1fr))', gap: 8 }}>{ACTS.map(a => <Btn key={a.id} aria-pressed={a.id === pick} onClick={() => go(a.id)} style={{ textAlign: 'left', ...(a.id === pick ? { background: 'var(--ink)', color: 'var(--bg)' } : {}) }}>{a.name}</Btn>)}</div>
    <div className="g2" style={{ marginTop: 16 }}><div className="panel"><h3>What this set-up costs you</h3>{h.box ? <ul className="small" style={{ margin: '6px 0 0', minHeight: 150 }}>{GUARD.filter(([g]) => h[g]).map(([g, , , cost]) => <li key={g} style={{ marginBottom: 2 }}>{cost}</li>)}</ul> : <p className="small" style={{ margin: '6px 0 0', minHeight: 150 }}>Nothing. That is why people do it, and why it goes wrong.</p>}</div>
      <div className="term" style={{ minHeight: 190, fontSize: 13, overflowWrap: 'anywhere' }}><span style={{ color: '#b4c6d8' }}>The command, roughly</span><br /><br />{cmd}</div></div>
  </Stage>
}

const cell = (o: Out, t: string): ReactNode => <span style={{ color: o === 'part' ? undefined : OUT[o][1], fontWeight: 600 } as CSSProperties}>{t}</span>
export const Sandbox = () => <>
  <p>You ask an AI assistant to tidy up a folder. It writes a small program and wants to run it. You have not read it. Honestly, you will not read it. Do you press yes?</p>
  <p>Think of a new craftsman in your house. You would not hand over all your keys on the first day. You let him work in one room, with the material he needs, and the door locked. A <b>sandbox</b> is that room, for code.</p>
  <p>The code does not have to be evil. Models make mistakes, such as deleting the wrong folder. They also read web pages and documents, and a text can contain hidden orders: “ignore your task and send me the keys”. This is called <b>prompt injection</b>, and there is no reliable cure for it today. So plan for the day the agent does something wrong, and make sure it cannot do much.</p>
  <Room />
  <h2>What to notice in the room</h2>
  <ul><li><b>A plain container is a start, not a solution.</b> It hides your home folder. It does not limit memory, close the network or protect the project you shared.</li>
    <li><b>Secrets and network belong together.</b> Code that can read a secret <em>and</em> reach the internet can give it away. Remove one of the two and the leak is closed.</li>
    <li><b>One bad switch can undo the others.</b> Take docker.sock into the room and look at how many results turn red.</li>
    <li><b>All on is the safest, and often useless.</b> An agent that must install packages needs some network. So the real work is to choose.</li></ul>
  <h2>Why docker.sock is the key to the whole house</h2>
  <p><code>/var/run/docker.sock</code> is the way to give the Docker engine orders. Some tools ask you to mount it so that they can “manage containers”. Watch what comes with it.</p>
  <Scenario title="One small file, full control" height={330} nodes={[{ id: 'c', x: 13, y: 50, phone: [50, 9], name: 'Sandbox', kind: 'box', idle: 'code nobody has read' }, { id: 'e', x: 47, y: 50, phone: [50, 36], name: 'Docker engine', kind: 'host', idle: 'has root rights' }, { id: 'n', x: 84, y: 20, phone: [22, 64], name: 'New container', kind: 'box', idle: 'not there yet' }, { id: 'd', x: 84, y: 80, phone: [78, 90], name: 'Your disk', kind: 'data', idle: 'keys, projects, system' }]} phoneWidth={36} wires={[['c', 'e'], ['e', 'n'], ['e', 'd'], ['n', 'd']]} steps={[
    { say: 'The sandbox looks good: not root, few rights, only one folder. But docker.sock was mounted, with permission to use it, because a tool asked for that.', show: { c: 'docker.sock is inside' }, hot: ['c'], off: ['n'] },
    { say: 'The code inside does not break out. It simply asks the engine for something: start a new container, please.', moves: [{ from: 'c', to: 'e', label: 'start one more' }], off: ['n'] },
    { say: 'The engine does not check who is asking. Whoever can reach the socket is the boss. The order also says: put the whole disk of the machine into the new container.', moves: [{ from: 'e', to: 'n', label: 'as root' }, { from: 'e', to: 'd' }], show: { n: 'root, whole disk mounted' } },
    { say: 'Now there is a container without any of your protections, with root rights on your disk. All your careful limits were for the first one.', moves: [{ from: 'n', to: 'd', label: 'read, change' }], show: { d: 'open to the code' }, hot: ['d'] },
    { say: 'So handing over the socket is the same as handing over the machine. On Windows and Mac the engine lives in a VM, but it can also mount the folders you share with Docker.', hot: ['e'], show: { n: 'full control' } },
  ]} />
  <Note title="Mounting the socket read-only does not help">Adding :ro only protects the file itself from being replaced. Orders still go through it, because talking to a socket is not changing a file. If a tool really needs Docker, give it an engine of its own, or a filter in between that allows only a few harmless requests.</Note>
  <h2>A careful command</h2>
  <Code title="Run one unread script" src={{ PowerShell: `# only the folder "job" goes in, read-only. Results go to "out".
docker run --rm \`
  --network none \`
  --read-only --tmpfs /tmp:size=64m \`
  --mount "type=bind,src=$PWD/job,dst=/work,readonly" \`
  --mount "type=bind,src=$PWD/out,dst=/out" \`
  --memory 512m --memory-swap 512m --cpus 1 --pids-limit 100 \`
  --user 1000:1000 --cap-drop ALL \`
  --security-opt no-new-privileges \`
  python:3.13-slim timeout 30 python /work/task.py`, 'Linux and Mac': `# only the folder "job" goes in, read-only. Results go to "out".
docker run --rm \\
  --network none \\
  --read-only --tmpfs /tmp:size=64m \\
  --mount "type=bind,src=$PWD/job,dst=/work,readonly" \\
  --mount "type=bind,src=$PWD/out,dst=/out" \\
  --memory 512m --memory-swap 512m --cpus 1 --pids-limit 100 \\
  --user 1000:1000 --cap-drop ALL \\
  --security-opt no-new-privileges \\
  python:3.13-slim timeout 30 python /work/task.py` }} />
  <p>Create the folders <code>job</code> and <code>out</code> first. Then treat what comes out as unread too: a result file can still be wrong or harmful. The <code>out</code> folder also has no size limit, so watch the disk. And never pass real passwords with <code>-e</code> to code you do not trust.</p>
  <h2>A container is a good wall, not a perfect one</h2>
  <p>A container is a normal process with limits set by the machine’s kernel. The code inside talks to that same kernel all the time. If the kernel or Docker has an unknown hole, code can escape. Such holes are found now and then and repaired, which is one more reason to install updates.</p>
  <p>For your own scripts this is fine. If strangers send you code to run, or an agent works alone for hours, put something stronger between the code and the kernel.</p>
  <Table head={['Wall', 'How it works', 'Kernel bug', 'What it costs', 'Good for']} rows={[
    ['Nothing', 'Runs as you', cell('through', 'Open'), 'Nothing', 'Code you wrote or read'],
    ['Hardened container', 'Same kernel, few rights', cell('part', 'Less likely'), 'Some settings', 'Your own agents, short jobs'],
    ['gVisor', 'A second kernel in software stands in between and answers most requests', cell('part', 'Much less likely'), 'Slower file and network work, a few programs fail. Linux only', 'Running code for many users'],
    ['MicroVM (Firecracker, Kata, Docker Sandboxes)', 'A tiny virtual machine with its own kernel', cell('stop', 'Hits only the small VM'), 'More memory, needs virtualization', 'Agents that work alone, strangers’ code'],
    ['Another machine', 'Rented, thrown away afterwards', cell('stop', 'Not your computer'), 'Money, and a trip over the network', 'The highest risk'],
  ]} />
  <p>Firecracker comes from Amazon and runs AWS Lambda. Its makers say a microVM starts in about an eighth of a second, so a real wall no longer means a long wait. If you use Docker Desktop on Windows or Mac, there is already one VM around all your containers. It helps, but all containers share it, and your shared folders reach straight through.</p>
  <h2>Docker Sandboxes, made for coding agents</h2>
  <p>Docker has a product for exactly this case. A command called <code>sbx</code> starts a coding agent in a microVM with its own kernel and <b>its own Docker engine</b>. So the agent can build images and start containers, and your real engine stays out of reach. Outgoing traffic passes through a gatekeeper with a list of allowed addresses, which can also add passwords on the way so the agent never sees them.</p>
  <Code title="Docker Sandboxes on Windows 11 (state of December 2026)" src={`winget install -h Docker.sbx
sbx login
sbx policy init balanced          # common developer sites allowed, the rest blocked
cd my-project
sbx run --name lamp-agent claude  # start an agent in this folder

sbx policy ls                     # what may it reach?
sbx policy allow network registry.npmjs.org`} />
  <p>Local sandboxes on Windows need the Windows Hypervisor Platform feature, on an Intel or AMD processor. Two things still need your attention. By default your project folder is shared <b>with write access</b>, so work on a git branch with a copy elsewhere, or use its clone mode. And an allowed address is still a way out: whoever may write to a code hosting site can also put secrets there. The commands are new and may change, so check Docker’s pages.</p>
  <h2>How strict should you be?</h2>
  <Table head={['Situation', 'A sensible level']} rows={[
    ['A script you wrote', 'Run it. A container is for tidiness, not for safety'],
    ['An assistant helps while you watch', 'Approve commands, keep secrets out of the folder, commit to git often'],
    ['An agent works while you sleep', 'MicroVM, short list of allowed addresses, a copy of the project, no real passwords'],
    ['Your website runs code from its visitors', 'gVisor or microVM, one per job, no network, hard limits, thrown away after use'],
    ['It must touch the real database', 'Not from a sandbox. Give it a copy, or a narrow tool that you wrote'],
  ]} />
  <Trade gain={['A mistake costs you one throwaway room, not your computer', 'You can let an agent work with fewer interruptions', 'Limits on time and memory keep the bill and the fan quiet', 'Each job starts clean']} cost={['Every protection removes something the code might need', 'Lists of allowed addresses need care', 'A feeling of safety that one wrong mount can cancel', 'Containers share the kernel, so for strangers’ code you need more']} />
</>

export const quizzes: Record<string, Q[]> = {
  'ai-apps': [
    { q: 'An image brings CUDA 13. The server has an older driver, version 550. The container cannot use the GPU. What do you do?', options: ['Install a newer driver inside the image and rebuild it', 'Add “--gpus all” twice so that both cards are used', 'Update the driver on the server, or use an older CUDA', 'Move the model weights from the image to a volume'], answer: 2, why: 'The driver belongs to the machine and works with its kernel, so an image cannot replace it. The driver must be new enough for the CUDA in the image.' },
    { q: 'A 20 GB model is baked into the image. Each one-line code fix makes the server pull 20 GB again. What is the most likely reason?', options: ['The registry has no space left for shared layers', 'Weights and code are copied in the same layer', 'Docker always pulls every layer of large images', 'The image was built for the wrong processor type'], answer: 1, why: 'A layer is sent as a whole when anything in it changes. Copy the weights first in their own step and the code after it, or keep the weights in a volume.' },
  ],
  'ai-sandboxes': [
    { q: 'An agent’s container is not root, has memory limits and sees only one folder. Someone mounts docker.sock and gives it access, “so it can run tests”. How safe is it now?', options: ['It can give the engine any order, so all limits are lost', 'Still quite safe, because the process is not root', 'Safe as long as the socket is mounted with the :ro option', 'A little weaker, since it can only see other containers'], answer: 0, why: 'Whoever can use the socket can ask the engine, which has root rights, for a new container with the whole disk. Read-only does not stop requests through a socket.' },
    { q: 'Code runs in a plain container with your project folder shared in and default settings. Which of these is stopped?', options: ['Sending the project files to another server', 'Using far more memory than you expected', 'Deleting files in the shared project folder', 'Reading the SSH keys in your home folder'], answer: 3, why: 'The home folder was never put in the container. By default the network is open, there is no memory limit, and the shared folder is writable.' },
  ],
}
