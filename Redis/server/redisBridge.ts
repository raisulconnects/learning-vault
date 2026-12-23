import net from 'node:net'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'
import type { Reply } from '../src/engine/miniRedis.ts'

/* Browsers cannot open raw TCP sockets, so this forwards one command at a time
   from the page to a Redis on your own machine. It speaks RESP, Redis's wire format. */

export const encode = (args: string[]) =>
  `*${args.length}\r\n` + args.map(a => `$${Buffer.byteLength(a)}\r\n${a}\r\n`).join('')

/** Parse one RESP2 reply. Returns null when more bytes are needed. */
export function parse(buf: Buffer, at = 0): { reply: Reply; next: number } | null {
  const eol = buf.indexOf('\r\n', at)
  if (eol < 0) return null
  const head = buf.toString('utf8', at + 1, eol)
  const next = eol + 2
  switch (String.fromCharCode(buf[at])) {
    case '+': return { reply: { t: 'status', v: head }, next }
    case '-': return { reply: { t: 'err', v: head }, next }
    case ':': return { reply: { t: 'int', v: Number(head) }, next }
    case '$': {
      const n = Number(head)
      if (n < 0) return { reply: { t: 'nil' }, next }
      if (buf.length < next + n + 2) return null
      return { reply: { t: 'bulk', v: buf.toString('utf8', next, next + n) }, next: next + n + 2 }
    }
    case '*': {
      const n = Number(head)
      if (n < 0) return { reply: { t: 'nil' }, next }
      const v: Reply[] = []
      let p = next
      for (let i = 0; i < n; i++) {
        const r = parse(buf, p)
        if (!r) return null
        v.push(r.reply); p = r.next
      }
      return { reply: { t: 'arr', v }, next: p }
    }
  }
  return { reply: { t: 'err', v: 'Unknown reply type from server' }, next: buf.length }
}

export function send(port: number, args: string[], timeout = 3000): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const sock = net.connect({ host: '127.0.0.1', port })
    let buf: Buffer = Buffer.alloc(0)
    const fail = (e: Error) => { sock.destroy(); reject(e) }
    sock.setTimeout(timeout, () => fail(new Error('Timed out waiting for Redis')))
    sock.on('error', fail)
    sock.on('close', () => reject(new Error('Redis closed the connection')))
    sock.on('connect', () => sock.write(encode(args)))
    sock.on('data', (d: Buffer) => {
      buf = Buffer.concat([buf, d])
      const r = parse(buf)
      if (r) { resolve(r.reply); sock.destroy() }
    })
  })
}

// Each command gets its own connection, so commands that need a lasting one cannot work here.
const NEEDS_SESSION = new Set(['SUBSCRIBE', 'PSUBSCRIBE', 'SSUBSCRIBE', 'MONITOR', 'MULTI', 'EXEC', 'WATCH', 'SELECT', 'HELLO', 'SYNC', 'PSYNC'])

export function redisBridge({ port }: { port: number }): Plugin {
  const handle = async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    if (req.url !== '/api/redis') return next()
    const json = (code: number, body: unknown) => {
      res.statusCode = code
      res.setHeader('content-type', 'application/json')
      res.end(JSON.stringify(body))
    }
    // JSON-only plus an origin check stops other websites from posting commands here.
    const origin = req.headers.origin
    if (req.method !== 'POST' || !req.headers['content-type']?.startsWith('application/json') ||
        (origin && origin !== `http://${req.headers.host}`)) return json(403, { error: 'Not allowed' })
    try {
      let raw = ''
      for await (const c of req) { raw += c; if (raw.length > 1e6) return json(413, { error: 'Too large' }) }
      const { args } = JSON.parse(raw)
      if (!Array.isArray(args) || !args.length || !args.every(a => typeof a === 'string')) return json(400, { error: 'Bad command' })
      if (NEEDS_SESSION.has(args[0].toUpperCase()))
        return json(200, { reply: { t: 'err', v: `ERR ${args[0].toUpperCase()} needs a lasting connection. Try it in: docker exec -it learn-redis redis-cli` } })
      json(200, { reply: await send(port, args) })
    } catch (e) {
      json(502, { error: (e as Error).message || 'Could not reach Redis' })
    }
  }
  return {
    name: 'redis-bridge',
    configureServer(s) { s.middlewares.use(handle) },
    configurePreviewServer(s) { s.middlewares.use(handle) },
  }
}
