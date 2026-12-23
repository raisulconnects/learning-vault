import { useState } from 'react'
import { Btn, Note, Quiz, Stage, Table, Trade, type Q } from '../ui.tsx'

const ASKS: [question: string, weight: number, ifYes: string, ifNo: string][] = [
  ['Does the app run on more than one machine (a teammate, a test server, the cloud)?', 2, 'One image means the same setup everywhere.', 'With one machine, there is no difference between machines to solve.'],
  ['Is it painful to install (exact versions, system libraries, several parts)?', 2, 'You write the setup down once, and nobody does it by hand again.', 'If setup is one command already, there is little to win.'],
  ['Do you need a database or another service just for development?', 1, 'Starting Postgres in a container is quick, and removing it leaves no mess.', ''],
  ['Will you run several copies, or update it often?', 2, 'Identical, replaceable copies make scaling and rolling back simpler.', ''],
  ['Do you need to run code you don’t fully trust, such as code written by an AI?', 1, 'A locked-down container is a useful first wall, though not a perfect one.', ''],
  ['Is it a desktop app with windows, or does it need special hardware?', -3, 'Containers are built for servers and command line tools. Screens and devices are awkward.', ''],
  ['Does your hosting already run your code directly (static site, serverless)?', -2, 'The platform already solves packaging. Docker would be an extra step.', ''],
]
function Decide() {
  const blank = () => ASKS.map(() => null)
  const [a, setA] = useState<(boolean | null)[]>(blank)
  const n = a.filter(x => x !== null).length
  const plus = a.reduce<number>((s, x, i) => s + (x && ASKS[i][1] > 0 ? ASKS[i][1] : 0), 0)
  const minus = a.some((x, i) => x && ASKS[i][1] < 0)
  const v = n < ASKS.length ? null
    : !plus ? ['Skip Docker for now', 'Nothing here needs it. Keep your setup simple.']
    : minus ? ['Use it for some parts only', 'Containers can help around the project, for example for databases and builds, but not for the part that doesn’t fit.']
    : plus >= 4 ? ['Docker is a good fit', 'Your answers match what it does best.']
    : ['Try it in one place first', 'There is some benefit. Start with the database for development, then decide.']
  return <Stage title="Should I use Docker here?" hint="Think of one project, then answer for it." right={<Btn onClick={() => setA(blank())}>Clear answers</Btn>}>
    <div className="kv">{ASKS.map(([q], i) => <div className="panel row" key={q} style={{ justifyContent: 'space-between', padding: '8px 14px' }}><span style={{ flex: '1 1 300px' }}>{q}</span><div className="tabs" style={{ margin: 0 }} role="group" aria-label={q}>{([[true, 'Yes'], [false, 'No']] as const).map(([b, t]) => <button type="button" key={t} aria-pressed={a[i] === b} onClick={() => setA(a.map((x, j) => j === i ? b : x))}>{t}</button>)}</div></div>)}</div>
    <div className="note" style={{ margin: '18px 0 0', maxWidth: 'none', minHeight: 110 }} aria-live="polite">{v ? <><b className="t" style={{ fontSize: 24 }}>{v[0]}</b><p style={{ marginBottom: 8 }}>{v[1]}</p><ul style={{ margin: 0 }}>{a.map((x, i) => [i, x ? ASKS[i][2] : ASKS[i][3]] as const).filter(x => x[1]).map(([i, t]) => <li key={i}>{t}</li>)}</ul></> : <><b className="t">{n} of {ASKS.length} answered</b><p>Your answer appears here, with the reasons.</p></>}</div>
  </Stage>
}
export const Tradeoffs = () => <>
  <p>Docker solves one problem very well: <b>the same thing runs the same way in different places</b>. An AI assistant will gladly write you a Dockerfile for anything. Your job is to know whether the project needs one, and to spot when the file is bad.</p>
  <h2>The five trades you always make</h2>
  <Table head={['You get', 'You pay with', 'It goes wrong when']} rows={[
    ['Same setup everywhere', 'One more tool to learn, and files to maintain', 'Nobody updates the base image for two years'],
    ['Light and quick to start', 'A weaker wall than a virtual machine, as the kernel is shared', 'You run a stranger’s code with default settings'],
    ['Throwaway copies', 'You must plan where data lives', 'The database had no volume'],
    ['Clean separation', 'Finding a problem takes extra steps', 'The app listens on 127.0.0.1 inside the container and nobody can reach it'],
    ['One file describes it all', 'Disk space and build time', 'Every small code change reinstalls everything'],
  ]} />
  <Decide />
  <h2>Docker next to the alternatives</h2>
  <Table head={['Option', 'Choose it when', 'Choose Docker instead when']} rows={[
    ['Install it directly', 'A small tool or a first project on one computer', 'Others must run it too, or versions clash'],
    ['Version managers (nvm, uv, venv)', 'You only need the right Node or Python version', 'You also need system libraries or a database'],
    ['Virtual machine', 'You need a strong wall, another operating system or your own kernel', 'You want many light copies that start quickly'],
    ['Podman', 'You want no always-running background service, containers without root by default, or different licence terms', 'You want the most guides and the widest tool support'],
    ['Serverless or a platform (Vercel, Cloud Run)', 'You don’t want to look after servers. Some of these accept a Docker image.', 'You need full control, or long-running work'],
    ['Nix or dev containers', 'Exact, repeatable developer setups. Dev containers use Docker underneath.', 'You mostly need to package and ship an app'],
    ['Kubernetes', 'Many containers on many machines. It runs your images and does not replace them.', 'One machine is enough'],
  ]} />
  <h2>What is free and what is not</h2>
  <p>“Docker” is several things. The <b>Docker Engine</b>, which runs containers on Linux, is open source. <b>Docker Desktop</b>, the app for Windows and Mac, is free for personal use, education, non-commercial open source and small companies (fewer than 250 employees <b>and</b> less than 10 million US dollars in yearly revenue). Bigger companies need a paid plan. The image format is an open standard called OCI, so your images also run with other tools such as Podman or Kubernetes.</p>
  <h2>Check this when an AI writes your Dockerfile</h2>
  <ul><li>Is the base image official, small enough and pinned to a version, not <code>latest</code>?</li><li>Are the package files copied and installed <b>before</b> the source code, so builds stay fast?</li><li>Is there a <code>.dockerignore</code> that leaves out <code>node_modules</code>, <code>.git</code> and <code>.env</code>?</li><li>Are there passwords or keys in ENV, ARG or a copied file?</li><li>Does it run as a normal user, not root?</li><li>Does data that matters live in a volume?</li><li>Does anything ask for <code>--privileged</code> or mount <code>docker.sock</code>? Ask why.</li></ul>
  <Note title="Docker does not fix the app">A slow, buggy or insecure app is the same slow, buggy or insecure app in a container. Docker makes it repeatable. That helps you find the problem, but it does not solve it.</Note>
  <Trade a="Good reasons to add it" b="Bad reasons to add it" gain={['New teammates lose a day on setup', 'It breaks on the server but not at home', 'You run several services that must work together']} cost={['“Every serious project has a Dockerfile”', 'Hoping it makes the app faster', 'Planning for Kubernetes with twenty users']} />
