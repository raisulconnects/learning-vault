import { COURSE, PARTS } from './course.tsx'
import { SHOP } from './engine/texts.ts'
import { Writer } from './Writer.tsx'

const link = { textDecoration: 'none', display: 'inline-flex', alignItems: 'center' }
export function Home({ done }: { done: string[] }) {
  const next = COURSE.find(c => !done.includes(c.id)) ?? COURSE[0]
  return <>
    <h1>Learn how LLM apps work</h1>
    <p className="lead" style={{ marginBottom: 20 }}>A language model guesses the next word, again and again. Everything else is what you build around it. Start by watching one think.</p>
    <div className="row"><a className="b go" style={link} href={'#' + next.id}>{done.length ? `Continue: ${next.title}` : 'Start the first lesson'}</a><a className="b" style={link} href="#playground">Open the playground</a></div>
    <div className="live"><Writer text={SHOP} start="the lamp" look={3} />
      <p style={{ margin: '14px 0 0' }}>This is a real, very small language model. It read about 70 short sentences on lamps, and it runs in this page. It needs no key and no internet.</p></div>
    <h2>What you will learn</h2>
    <div className="map">{PARTS.map(p => <div key={p}><h3 style={{ marginBottom: 6 }}>{p}</h3>{COURSE.filter(c => c.part === p).map(c => <a key={c.id} href={'#' + c.id}><b>{c.title}</b><span>{c.lead}</span></a>)}</div>)}</div>
  </>
}
