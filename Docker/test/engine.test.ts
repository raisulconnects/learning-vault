import test from 'node:test'
import assert from 'node:assert/strict'
import { MiniDocker, HELP, tokenize } from '../src/engine/miniDocker.ts'

const make = () => {
  let t = 1_000_000, n = 0
  const d = new MiniDocker({ now: () => t, id: () => (++n).toString(16).padStart(4, 'a').padEnd(64, '0') })
  const ok = (s: string) => { const r = d.run(s); assert.ok(!r.err, `${s}\n${r.out}`); return r.out }
  const no = (s: string, re: RegExp) => { const r = d.run(s); assert.ok(r.err, `should fail: ${s}\n${r.out}`); assert.match(r.out, re); return r.out }
  return { d, ok, no, tick: (s: number) => { t += s * 1000; d.settle() }, c: (name: string) => d.containers.find(c => c.name === name)! }
}
/** The parts of the machine that a refused command must not touch. */
const snap = (d: MiniDocker) => JSON.stringify({ i: d.images.map(i => [i.id, i.tags]), c: d.containers.map(c => [c.id, c.state, [...c.files]]), v: d.volumes.map(v => [v.name, [...v.files]]), n: d.networks.map(n => n.name), h: [...d.hostDirs.keys()] })

test('splitting a line', () => {
  assert.deepEqual(tokenize(`a "b c" 'd "e"' "" f\\g`).map(t => t.v), ['a', 'b c', 'd "e"', '', 'f\\g'])
  assert.deepEqual(tokenize('a>>b && "c > d"').map(t => [t.v, !!t.op]), [['a', false], ['>>', true], ['b', false], ['&&', true], ['c > d', false]])
  assert.deepEqual(tokenize(`"$A" '$A'`, { A: 'x' }).map(t => t.v), ['x', '$A'])
})

test('pull: shared layers already exist, second pull is up to date', () => {
  const { d, ok, no } = make()
  assert.doesNotMatch(ok('docker pull nginx'), /Already exists/)
  const out = ok('docker pull postgres:18')
  assert.equal(out.match(/Already exists/g)?.length, 1)
  assert.equal(out.match(/Pull complete/g)?.length, 3)
  assert.match(ok('docker pull nginx'), /Image is up to date for nginx:latest/)
  assert.equal(d.images.length, 2)
  assert.equal(d.sharedBy(d.images[0].layers[0].id).length, 2)
  const sum = d.images.flatMap(i => i.layers).reduce((s, l) => s + l.mb, 0)
  assert.ok(Math.abs(sum - d.diskMb() - 78) < 1e-6)
  no('docker pull mysql', /Playground: it has no image called mysql:latest/)
  no('docker pull nginx:0.1', /no image called/); no('docker pull Nginx', /must be lowercase/); no('docker pull', /requires 1 argument/)
  assert.equal(d.images.length, 2)
})

test('two tags of one image are one image', () => {
  const { d, ok } = make()
  ok('docker pull postgres'); ok('docker pull postgres:18')
  assert.equal(d.images.length, 1)
  assert.match(ok('docker images'), /postgres:18[\s\S]*postgres:latest/)
  assert.equal(ok('docker rmi postgres'), 'Untagged: postgres:latest')
  assert.equal(d.images.length, 1)
  assert.match(ok('docker rmi postgres:18'), /Deleted: sha256/)
  assert.equal(d.images.length, 0)
})

test('hello-world and alpine finish at once', () => {
  const { ok, no, c } = make()
  assert.match(ok('docker run --name hi hello-world'), /Unable to find image 'hello-world:latest' locally[\s\S]*Hello from Docker!/)
  assert.equal(c('hi').state, 'exited'); assert.equal(c('hi').exitCode, 0)
  assert.doesNotMatch(ok('docker ps'), /hi$/); assert.match(ok('docker ps -a'), /Exited \(0\) Less than a second ago.*hi$/)
  ok('run -d --name aa alpine'); assert.equal(c('aa').state, 'exited')
  assert.equal(ok('docker run --rm alpine echo hello there'), 'hello there')
  assert.equal(c('aa').image, 'alpine')
  no('docker exec aa ls', /is not running/)
  no('docker run hello-world sh', /not even a shell/)
})

