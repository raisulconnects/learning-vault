import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/familjen-grotesk'
import '@fontsource-variable/atkinson-hyperlegible-next'
import '@fontsource-variable/jetbrains-mono'
import './styles.css'
import { COURSE, PARTS } from './course.tsx'
import { Home } from './Home.tsx'
import { Btn, Quiz } from './ui.tsx'

const load = <T,>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? '') ?? d } catch { return d } }
const save = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* private mode: progress lasts until reload */ } }
const route = () => location.hash.slice(1)

function App() {
  const [id, setId] = useState(route)
  const [done, setDone] = useState<string[]>(() => load('redis-done', []).filter((d: string) => COURSE.some(c => c.id === d)))
  const [open, setOpen] = useState(false)
  const [theme, setTheme] = useState<string>(() => load('redis-theme', matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'))
  useEffect(() => { const f = () => { setId(route()); setOpen(false); scrollTo(0, 0) }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  useEffect(() => { document.documentElement.dataset.theme = theme }, [theme])
  const i = COURSE.findIndex(c => c.id === id), l = COURSE[i]
  useEffect(() => { document.title = l ? `${l.title} | Learn Redis` : 'Learn Redis by watching it move' }, [l])
  const flip = () => { const t = theme === 'dark' ? 'light' : 'dark'; setTheme(t); save('redis-theme', t) }
  const finish = () => {
    if (l && !done.includes(l.id)) { const d = [...done, l.id]; setDone(d); save('redis-done', d) }
    location.hash = COURSE[i + 1]?.id ?? ''
  }
  return <div className="shell">
    <header className="top"><a className="brand" href="#" style={{ padding: 0 }}><i />Learn Redis</a><Btn aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Close' : 'Lessons'}</Btn></header>
    <nav className={'side' + (open ? ' open' : '')} aria-label="Lessons">
      <a className="brand" href="#"><i />Learn Redis</a>
      <div className="progress">{done.length} of {COURSE.length} finished<div className="meter"><i style={{ width: done.length / COURSE.length * 100 + '%' }} /></div></div>
      {PARTS.map(p => <div key={p}><h2>{p}</h2>{COURSE.filter(c => c.part === p).map(c => <a key={c.id} className="l" href={'#' + c.id} aria-current={c.id === id ? 'page' : undefined}><span className={'tick' + (done.includes(c.id) ? ' on' : '')} role="img" aria-label={done.includes(c.id) ? 'Finished' : 'Not finished'} />{c.title}</a>)}</div>)}
      <div style={{ padding: '22px 10px 0' }}><Btn onClick={flip}>{theme === 'dark' ? 'Use light colours' : 'Use dark colours'}</Btn></div>
    </nav>
    <main className="main"><div className="wrap" key={id}>{l ? <>
      <h1>{l.title}</h1><p className="lead">{l.lead}</p>
      <l.C />
      {l.quiz && <section className="quiz"><h2>Check yourself</h2><Quiz items={l.quiz} /></section>}
      <div className="pager">{i > 0 ? <a className="b" style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center' }} href={'#' + COURSE[i - 1].id}>Back: {COURSE[i - 1].title}</a> : <span />}
        <Btn go onClick={finish}>{COURSE[i + 1] ? `Finish and go to: ${COURSE[i + 1].title}` : 'Finish the course'}</Btn></div>
    </> : <Home done={done} />}</div></main>
  </div>
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
