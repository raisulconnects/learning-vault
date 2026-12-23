import { useState } from 'react'
import { hashPart, slotOf } from '../engine/crc16.ts'
import { Btn, Code, Note, Scenarios, Stage, Table, Trade, type NodeDef } from '../ui.tsx'

const RN: NodeDef[] = [{ id: 'a', x: 14, y: 50, name: 'Your app', kind: 'app' }, { id: 'p', x: 52, y: 50, phone: [69, 50], name: 'Primary', kind: 'redis' }, { id: 'r1', x: 87, y: 18, name: 'Replica 1', kind: 'redis' }, { id: 'r2', x: 87, y: 82, name: 'Replica 2', kind: 'redis' }]
const RW: [string, string][] = [['a', 'p'], ['p', 'r1'], ['p', 'r2'], ['a', 'r1']]

const NODES = ['Server 1', 'Server 2', 'Server 3', 'Server 4'], KS = ['app', 'redis', 'db', 'ai']
const owner = (slot: number, n: number) => {
  if (n === 3) return slot <= 5460 ? 0 : slot <= 10922 ? 1 : 2
  // Server 4 takes the last quarter of each older server's range, so most keys stay put.
  const [o, start, size] = slot <= 5460 ? [0, 0, 5461] : slot <= 10922 ? [1, 5461, 5462] : [2, 10923, 5461]
  return slot - start >= size * .75 ? 3 : o
}
function Cluster() {
  const [keys, setKeys] = useState(['user:1', 'user:2', 'user:3', 'cart:19', 'page:/home', '{user:7}:cart', '{user:7}:profile', 'chat:91', 'board', 'session:42'])
  const [n, setN] = useState(3), [txt, setTxt] = useState('user:42')
  const s = slotOf(txt)
  const seg = Array.from({ length: 96 }, (_, i) => owner(Math.floor(i * 16384 / 96), n))
  const moved = keys.filter(k => owner(slotOf(k), 3) !== owner(slotOf(k), 4)).length
  return <Stage title="Which server gets my key?" hint="This uses the real Redis Cluster formula: CRC16(key) mod 16384." right={<Btn onClick={() => setN(n === 3 ? 4 : 3)}>{n === 3 ? 'Add a 4th server' : 'Back to 3 servers'}</Btn>}>
    <form className="row" onSubmit={e => { e.preventDefault(); if (txt && !keys.includes(txt)) setKeys([...keys, txt]) }}><label style={{ flex: '1 1 220px' }}><span className="small">Type any key name</span><input id="ck" type="text" maxLength={60} value={txt} onChange={e => setTxt(e.target.value)} /></label><Btn go type="submit" disabled={!txt || keys.includes(txt)} style={{ alignSelf: 'end' }}>Store it</Btn></form>
    <p className="mono" style={{ margin: '14px 0 8px', maxWidth: 'none', overflowWrap: 'anywhere' }} aria-live="polite">CRC16("{hashPart(txt)}") mod 16384 = slot <b>{s}</b>, so {NODES[owner(s, n)]}</p>
    <div style={{ position: 'relative', paddingTop: 20 }}><span style={{ position: 'absolute', top: 0, left: s / 16384 * 100 + '%', transform: 'translateX(-50%)', transition: 'left .3s', fontSize: 14, lineHeight: 1.2 }} aria-hidden>▼</span>
      <div style={{ display: 'flex', height: 34, borderRadius: 8, overflow: 'hidden' }} role="img" aria-label="Slots 0 to 16383, divided between servers">{seg.map((o, i) => <i key={i} className={`k-${KS[o]}`} style={{ flex: 1, background: 'var(--k)', transition: 'background .4s' }} />)}</div>
      <div className="row small" style={{ justifyContent: 'space-between' }}><span>slot 0</span><span>slot 16383</span></div></div>
    <div className="g3" style={{ marginTop: 14 }}>{NODES.slice(0, n).map((name, i) => <div key={name} className={`panel k-${KS[i]}`} style={{ borderTop: '6px solid var(--k)' }}><h3 style={{ marginBottom: 8 }}>{name}</h3><div className="cells">{keys.filter(k => owner(slotOf(k), n) === i).map(k => <span key={k} className="cell" style={{ background: 'var(--k)' }}>{k}</span>)}</div></div>)}</div>
    <p style={{ margin: '14px 0 0' }}>{n === 4 ? `Only ${moved} of ${keys.length} keys had to move. The rest stayed where they were.` : 'Notice that both {user:7} keys are together. Only the part in curly braces counts, so you can keep related keys on one server.'}</p>
  </Stage>
}
export const Scaling = () => <>
  <p>One Redis goes a long way. You grow for one of two reasons, and they need different answers:</p>
  <ul><li><b>“What if it dies?”</b> Keep copies. This is called <b>replication</b>.</li><li><b>“It no longer fits.”</b> Split the data. This is called <b>sharding</b>, or Redis Cluster.</li></ul>
  <h2>Copies: replication and failover</h2>
  <Scenarios label="Replication" items={{
    ok: { name: 'Normal day', title: 'One primary, two copies', nodes: RN, wires: RW, steps: [
      { say: 'All writes go to the primary.', moves: [{ from: 'a', to: 'p', label: 'SET x 1' }], show: { p: 'x = 1', r1: '', r2: '' } },
      { say: 'It replies OK at once. It does not wait for the replicas.', moves: [{ from: 'p', to: 'a', label: 'OK' }], show: { a: 'Saved' } },
      { say: 'A moment later the replicas get the change. This is asynchronous replication: quick, but the copies run slightly behind.', moves: [{ from: 'p', to: 'r1', label: 'x = 1' }, { from: 'p', to: 'r2', label: 'x = 1' }], show: { r1: 'x = 1', r2: 'x = 1' } },
      { say: 'Reads may go to a replica to share the work, if slightly old data is all right.', moves: [{ from: 'r1', to: 'a', label: 'x = 1' }], hot: ['r1'] }] },
    crash: { name: 'Primary dies', title: 'Failover, and the write that got lost', nodes: RN, wires: RW, steps: [
      { say: 'The app writes x = 2. The primary answers OK.', moves: [{ from: 'p', to: 'a', label: 'OK' }], show: { p: 'x = 2', r1: 'x = 1', r2: 'x = 1', a: 'Saved x = 2' } },
      { say: 'Right then, before the replicas hear of it, the primary dies.', off: ['p'], show: { p: 'No reply' } },
      { say: 'Helpers called Sentinels (or the other servers, in a cluster) notice the silence. They wait a few seconds to be sure, and agree that it is really down.', off: ['p'], show: { r1: 'x = 1, healthy', r2: 'x = 1, healthy', a: 'Errors for a few seconds' } },
      { say: 'Replica 1 becomes the new primary, and the app connects to it.', off: ['p'], hot: ['r1'], moves: [{ from: 'a', to: 'r1', label: 'reconnect' }], show: { r1: 'New primary, x = 1', a: 'Working again' } },
      { say: 'But x is 1. The app had been told that x = 2 was saved. The WAIT command makes this less likely by waiting for replicas, but does not rule it out. This is why the final truth about money belongs in a database.', off: ['p'], hot: ['r1', 'a'], show: { a: 'Thought x = 2' } }] },
  }} />
  <h2>Splitting: Redis Cluster</h2>
  <p>A cluster cuts all keys into <b>16,384 slots</b> and shares the slots among the servers. A formula turns each key name into a slot, so nobody needs a central list.</p>
  <Cluster />
  <Note title="The cluster surprise">A command, transaction or script can only touch several keys if they are all in the same slot. Otherwise you get a CROSSSLOT error. Use curly braces to group keys that belong together, but don’t put everything in one group, or a single server does all the work.</Note>
  <h2>Do I need this yet?</h2>
  <Table head={['Stage', 'Setup', 'Move on when']} rows={[['Learning, side project', 'One Redis', 'Downtime starts to hurt'], ['Real users', 'Primary with a replica and automatic failover. A managed service does this for you.', 'Data no longer fits in memory, or one CPU core is full'], ['Big', 'Cluster: 3 or more primaries, each with a replica', 'You run in several regions of the world']]} />
  <p>Before you split, try the cheap things: shorter TTLs, smaller values, pipelines, a bigger machine. Many successful products never need a cluster.</p>
  <Code title="See how your server is doing" src={`INFO stats          # keyspace_hits and keyspace_misses give your hit rate
INFO memory         # used_memory compared with maxmemory
INFO replication    # are the replicas connected, how far behind?
SLOWLOG GET 10      # the slowest recent commands
redis-cli --bigkeys # find keys that are too large`} />
  <Trade gain={['Copies: survive a dead server', 'Cluster: more memory and more writes', 'Add servers while running']} cost={['Copies run slightly behind, and a failover can lose the last writes', 'Cluster: limits on commands with several keys', 'More machines, more cost, more to watch']} />
</>