test('-it: shell notes and flags in one bunch', () => {
  const { ok, c, d } = make()
  assert.match(ok('docker run -it --name xx alpine sh'), /as if you typed exit/); assert.equal(c('xx').state, 'exited')
  ok('docker run -dit --name yy alpine'); assert.equal(c('yy').state, 'running')
  ok('docker run -itd --rm --name zz alpine sh'); assert.equal(c('zz').state, 'running')
  ok('docker stop zz'); assert.equal(c('zz'), undefined)
  assert.equal(d.containers.length, 2)
})

test('sleep ends by the clock', () => {
  const { ok, c, tick } = make()
  ok('docker run -d --name ss alpine sleep 30'); tick(29); assert.equal(c('ss').state, 'running')
  assert.match(ok('docker ps'), /Up 29 seconds/)
  tick(1); assert.equal(c('ss').state, 'exited'); assert.equal(c('ss').exitCode, 0)
  ok('docker run -d --name ff alpine tail -f /dev/null'); tick(9999); assert.equal(c('ff').state, 'running')
  ok('docker stop ff'); assert.equal(c('ff').exitCode, 137)
})

test('web server: ports, page and stopping', () => {
  const { d, ok, no, c } = make()
  assert.equal(d.visit(8080).ok, false)
  ok('docker run -d --name web -p 8080:80 nginx')
  assert.match(ok('docker ps'), /0\.0\.0\.0:8080->80\/tcp/)
  assert.deepEqual(d.visit(8080), { ok: true, from: 'web', title: '200 OK', body: 'Welcome to nginx!' })
  assert.equal(ok('curl localhost:8080'), 'Welcome to nginx!')
  ok('docker stop web'); assert.equal(c('web').exitCode, 0); no('curl localhost:8080', /Failed to connect/)
  ok('docker start web'); assert.ok(d.visit(8080).ok)
  ok('docker kill web'); assert.equal(c('web').exitCode, 137); no('docker kill web', /is not running/)
  assert.equal(ok('docker stop web'), 'web')
  ok('docker run -d --name wrong -p8081:3000 nginx'); assert.match(d.visit(8081).body, /no program listens there\. nginx listens on 80/)
  ok('docker run -d --name priv nginx'); assert.match(ok('docker ps'), /\s80\/tcp\s+priv/)
  ok('docker run -d --name rnd -p 80 nginx'); assert.equal(c('rnd').ports[0].host, 32768)
})

