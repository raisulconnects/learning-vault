import test from 'node:test'
import assert from 'node:assert/strict'
import net from 'node:net'
import { MiniRedis, format, tokenize, COMMANDS } from '../src/engine/miniRedis.ts'
import { slotOf, crc16 } from '../src/engine/crc16.ts'
import { encode, parse, send } from '../server/redisBridge.ts'

const make = () => { let t = 1000; const r = new MiniRedis(() => t); return { q: (s: string) => format(r.run(s)), tick: (ms: number) => { t += ms }, r } }

test('strings, NX and expiry', () => {
  const { q, tick } = make()
  assert.equal(q('GET a'), '(nil)')
  assert.equal(q('SET a "hi there" EX 5'), 'OK')
  assert.equal(q('SET a x NX'), '(nil)')
  assert.equal(q('GET a'), '"hi there"')
  assert.equal(q('TTL a'), '(integer) 5')
  tick(5000)
  assert.equal(q('GET a'), '(nil)')
  assert.equal(q('TTL a'), '(integer) -2')
  assert.equal(q('SET a 1 EX 0'), "(error) ERR invalid expire time in 'set' command")
})
test('INCR keeps the TTL, SET clears it', () => {
  const { q } = make()
  q('SET n 1 EX 9'); assert.equal(q('INCR n'), '(integer) 2'); assert.equal(q('TTL n'), '(integer) 9')
  q('SET n 1'); assert.equal(q('TTL n'), '(integer) -1')
  q('SET w hi'); assert.match(q('INCR w'), /not an integer/)
})
test('collections', () => {
  const { q } = make()
  assert.equal(q('HSET u name Ana age 30'), '(integer) 2')
  assert.equal(q('HINCRBY u age 1'), '(integer) 31')
  assert.match(q('GET u'), /WRONGTYPE/)
  q('RPUSH l a b'); q('LPUSH l z'); assert.equal(q('LRANGE l 0 -1'), '1) "z"\n2) "a"\n3) "b"')
  q('LPOP l'); q('LPOP l'); q('LPOP l'); assert.equal(q('EXISTS l'), '(integer) 0')
  q('SADD s a b'); q('SADD t b c'); assert.equal(q('SINTER s t'), '1) "b"')
  q('ZADD z 10 a 30 b 20 c'); assert.equal(q('ZRANGE z 0 1 REV WITHSCORES'), '1) "b"\n2) "30"\n3) "c"\n4) "20"')
  assert.equal(q('ZREVRANK z a'), '(integer) 2')
  assert.equal(q('XADD x * k v'), '"1000-0"'); assert.equal(q('XADD x * k v'), '"1000-1"')
})
test('failed commands leave nothing behind', () => {
  const { q } = make()
  assert.match(q('ZADD z nope a'), /not a valid float/); assert.equal(q('EXISTS z'), '(integer) 0')
  assert.match(q('HINCRBY h f x'), /not an integer/); assert.equal(q('EXISTS h'), '(integer) 0')
})
test('every listed command is implemented', () => {
  for (const [name, s] of Object.entries(COMMANDS)) {
    const { r } = make()
    const out = r.exec([name, ...Array(s.min).fill('1')])
    if (out.t === 'err') assert.doesNotMatch(out.v, /not implemented/, name)
  }
})
test('tokenizer', () => {
  assert.deepEqual(tokenize(`SET a "b c" ''`), ['SET', 'a', 'b c', ''])
  assert.throws(() => tokenize('SET a "b'))
})
test('cluster slots match the Redis spec', () => {
  assert.equal(crc16('123456789'), 0x31c3)
  assert.equal(slotOf('foo'), 12182)
  assert.equal(slotOf('{user:1}:cart'), slotOf('user:1'))
})
test('RESP bridge survives a reply split across packets', async () => {
  assert.equal(encode(['GET', 'é']), '*2\r\n$3\r\nGET\r\n$2\r\né\r\n')
  assert.equal(parse(Buffer.from('$5\r\nhel')), null)
  const srv = net.createServer(s => s.on('data', () => { s.write('*2\r\n$2\r\nh'); setTimeout(() => s.write('i\r\n:7\r\n'), 20) }))
  await new Promise<void>(r => srv.listen(0, '127.0.0.1', r))
  const out = await send((srv.address() as net.AddressInfo).port, ['X'])
  assert.deepEqual(out, { t: 'arr', v: [{ t: 'bulk', v: 'hi' }, { t: 'int', v: 7 }] })
  srv.close()
})