</>

const CASES: Q[] = [
  { q: 'A new teammate spent two days installing the right Node, Postgres and image library. What helps most?', options: ['A longer README with screenshots', 'A compose.yaml that starts the app and Postgres with one command', 'A Kubernetes cluster for development'], answer: 1, why: 'The setup becomes a file that a machine can follow. A README goes out of date without anyone noticing. Kubernetes adds far more to learn than it removes here.' },
  { q: 'You ran docker rm on the Postgres container and started a new one. All orders are gone. What was missing?', options: ['A volume for the database files', 'The --restart always option', 'A larger memory limit'], answer: 0, why: 'Files written inside a container belong to that container, and leave with it. A volume lives outside. A restart policy only starts the same container again.' },
  { q: 'Changing one line of code makes each build reinstall all packages. It takes four minutes. What do you look at first?', options: ['Renting a faster build server', 'Removing packages until it is quick', 'The order of COPY and npm ci in the Dockerfile'], answer: 2, why: 'If all the source is copied before the install, any change makes every later step run again. Copy the package files, install, and only then copy the code.' },
  { q: 'The container is running with -p 3000:3000, but the browser gets an empty reply. The log says “listening on 127.0.0.1:3000”.', options: ['The app must listen on 0.0.0.0', 'Port 3000 must be opened with EXPOSE', 'The image was built for another CPU'], answer: 0, why: 'Inside a container, 127.0.0.1 means only the container itself. 0.0.0.0 means every address, including the one Docker forwards to. EXPOSE is only a label.' },
  { q: 'A container keeps dying with exit code 137. The app log just stops, with no error. What is the likely cause?', options: ['A typo in the start command', 'It was killed, probably for using too much memory', 'The port is already in use'], answer: 1, why: '137 is 128 + 9, and signal 9 is SIGKILL. The usual reason is the memory limit. docker inspect shows OOMKilled: true if so. A typo gives 126 or 127 instead.' },
  { q: 'You want an AI agent to run the scripts it writes. A teammate suggests a container with docker.sock mounted, so the agent can “manage itself”.', options: ['Fine, a container is a sandbox', 'Fine, if the image is small', 'No. That gives it control over the whole machine'], answer: 2, why: 'Whoever can talk to docker.sock can start a new container with your entire disk inside. Use a locked-down container without the socket, or a microVM.' },
  { q: 'Your site has 300 users a day and runs with Compose on one server. A blog post says you need Kubernetes.', options: ['Move now, before you grow', 'Stay, and write down what would make you change', 'Go back to installing by hand'], answer: 1, why: 'Kubernetes solves running on many machines. You don’t have that problem. Good signals would be: one server is no longer enough, or a few minutes of downtime becomes too expensive.' },
  { q: 'An API key was copied into the image, then removed with RUN rm in the next line. The image is public. Is the key safe?', options: ['No, it is still in the earlier layer. Replace the key.', 'Yes, the file no longer exists', 'Yes, if you rebuild without the cache'], answer: 0, why: 'Layers never change once written. The later one only hides the file. Treat the key as leaked: cancel it, make a new one, and use a build secret next time.' },
  { q: 'Two servers both run lamp-shop:latest, but behave differently. How do you stop this from happening again?', options: ['Pull more often on both servers', 'Deploy a fixed version tag or digest', 'Build the image on each server'], answer: 1, why: '“latest” is only a label that gets moved. Each server keeps what it had when it last pulled. A version tag that is never reused, or a digest, always means the same image.' },
]
export const Practice = () => <><p>Real situations, with three choices each. Before you press one, say out loud <b>why</b>, and what you would give up. That habit is worth more than the right answer.</p><Quiz items={CASES} /></>