test('refused run leaves nothing behind', () => {
  const { d, ok, no } = make()
  ok('docker run -d --name web -p 8080:80 nginx'); ok('docker pull alpine'); ok('docker pull postgres:18')
  const before = snap(d)
  const cases: [string, RegExp][] = [
    ['docker run -d --name web nginx', /Conflict\. The container name "\/web" is already in use by container "[0-9a-f]{64}"/],
    ['docker run -d --name web2 -p 8080:80 -v new:/x nginx', /Bind for 0\.0\.0\.0:8080 failed: port is already allocated/],
    ['docker run -d -p 9000:80 -p 9000:81 nginx', /port is already allocated/],
    ['docker run -d --network nope -v new:/x nginx', /network nope not found/],
    ['docker run -d -p 99999:80 nginx', /invalid hostPort: 99999/], ['docker run -d -p abc nginx', /invalid publish/],
    ['docker run -d -p 1-2:1-2 nginx', /port ranges/],
    ['docker run -d --name a nginx', /Invalid container name \(a\)/], ['docker run -d --name "a b" nginx', /Invalid container name/],
    ['docker run -d -v data:relative nginx', /mount path must be absolute/], ['docker run -d -v "a b:/x" nginx', /invalid characters/],
    ['docker run -d -v aa:/x -v bb:/x nginx', /Duplicate mount point: \/x/], ['docker run -d -v ./new:/x:zz nginx', /invalid mode/],
    ['docker run --rm --restart always nginx', /cannot specify both --restart and --rm/], ['docker run --restart maybe nginx', /unknown policy 'maybe'/],
    ['docker run -m 1m nginx', /6MB/], ['docker run -m lots nginx', /invalid size/],
    ['docker run --gpus all nginx', /does not know --gpus/], ['docker run -dz nginx', /does not know -z/], ['docker run nginx -p 80:80', /after the image name/],
    ['docker run --network host nginx', /not imitated/], ['docker run --name', /flag needs an argument/], ['docker run -d', /requires at least 1 argument/],
    ['docker run alpine apk add curl', /does not know "apk"/], ['docker run -v new:/x alpine sh -c "echo a > /x/b && apk add x"', /does not know "apk"/],
    ['docker run python', /no image called python/], ['docker run lamp-shop', /pull access denied[\s\S]*docker build/],
    ['docker run alpine echo hi > file', /your own computer's shell/], ['docker ps && docker ps', /one command at a time/], ['docker run "alpine', /never closed/],
  ]
  for (const [cmd, re] of cases) { no(cmd, re); assert.equal(snap(d), before, cmd) }
})

test('a name clash after a download keeps only the download', () => {
  const { d, ok, no } = make()
  ok('docker run -d --name web nginx')
  no('docker run --name web redis', /Pull complete[\s\S]*Conflict/)
  assert.equal(d.containers.length, 1); assert.equal(d.images.length, 2); assert.equal(d.volumes.length, 0)
})

test('port clash on start keeps the container stopped', () => {
  const { ok, no, c } = make()
  ok('docker run -d --name one -p 8080:80 nginx'); ok('docker stop one'); ok('docker run -d --name two -p 8080:80 nginx')
  no('docker start one', /port is already allocated\nError: failed to start containers: one/); assert.equal(c('one').state, 'exited')
  no('docker restart one', /port is already allocated/); ok('docker rm -f two'); ok('docker start one'); assert.equal(c('one').state, 'running')
})

test('postgres: password, data and the version 18 path', () => {
  const { d, ok, c } = make()
  ok('docker run -d --name db postgres:18'); assert.equal(c('db').state, 'exited'); assert.equal(c('db').exitCode, 1); assert.equal(c('db').logsRead, false)
  assert.match(ok('docker logs db'), /superuser password is not specified/); assert.equal(c('db').logsRead, true)
  assert.match(d.run('docker run --rm postgres:18').out, /POSTGRES_PASSWORD/)
  ok('docker run -d --name ee -e POSTGRES_PASSWORD= postgres:18'); assert.equal(c('ee').exitCode, 1)
  ok('docker run -d --name good -e POSTGRES_PASSWORD=x postgres:18'); assert.equal(c('good').state, 'running')
  ok('docker run -d --name trust -e POSTGRES_HOST_AUTH_METHOD=trust postgres:18'); assert.equal(c('trust').state, 'running')
  ok('docker run -d --name old -e POSTGRES_PASSWORD=x -v pp:/var/lib/postgresql/data postgres:18'); assert.equal(c('old').exitCode, 1)
  assert.match(ok('docker logs old'), /in 18\+/)
})

test('named volume survives rm, anonymous one is orphaned, writable layer is gone', () => {
  const { d, ok, no, c } = make()
  const run = (v: string) => ok(`docker run -d --name db -e POSTGRES_PASSWORD=x ${v} postgres:18`)
  const save = 'docker exec db sh -c "echo order 1 > /var/lib/postgresql/orders.txt"'
  run(''); ok(save); assert.equal(ok('docker exec db cat /var/lib/postgresql/orders.txt'), 'order 1'); assert.equal(d.volumes.length, 1); assert.ok(d.volumes[0].anon)
  ok('docker rm -f db'); run(''); no('docker exec db cat /var/lib/postgresql/orders.txt', /No such file or directory/); assert.equal(d.volumes.length, 2)
  ok('docker rm -f -v db'); assert.equal(d.volumes.length, 1)
  assert.match(ok('docker volume prune -f'), /Deleted Volumes/); assert.equal(d.volumes.length, 0)
  run('-v shop:/var/lib/postgresql'); ok(save); ok('docker rm -fv db'); assert.equal(d.volumes[0].name, 'shop'); run('-v shop:/var/lib/postgresql')
  assert.equal(ok('docker exec db cat /var/lib/postgresql/orders.txt'), 'order 1'); assert.match(ok('docker logs db'), /Skipping initialization/)
  // The password is only needed for an empty store.
  ok('docker rm -f db'); ok('docker run -d --name db -v shop:/var/lib/postgresql postgres:18'); assert.equal(c('db').state, 'running')
  // Writable layer: kept across stop and start, lost on rm.
  ok('docker run -d --name ww nginx'); ok('docker exec ww sh -c "echo note > /note.txt"'); ok('docker restart ww'); assert.equal(ok('docker exec ww cat /note.txt'), 'note')
  ok('docker rm -f ww'); ok('docker run -d --name ww nginx'); no('docker exec ww cat /note.txt', /No such file/)
})

test('volumes: create, use, refuse, remove', () => {
  const { d, ok, no } = make()
  assert.equal(ok('docker volume create data'), 'data'); ok('docker volume create data'); assert.equal(d.volumes.length, 1)
  no('docker volume create a/b', /invalid characters/); no('docker volume create a', /too short/); no('docker volume rm nope', /no such volume/)
  ok('docker run -d --name aa -v data:/usr/share/nginx/html nginx')
  assert.equal(d.volumes[0].files.get('index.html')?.text, 'Welcome to nginx!', 'an empty volume is filled from the image')
  no('docker volume rm data', /volume is in use - \[/); ok('docker stop aa'); no('docker volume rm data', /in use/)
  ok('docker rm aa'); ok('docker volume rm data'); assert.equal(d.volumes.length, 0)
})

test('bind mounts and read-only', () => {
  const { d, ok, no } = make()
  ok('docker run -d --name aa -p 8080:80 -v ./site:/usr/share/nginx/html:ro nginx'); assert.equal(d.visit(8080).body, 'Hello from my own folder!')
  no('docker exec aa sh -c "echo x > /usr/share/nginx/html/index.html"', /Read-only file system/)
  assert.equal(d.hostDirs.get('site')?.get('index.html')?.text, 'Hello from my own folder!')
  ok('docker run -d --name bb -p 8081:80 -v ${PWD}/empty:/usr/share/nginx/html nginx'); assert.equal(d.visit(8081).title, '403 Forbidden')
  ok('docker exec bb sh -c "echo hi > /usr/share/nginx/html/index.html"'); assert.equal(d.visit(8081).body, 'hi'); assert.equal(d.hostDirs.get('empty')?.get('index.html')?.text, 'hi')
  ok('docker run -d --name ww -v "C:\\code\\shop:/x" nginx'); assert.ok(d.hostDirs.has('C:/code/shop')); assert.equal(d.volumes.length, 0)
})

test('exec: files, folders, env', () => {
  const { ok, no } = make()
  ok('docker run -d --name ww -e COLOUR=blue nginx')
  assert.match(ok('docker exec ww ls /'), /etc\n/); assert.match(ok('docker exec -it ww ls -la /usr/share/nginx/html'), /index\.html/)
  assert.match(ok('docker exec ww env'), /COLOUR=blue/); assert.equal(ok('docker exec ww sh -c "echo $COLOUR sky"'), 'blue sky'); assert.equal(ok(`docker exec ww sh -c "echo '$COLOUR'"`), '$COLOUR')
  assert.equal(ok('docker exec -e X=1 ww printenv X'), '1')
  ok('docker exec ww sh -c "echo a > /tmp/n; echo b >> /tmp/n"'); assert.equal(ok('docker exec ww cat /tmp/n'), 'a\nb')
  no('docker exec ww sh -c "echo a > /nope/n"', /Directory nonexistent/); no('docker exec ww cat /tmp', /Is a directory/)
  no('docker exec ww sh -c "cat /missing && echo yes"', /^cat: \/missing: No such file or directory$/)
  ok('docker exec ww rm /usr/share/nginx/html/index.html'); no('docker exec ww cat /usr/share/nginx/html/index.html', /No such file/)
  no('docker exec ww bash', /cannot hold a shell/); no('docker exec ww vim', /does not know "vim"/); no('docker exec ww', /at least 2 arguments/); no('docker exec none ls', /No such container: none/)
})

test('networks: names work only on your own network', () => {
  const { d, ok, no, c } = make()
  ok('docker network create shop'); no('docker network create shop', /already exists/)
  ok('docker run -d --name db --network shop -e POSTGRES_PASSWORD=x postgres:18'); ok('docker run -d --name in --network shop nginx'); ok('docker run -d --name out nginx'); ok('docker run -d --name out2 nginx')
  assert.match(ok('docker exec in getent hosts db'), new RegExp(`^${c('db').ip.replaceAll('.', '\\.')} +db$`)); assert.notEqual(c('db').ip, c('in').ip)
  no('docker exec out getent hosts db', /^$/); no('docker exec out getent hosts out2', /^$/)
  assert.match(ok('docker run --rm --network shop alpine ping -c 1 db'), /64 bytes/); no('docker run --rm alpine ping db', /bad address/)
  no('docker network rm shop', /has active endpoints/); no('docker network rm bridge', /pre-defined/); no('docker network rm zz', /not found/)
  ok('docker stop db in'); ok('docker network rm shop'); no('docker start db', /network shop not found/); assert.equal(c('db').state, 'exited'); assert.equal(d.networks.length, 3)
})

test('lamp-shop: build, cache, and finding its database', () => {
  const { d, ok, no } = make()
  no('docker build lamp-shop', /give the image a name/); no('docker build -t lamp-shop', /requires 1 argument/); no('docker build -t Lamp .', /must be lowercase/); no('docker build -t lamp-shop ./other', /not found/); no('docker build -t nginx .', /another name/)
  assert.equal(d.images.length, 0); assert.equal(d.buildCache.size, 0)
  assert.doesNotMatch(ok('docker build -t lamp-shop .'), /CACHED/); assert.equal(ok('docker build -t lamp-shop:2 .').match(/CACHED/g)?.length, 5); assert.equal(d.images.length, 1)
  assert.match(ok('docker build --no-cache -t lamp-shop .'), /npm ci --omit=dev\n#6 DONE/)
  ok('docker run -d --name app -p 3000:3000 lamp-shop'); assert.match(d.visit(3000).body, /ENOTFOUND db/)
  ok('docker network create nn'); ok('docker run -d --name db --network nn -e POSTGRES_PASSWORD=x postgres:18'); ok('docker rm -f app'); ok('docker run -d --name app --network nn -p 3000:3000 lamp-shop'); assert.match(d.visit(3000).body, /desk lamp/)
  ok('docker stop db'); assert.equal(d.visit(3000).ok, false)
  ok('docker run -d --network nn -p 3001:3000 -e DATABASE_URL=postgres://u:p@localhost:5432/x lamp-shop'); assert.match(d.visit(3001).body, /means that container itself/)
  assert.match(ok('docker pull node:24-slim'), /Already exists[\s\S]*Already exists/)
})

test('rm and rmi refuse what is in use', () => {
  const { d, ok, no } = make()
  ok('docker run -d --name ww nginx')
  no('docker rm ww', /cannot remove container "ww": container is running/); no('docker rmi nginx', /cannot be forced/); no('docker rmi -f nginx', /cannot be forced/)
  ok('docker stop ww'); no('docker rmi nginx', /must force/); assert.equal(d.images.length, 1)
  const r = d.run('docker rm nope ww'); assert.ok(r.err); assert.match(r.out, /No such container: nope\nww/); assert.equal(d.containers.length, 0)
  ok('docker rmi nginx'); assert.equal(d.images.length, 0); no('docker rmi nginx', /No such image: nginx:latest/)
  ok('docker run --name aa alpine'); ok('docker rmi -f alpine'); assert.equal(d.images.length, 1); assert.doesNotMatch(ok('docker images'), /untagged/); assert.match(ok('docker images -a'), /untagged/)
})

test('restart policy and memory limit', () => {
  const { ok, c, tick } = make()
  ok('docker run -d --name pp --restart always postgres:18'); assert.equal(c('pp').state, 'restarting'); assert.match(ok('docker ps'), /Restarting \(1\)/)
  tick(1); tick(2); assert.equal(c('pp').restarts, 2); ok('docker stop pp'); tick(100); assert.equal(c('pp').state, 'exited')
  ok('docker run -d --name qq --restart on-failure:2 postgres:18'); tick(1); tick(5); tick(50); assert.equal(c('qq').state, 'exited'); assert.equal(c('qq').restarts, 2)
  ok('docker run -d --name mm -m 20m postgres:18'); assert.equal(c('mm').exitCode, 137); assert.match(ok('docker inspect mm'), /"OOMKilled": true/)
  ok('docker run -d --name nn -m 1g nginx'); assert.match(ok('docker stats --no-stream'), /8MiB \/ 1GiB/)
})

test('prune asks first, and keeps named volumes', () => {
  const { d, ok, no } = make()
  ok('docker network create nn'); ok('docker run --name aa -v keep:/d alpine sh -c "echo x > /d/f"'); ok('docker run -d --name bb redis'); ok('docker pull nginx'); ok('docker build -t lamp-shop .')
  const before = snap(d); for (const x of ['system', 'container', 'image', 'volume']) no(`docker ${x} prune`, /Are you sure/); assert.equal(snap(d), before)
  assert.match(ok('docker system prune -f'), /Deleted Containers:[\s\S]*Deleted Networks:\nnn/); assert.equal(d.images.length, 4); assert.equal(d.containers.length, 1); assert.equal(d.buildCache.size, 0)
  assert.match(ok('docker system prune -a --volumes -f'), /untagged: nginx:latest[\s\S]*reclaimed space: \d+MB/); assert.deepEqual(d.images.map(i => i.def.repo), ['redis'])
  assert.equal(d.volumes.find(v => v.name === 'keep')?.files.get('f')?.text, 'x'); assert.equal(d.volumes.length, 2)
  ok('docker rm -f bb'); ok('docker volume prune -f'); assert.equal(d.volumes.length, 1); ok('docker volume prune -a -f'); assert.equal(d.volumes.length, 0)
})

test('ids, lists of ids, aliases, inspect and help', () => {
  const { d, ok, no } = make()
  ok('docker container run -d --name aa nginx'); ok('docker run -d nginx'); assert.notEqual(d.containers[1].name, '')
  assert.match(ok(`docker inspect ${d.containers[0].id.slice(0, 8)}`), /"Name": "\/aa"/); assert.equal(JSON.parse(ok('docker inspect nginx'))[0].RepoTags[0], 'nginx:latest')
  no('docker inspect zz', /no such object: zz/); no('docker volume inspect zz', /no such volume/); assert.match(ok('docker network inspect bridge'), /172\.17\.0\.2/)
  ok('docker rm -f $(docker ps -aq)'); assert.equal(d.containers.length, 0); no('docker rm -f $(docker ps -aq)', /at least 1 argument/); no('docker rm $(docker ps)', /only lists of ids/)
  ok('docker image ls'); ok('docker container ls -a'); ok('docker image rm nginx')
  for (const h of ['docker', 'docker help', 'help', 'docker --help']) assert.equal(ok(h), HELP)
  assert.match(ok('docker run --help'), /run \[flags\]/)
  no('docker swarm init', /not something this imitation knows/); no('docker toString', /not something/); no('docker compose up', /Compose/); no('docker volume', /one more word/); assert.equal(ok('  '), '')
})

test('works with its own clock and ids', () => {
  const d = new MiniDocker(); assert.match(d.run('docker run -d nginx').out, /[0-9a-f]{64}$/)
})
