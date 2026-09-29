import { useCallback, useEffect, useMemo, useState } from 'react'
import { api } from './api'
import { BottomNav } from './components/BottomNav'
import { ProgramCard } from './components/ProgramCard'
import { ProgramComposer } from './components/ProgramComposer'
import { ProgramDetail } from './components/ProgramDetail'
import { RankingPanel } from './components/RankingPanel'
import { SearchControls } from './components/SearchControls'
import type { AppMode, Category, Program, Rankings, Tag } from './types'
import './App.css'

const cheerLines = ['神回の予感！', '視聴率、急上昇！', 'その企画、好き！', '歓声が届いた！', 'いいね、もう一回！']
const emptyRankings: Rankings = { overall: [], trending: [], windowMinutes: 60 }

function App() {
  const [mode, setMode] = useState<AppMode>('dream')
  const [programs, setPrograms] = useState<Program[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [tags, setTags] = useState<Tag[]>([])
  const [rankings, setRankings] = useState<Rankings>(emptyRankings)
  const [windowMinutes, setWindowMinutes] = useState(60)
  const [query, setQuery] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [tag, setTag] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [composerOpen, setComposerOpen] = useState(false)
  const [activeProgram, setActiveProgram] = useState<Program | null>(null)
  const [feedbacks, setFeedbacks] = useState<Record<string, { id: number; text: string }>>({})
  const [clock, setClock] = useState(new Date())

  const loadFeed = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true)
    try {
      const feed = await api.programs({ mode, q: query.trim() || undefined, categoryId: categoryId || undefined, tag: tag || undefined })
      setPrograms(feed)
      setError('')
      setActiveProgram((current) => current ? feed.find((item) => item.id === current.id) ?? current : null)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : '企画を読み込めませんでした。')
    } finally {
      setLoading(false)
    }
  }, [mode, query, categoryId, tag])

  const loadRankings = useCallback(async () => {
    try { setRankings(await api.rankings(windowMinutes)) } catch { /* keep the last good rankings visible */ }
  }, [windowMinutes])

  useEffect(() => {
    void api.meta().then((meta) => { setCategories(meta.categories); setTags(meta.tags) }).catch(() => setError('APIに接続できません。pnpm devでアプリを起動してください。'))
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadFeed(false) }, 0)
    return () => window.clearTimeout(timer)
  }, [loadFeed])
  useEffect(() => {
    const timer = window.setTimeout(() => { void loadRankings() }, 0)
    return () => window.clearTimeout(timer)
  }, [loadRankings])
  useEffect(() => {
    const timer = window.setInterval(() => { setClock(new Date()); void loadFeed(false); void loadRankings() }, 15000)
    return () => window.clearInterval(timer)
  }, [loadFeed, loadRankings])

  const modePrograms = useMemo(() => programs, [programs])
  const activeFilterLabel = query ? `「${query}」のキーワード検索` : categoryId ? categories.find((item) => item.id === categoryId)?.name : tag ? `${tag} のタグ` : ''

  function clearFilters() { setLoading(true); setQuery(''); setCategoryId(''); setTag('') }
  function selectQuery(value: string) { setLoading(true); setQuery(value); setCategoryId(''); setTag('') }
  function selectCategory(value: string) { setLoading(true); setCategoryId(value); setQuery(''); setTag('') }
  function selectTag(value: string) { setLoading(true); setTag(value); setQuery(''); setCategoryId('') }

  function updateProgram(programId: string, update: (program: Program) => Program) {
    setPrograms((current) => current.map((program) => program.id === programId ? update(program) : program))
    setActiveProgram((current) => current?.id === programId ? update(current) : current)
    setRankings((current) => ({
      ...current,
      overall: current.overall.map((row) => row.program.id === programId ? { ...row, program: update(row.program) } : row),
      trending: current.trending.map((row) => row.program.id === programId ? { ...row, program: update(row.program), recentVotes: row.recentVotes + 1 } : row),
    }))
  }

  async function onVote(programId: string, mediaAssetId?: string) {
    const local = programs.find((item) => item.id === programId) ?? activeProgram
    if (!local || local.id !== programId) return
    updateProgram(programId, (program) => ({ ...program, totalVotes: program.totalVotes + 1 }))
    const feedbackId = Date.now() + Math.floor(Math.random() * 1000)
    setFeedbacks((current) => ({ ...current, [programId]: { id: feedbackId, text: cheerLines[Math.floor(Math.random() * cheerLines.length)]! } }))
    window.setTimeout(() => setFeedbacks((current) => current[programId]?.id === feedbackId ? Object.fromEntries(Object.entries(current).filter(([id]) => id !== programId)) : current), 1050)
    try {
      const receipt = await api.vote(programId, mediaAssetId)
      updateProgram(programId, (program) => ({ ...program, totalVotes: Math.max(program.totalVotes, receipt.totalVotes) }))
      void loadRankings()
    } catch (voteError) {
      updateProgram(programId, (program) => ({ ...program, totalVotes: Math.max(0, program.totalVotes - 1) }))
      setError(voteError instanceof Error ? voteError.message : '投票を記録できませんでした。もう一度お試しください。')
    }
  }

  function openProgramById(programId: string) {
    const found = programs.find((item) => item.id === programId) ?? rankings.overall.find((row) => row.program.id === programId)?.program
    if (found) setActiveProgram(found)
  }

  function onCreated(program: Program) {
    setMode('dream')
    clearFilters()
    setComposerOpen(false)
    setPrograms((current) => [program, ...current.filter((item) => item.id !== program.id)])
    setActiveProgram(program)
    setTimeout(() => { void loadRankings() }, 300)
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand-lockup" href="#top" aria-label="PLAN-BA ホーム"><span className="brand-mark">P<span>!</span></span><span><strong>PLAN-BA</strong><small>プランバ</small></span></a>
        <div className="topbar-center"><span className="broadcast-dot" /> 企画の妄想、実写でオンエア。</div>
        <div className="topbar-actions"><span className="producer-pill"><span>🎛️</span> 視聴者ログイン不要</span><button type="button" className="header-create" onClick={() => setComposerOpen(true)}>＋ <span>企画する</span></button></div>
      </header>

      <main id="top">
        <div className="page-container">
          <section className={`hero-banner ${mode === 'real' ? 'hero-real' : ''}`}>
            <div className="hero-copy">
              <div className="hero-kicker"><span>PLANBA / ON AIR</span><span className="hero-kicker-line" /><span>NO.001</span></div>
              <h1>{mode === 'dream' ? <>まだない番組、<br /><em>オンエアしよう。</em></> : <>妄想が、<br /><em>実写になった。</em></>}</h1>
              <p>{mode === 'dream' ? 'テレビもラジオもネット配信も。あなたの「見てみたい」が、番組になる。' : '誰かが本気でつくった動画と音声。企画書のその先を、ここで観よう。'}</p>
              <div className="hero-actions"><button type="button" className="button-primary hero-cta" onClick={() => mode === 'dream' ? setComposerOpen(true) : setMode('dream')}>{mode === 'dream' ? '企画書をつくる' : '妄想モードへ'} <span>✦</span></button><span className="hero-microcopy">{mode === 'dream' ? '投稿はテキストだけでもOK' : '動画＆音声プレイヤーで再生'}</span></div>
              <div className="hero-stats"><span><b>{programs.length.toLocaleString('ja-JP')}</b> 企画が放送中</span><span className="stat-divider" /><span><b>{rankings.overall.reduce((sum, row) => sum + row.program.totalVotes, 0).toLocaleString('ja-JP')}</b> 回の連打</span></div>
            </div>
            <div className="hero-visual" aria-hidden="true">
              <div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" />
              <div className="hero-sticker sticker-live"><span className="broadcast-dot" /> LIVE</div>
              <div className="hero-tv"><div className="tv-screen"><span className="tv-screen-label">NOW</span><span className="tv-screen-emoji">{mode === 'dream' ? '📺' : '🎬'}</span><span className="tv-screen-bars"><i /><i /><i /><i /><i /></span></div><span className="tv-dial" /><span className="tv-legs" /></div>
              <div className="hero-sticker sticker-rating"><span>視聴率</span><strong>{rankings.trending[0]?.recentVotes ?? 0}<small> pt</small></strong><span className="rating-arrow">↗</span></div>
              <div className="hero-star star-a">✦</div><div className="hero-star star-b">✳</div>
              <div className="hero-speech">その妄想、<br /><b>見たい！</b><span>♥</span></div>
            </div>
            <div className="hero-vertical-label">IMAGINE IT. AIR IT.</div>
          </section>

          <div className="ticker-strip"><span className="ticker-label"><i /> NOW ON AIR</span><div className="ticker-copy"><span>視聴者の連打が番組の視聴率に！</span><b>✦</b><span>妄想から実写まで、気軽に参加しよう</span><b>✦</b><span>オンエアボタンは何回でも押せます</span></div><span className="ticker-time">{clock.toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })}</span></div>

          <section className="explore-section">
            <div className="section-heading"><div><p className="eyebrow">BROWSE THE LINEUP</p><h2>{mode === 'dream' ? '今日の妄想ラインナップ' : '実写になった企画たち'} <span className="heading-spark">✦</span></h2></div><button type="button" className="text-link" onClick={() => setComposerOpen(true)}>企画を投稿する <span>↗</span></button></div>
            <SearchControls categories={categories} tags={tags} query={query} selectedCategory={categoryId} selectedTag={tag} onQuery={selectQuery} onCategory={selectCategory} onTag={selectTag} onClear={clearFilters} />
            <div className="main-layout">
              <section className="feed-area" aria-label="番組企画一覧">
                <div className="feed-heading"><div><span className="feed-live-dot" /><strong>{activeFilterLabel || (mode === 'dream' ? 'みんなの企画書' : '再生できるメディア')}</strong><span className="feed-count">{modePrograms.length}件</span></div><label className="window-picker">急上昇 <select aria-label="急上昇の集計期間" value={windowMinutes} onChange={(event) => setWindowMinutes(Number(event.target.value))}><option value={15}>15分</option><option value={60}>1時間</option><option value={360}>6時間</option></select></label></div>
                {error && <div className="notice-bar" role="status"><span>📡</span>{error}<button type="button" onClick={() => { setError(''); void loadFeed() }}>再読込</button></div>}
                {loading ? <div className="program-grid">{[0, 1, 2, 3].map((item) => <div className="program-skeleton" key={item}><div /><span /><span /></div>)}</div> : modePrograms.length ? <div className="program-grid">{modePrograms.map((program) => <ProgramCard key={program.id} program={program} mode={mode} feedback={feedbacks[program.id]?.text} onVote={onVote} onOpen={setActiveProgram} onTag={selectTag} />)}</div> : <div className="empty-state"><span>{mode === 'real' ? '🎬' : '🗂️'}</span><h3>{mode === 'real' ? '実写メディアは、これから。' : '企画が見つかりませんでした。'}</h3><p>{mode === 'real' ? '実写メディアを登録した企画がここに並びます。' : '検索方法を変えるか、最初の企画を投稿してみましょう。'}</p><button type="button" className="button-secondary" onClick={() => mode === 'real' ? setMode('dream') : clearFilters()}>{mode === 'real' ? '妄想企画を見に行く' : '絞り込みを解除'}</button></div>}
              </section>
              <RankingPanel overall={rankings.overall} trending={rankings.trending} windowMinutes={rankings.windowMinutes} onSelect={openProgramById} />
            </div>
          </section>

          <footer className="site-footer"><a className="footer-brand" href="#top">PLAN-BA<span>プランバ</span></a><p>架空の番組を、みんなで本気にする場所。</p><span>Prototype · Local SQLite</span></footer>
        </div>
      </main>
      <BottomNav mode={mode} onChange={(nextMode) => { setMode(nextMode); setError('') }} />
      {composerOpen && <ProgramComposer categories={categories} onClose={() => setComposerOpen(false)} onCreated={onCreated} />}
      {activeProgram && <ProgramDetail program={activeProgram} feedback={feedbacks[activeProgram.id]?.text} onClose={() => setActiveProgram(null)} onVote={onVote} />}
    </div>
  )
}

export default App