const GLOSS: [string, string][] = [
  ['Image', 'A read-only package with an app and everything it needs.'], ['Container', 'A running (or stopped) copy of an image.'], ['Dockerfile', 'The recipe for building an image.'], ['Layer', 'One step of changes in an image. Layers are stacked and shared.'], ['Tag', 'A label on an image, such as 1.4. It can be moved.'], ['Digest', 'A fingerprint of an image. It never changes.'], ['Registry', 'A store for images, such as Docker Hub.'], ['Volume', 'Storage that lives outside the container.'], ['Bind mount', 'A folder of your computer, shown inside a container.'], ['Port mapping', 'Host port to container port: -p 8080:80.'], ['Compose', 'One file that describes several containers.'], ['Build context', 'The files sent to the builder.'], ['Multi-stage build', 'Build in one image, copy only the result into another.'], ['Kernel', 'The core of the operating system. Containers share it.'], ['Namespace', 'Limits what a process can see.'], ['cgroup', 'Limits what a process can use.'], ['Docker Engine', 'The background program (dockerd) that does the work.'], ['OCI', 'The open standard for images and containers.'], ['Health check', 'A small test that tells if the app really works.'], ['Exit code 137', 'Killed from outside, often for using too much memory.'], ['Orchestrator', 'Runs containers on many machines. Kubernetes is one.'],
]
export const Cheat = () => {
  const [f, setF] = useState('')
  const g = GLOSS.filter(x => x.join(' ').toLowerCase().includes(f.trim().toLowerCase()))
  return <>
    <h2 style={{ marginTop: 0 }}>Commands by job</h2>
    <Table head={['Job', 'Command']} rows={[['Build an image from this folder', <code>docker build -t lamp-shop:1.0 .</code>], ['Run it in the background', <code>docker run -d --name shop -p 8080:3000 lamp-shop:1.0</code>], ['Run once and clean up', <code>docker run --rm -it node:24-slim bash</code>], ['What is running? What stopped?', <code>docker ps, docker ps -a</code>], ['Read the log, live', <code>docker logs -f shop</code>], ['Look inside', <code>docker exec -it shop sh</code>], ['Stop and remove', <code>docker stop shop, docker rm shop</code>], ['Keep data', <code>docker run -v shopdata:/data …</code>], ['Memory and CPU use', <code>docker stats</code>], ['Why did it stop?', <code>docker inspect shop --format "{'{{json .State}}'}"</code>], ['Start everything', <code>docker compose up -d --build</code>], ['Stop everything, keep the data', <code>docker compose down</code>], ['How much disk is used?', <code>docker system df</code>]]} />
    <h2>When something is wrong</h2>
    <Table head={['You see', 'It usually means', 'Try']} rows={[
      ['Cannot connect to the Docker daemon', 'Docker is not running', 'Start Docker Desktop and wait until it is ready'],
      ['Container stops at once', 'The main process ended', <><code>docker logs name</code>, then check the start command</>],
      ['Port is already allocated', 'Another program or container uses that host port', <>Use a different left number: <code>-p 8081:3000</code></>],
      ['Runs, but the browser can’t connect', 'Wrong container port, or the app listens on 127.0.0.1', 'Make the app listen on 0.0.0.0'],
      ['Exit code 137', 'Killed, often out of memory', 'Raise the limit or find the leak'],
      ['Exit code 127', 'Command not found in the image', 'Check the spelling, and whether the tool is in that image'],
      ['exec format error', 'Image built for another CPU type', <><code>docker build --platform linux/amd64 …</code></>],
      ['No space left on device', 'Old images and build cache', <><code>docker system df</code>, then clean up</>],
    ]} />
    <h2>Be careful with these</h2>
    <Table head={['Command', 'What it can cost you']} rows={[[<code>docker compose down -v</code>, 'Also deletes the volumes, so your database is gone'], [<code>docker system prune -a</code>, 'Deletes every stopped container, unused network, unused image and unused build cache'], [<code>docker volume prune</code>, 'Deletes unused volumes that have no name. With -a, named ones too'], [<code>docker rm -f</code>, 'Kills without letting the app finish'], [<code>--privileged</code>, 'Removes most of the walls between container and host'], [<code>-v /var/run/docker.sock:…</code>, 'Gives the container control over the whole machine']]} />
    <h2>Checklist before going live</h2>
    <ul><li>Fixed version tags, for the base image and your own</li><li>Multi-stage build, small final image, runs as a normal user</li><li>No secrets in the image or in Git</li><li>Data in volumes, and a backup that you have tried to restore</li><li>Memory limit, restart policy and health check</li><li>Logs are rotated, so they can’t fill the disk</li><li>Only the needed ports are published. The database is not</li><li>Images are rebuilt regularly to get security fixes</li></ul>
    <h2>Words to know</h2>
    <label><span className="small">Find a word</span><input id="gl" type="text" value={f} onChange={e => setF(e.target.value)} style={{ maxWidth: 360, display: 'block' }} /></label>
    {g.length ? <Table head={['Word', 'Meaning']} rows={g} /> : <p style={{ marginTop: 18 }}>No word matches “{f}”. Try a shorter one.</p>}
    <h2>Where to go next</h2>
    <ul>{[['https://docs.docker.com/get-started/', 'Docker docs: get started'], ['https://docs.docker.com/build/building/best-practices/', 'Docker docs: building best practices'], ['https://docs.docker.com/compose/', 'Docker docs: Compose'], ['https://docs.docker.com/engine/security/', 'Docker docs: security'], ['https://kubernetes.io/docs/tutorials/kubernetes-basics/', 'Kubernetes basics, when you are ready for many machines']].map(([u, t]) => <li key={u}><a href={u} target="_blank" rel="noreferrer">{t}</a></li>)}</ul>
  </>
}
export const quizzes: Record<string, Q[]> = { 'trade-offs': [
  { q: 'What does Docker do for a slow app?', options: ['It makes it faster, as containers are light', 'Nothing by itself, the same code runs', 'It adds more memory to it'], answer: 1, why: 'Docker packages the app. You can run more copies more easily, but each one is as slow as before.' },
  { q: 'Your project is a static website on a hosting platform that builds from Git. Do you need Docker?', options: ['Yes, for every project', 'Yes, or it will not scale', 'Probably not, packaging is already solved'], answer: 2, why: 'The platform takes care of building and running. Docker would add work without solving a problem.' }] }
