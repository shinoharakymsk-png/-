import { useCallback, useEffect, useState } from 'react'
import { api } from './api'
import { AuthDialog } from './components/AuthDialog'
import { BottomNav } from './components/BottomNav'
import { ProgramCard } from './components/ProgramCard'
import { ProgramComposer } from './components/ProgramComposer'
import { ProgramDetail } from './components/ProgramDetail'
import { RankingPanel } from './components/RankingPanel'
import { SearchControls } from './components/SearchControls'
import type { AppMode, AuthUser, Category, Program, RankingKind, Rankings, Tag } from './types'
import './App.css'

const cheerLines = ['神回の予感！', '視聴率、急上昇！', 'その企画、好き！', '歓声が届いた！', 'いいね、もう一回！']
const emptyRankings: Rankings = { overall: [], trending: [], today: [], week: [], month: [], newest: [], windowMinutes: 60 }

function App() {
  const [mode, setMode] = useState<AppMode>('dream')
  const [programs, setPrograms] = useState<Program[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [tags, setTags] = useState<Tag[]>([])
  const [rankings, setRankings] = useState<Rankings>(emptyRankings)
  const [rankingKind, setRankingKind] = useState<RankingKind>('trending')
  const [windowMinutes, setWindowMinutes] = useState(60)
  const [query, setQuery] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [tag, setTag] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [composerOpen, setComposerOpen] = useState(false)
  const [authOpen, setAuthOpen] = useState(false)
  const [infoOpen, setInfoOpen] = useState(false)
  const [user, setUser] = useState<AuthUser | null>(null)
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
    const timer = window.setTimeout(() => {
      void Promise.all([
        api.meta().then((meta) => { setCategories(meta.categories); setTags(meta.tags) }),
        api.me().then((result) => setUser(result.user)),
      ]).catch(() => setError('APIに接続できません。pnpm devでアプリを起動してください。'))
    }, 0)
    return () => window.clearTimeout(timer)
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
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return
      setClock(new Date())
      void loadFeed(false)
      void loadRankings()
    }, 30_000)
    return () => window.clearInterval(timer)
  }, [loadFeed, loadRankings])

  const activeFilterLabel = query ? `「${query}」のキーワード検索` : categoryId ? categories.find((item) => item.id === categoryId)?.name : tag ? `${tag} のタグ` : ''

  function clearFilters() { setQuery(''); setCategoryId(''); setTag('') }
  function selectQuery(value: string) { setQuery(value); setCategoryId(''); setTag('') }
  function selectCategory(value: string) { setCategoryId(value); setQuery(''); setTag('') }
  function selectTag(value: string) { setTag(value); setQuery(''); setCategoryId('') }
  function scrollTo(id: string) { document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }
  function focusSearch() {
    scrollTo('search-area')
    window.setTimeout(() => document.getElementById('keyword-search')?.focus(), 350)
  }

  const rankingKeys: RankingKind[] = ['overall', 'trending', 'today', 'week', 'month', 'newest']
  function updateProgram(programId: string, update: (program: Program) => Program) {
    setPrograms((current) => current.map((program) => program.id === programId ? update(program) : program))
    setActiveProgram((current) => current?.id === programId ? update(current) : current)
    setRankings((current) => {
      const next = { ...current }
      for (const key of rankingKeys) next[key] = current[key].map((row) => row.program.id === programId ? { ...row, program: update(row.program), recentVotes: key === 'trending' ? row.recentVotes + 1 : row.recentVotes } : row)
      return next
    })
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
    const found = programs.find((item) => item.id === programId) ?? rankingKeys.flatMap((key) => rankings[key]).find((row) => row.program.id === programId)?.program
    if (found) setActiveProgram(found)
  }

  async function createCategory(name: string) {
    const category = await api.createCategory(name)
    setCategories((current) => [...current.filter((item) => item.id !== category.id), category].sort((a, b) => a.name.localeCompare(b.name, 'ja')))
    return category
  }

  function onCreated(program: Program) {
    setMode('dream')
    clearFilters()
    setComposerOpen(false)
    setPrograms((current) => [program, ...current.filter((item) => item.id !== program.id)])
    setActiveProgram(program)
    window.setTimeout(() => { void loadRankings() }, 300)
  }

  return (
    <div className="app-shell" id="top">
      <header className="topbar">
        <a className="brand-lockup" href="#top" aria-label="PLAN-BA ホーム"><span className="brand-mark">P<span>!</span></span><span><strong>PLAN-BA</strong><small>プランバ</small></span></a>
        <nav className="top-nav" aria-label="ヘッドメニュー">
          <button type="button" onClick={focusSearch}><span>⌕</span>検索</button>
          <button type="button" onClick={() => { clearFilters(); scrollTo('lineup') }}>すべて</button>
          <button type="button" onClick={() => scrollTo('rankings')}>🏆 ランキング</button>
          <button type="button" onClick={() => scrollTo('categories-anchor')}>カテゴリー</button>
          <details className="more-menu"><summary>その他 <span>⌄</span></summary><div className="more-menu-popover"><button type="button" onClick={() => { setInfoOpen(true); scrollTo('top') }}>使い方・投稿ガイド</button><a href="https://vercel.com/docs" target="_blank" rel="noreferrer">サイト運営について ↗</a><p>公開してよい企画・メディアを投稿してください。</p></div></details>
        </nav>
        <div className="topbar-actions">
          {user ? <button type="button" className="login-button signed-in" onClick={async () => { await api.logout(); setUser(null) }} aria-label="ログアウト"><span>👤</span><span className="login-label">{user.producerName}</span><small>ログアウト</small></button> : <button type="button" className="login-button" onClick={() => setAuthOpen(true)}>ログイン</button>}
          <button type="button" className="header-create" onClick={() => setComposerOpen(true)}>＋ <span>企画する</span></button>
        </div>
      </header>

      <main>
        <div className="page-container">
          <section className={`hero-banner ${mode === 'real' ? 'hero-real' : ''}`}>
            <div className="hero-copy">
              <div className="hero-kicker"><span>PLANBA / ON AIR</span><span className="hero-kicker-line" /><span>NO.001</span></div>
              <h1>{mode === 'dream' ? <>まだない番組、<br /><em>オンエアしよう。</em></> : <>妄想が、<br /><em>実写になった。</em></>}</h1>
              <p>{mode === 'dream' ? 'テレビもラジオもネット配信も。あなたの「見てみたい」が、番組になる。' : '誰かが本気でつくった動画と音声。企画書のその先を、ここで観よう。'}</p>
              <div className="hero-actions"><button type="button" className="button-primary hero-cta" onClick={() => mode === 'dream' ? setComposerOpen(true) : setMode('dream')}>{mode === 'dream' ? '企画書をつくる' : '妄想モードへ'} <span>✦</span></button><span className="hero-microcopy">{mode === 'dream' ? '投稿はテキストだけでもOK' : '動画・音声・画像をチェック'}</span></div>
              <div className="hero-stats"><span><b>{programs.length.toLocaleString('ja-JP')}</b> 企画を表示中</span><span className="stat-divider" /><span><b>{rankings.overall.reduce((sum, row) => sum + row.program.totalVotes, 0).toLocaleString('ja-JP')}</b> 上位企画ポイント</span></div>
            </div>
            <div className="hero-visual" aria-hidden="true"><div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" /><div className="hero-sticker sticker-live"><span className="broadcast-dot" /> LIVE</div><div className="hero-tv"><div className="tv-screen"><span className="tv-screen-label">NOW</span><span className="tv-screen-emoji">{mode === 'dream' ? '📺' : '🎬'}</span><span className="tv-screen-bars"><i /><i /><i /><i /><i /></span></div><span className="tv-dial" /><span className="tv-legs" /></div><div className="hero-sticker sticker-rating"><span>視聴率</span><strong>{rankings.trending[0]?.recentVotes ?? 0}<small> pt</small></strong><span className="rating-arrow">↗</span></div><div className="hero-star star-a">✦</div><div className="hero-star star-b">✳</div><div className="hero-speech">その妄想、<br /><b>見たい！</b><span>♥</span></div></div>
            <div className="hero-vertical-label">IMAGINE IT. AIR IT.</div>
          </section>

          <div className="ticker-strip"><span className="ticker-label"><i /> NOW ON AIR</span><div className="ticker-copy"><span>視聴者の連打が番組の視聴率に！</span><b>✦</b><span>妄想から実写まで、気軽に参加しよう</span><b>✦</b><span>オンエアボタンは何回でも押せます</span></div><span className="ticker-time">{clock.toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })}</span></div>

          <section className="explore-section" id="lineup">
            <div className="section-heading"><div><p className="eyebrow">BROWSE THE LINEUP</p><h2>{mode === 'dream' ? '今日の妄想ラインナップ' : '実写になった企画たち'} <span className="heading-spark">✦</span></h2></div><button type="button" className="text-link" onClick={() => setComposerOpen(true)}>企画を投稿する <span>↗</span></button></div>
            <SearchControls categories={categories} tags={tags} query={query} selectedCategory={categoryId} selectedTag={tag} onQuery={selectQuery} onCategory={selectCategory} onTag={selectTag} onClear={clearFilters} onCreateCategory={createCategory} />
            <div className="main-layout">
              <section className="feed-area" aria-label="番組企画一覧">
                <div className="feed-heading"><div><span className="feed-live-dot" /><strong>{activeFilterLabel || (mode === 'dream' ? 'みんなの企画書' : '再生できるメディア')}</strong><span className="feed-count">{programs.length}件</span></div><label className="window-picker">急上昇 <select aria-label="急上昇の集計期間" value={windowMinutes} onChange={(event) => setWindowMinutes(Number(event.target.value))}><option value={15}>15分</option><option value={60}>1時間</option><option value={360}>6時間</option><option value={1440}>24時間</option></select></label></div>
                {error && <div className="notice-bar" role="status"><span>📡</span>{error}<button type="button" onClick={() => { setError(''); void loadFeed() }}>再読込</button></div>}
                {loading ? <div className="program-grid">{[0, 1, 2, 3].map((item) => <div className="program-skeleton" key={item}><div /><span /><span /></div>)}</div> : programs.length ? <div className="program-grid">{programs.map((program) => <ProgramCard key={program.id} program={program} mode={mode} feedback={feedbacks[program.id]?.text} onVote={onVote} onOpen={setActiveProgram} onTag={selectTag} />)}</div> : <div className="empty-state"><span>{mode === 'real' ? '🎬' : '🗂️'}</span><h3>{mode === 'real' ? '実写メディアは、これから。' : '企画が見つかりませんでした。'}</h3><p>{mode === 'real' ? '実写メディアを登録した企画がここに並びます。' : '検索方法を変えるか、最初の企画を投稿してみましょう。'}</p><button type="button" className="button-secondary" onClick={() => mode === 'real' ? setMode('dream') : clearFilters()}>{mode === 'real' ? '妄想企画を見に行く' : '絞り込みを解除'}</button></div>}
              </section>
              <RankingPanel rankings={rankings} kind={rankingKind} windowMinutes={rankings.windowMinutes} onKind={setRankingKind} onSelect={openProgramById} />
            </div>
          </section>

          <footer className="site-footer"><a className="footer-brand" href="#top">PLAN-BA<span>プランバ</span></a><p>架空の番組を、みんなで本気にする場所。</p><span>視聴・投稿・投票は無料</span></footer>
        </div>
      </main>
      <BottomNav mode={mode} onChange={(nextMode) => { setMode(nextMode); setError(''); window.scrollTo({ top: 0, behavior: 'smooth' }) }} />
      {composerOpen && <ProgramComposer categories={categories} onClose={() => setComposerOpen(false)} onCreated={onCreated} onCreateCategory={createCategory} user={user} />}
      {authOpen && <AuthDialog onClose={() => setAuthOpen(false)} onAuthenticated={(nextUser) => { setUser(nextUser); setAuthOpen(false) }} />}
      {infoOpen && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setInfoOpen(false) }}><section className="modal-panel auth-modal info-modal" role="dialog" aria-modal="true" aria-labelledby="info-title"><div className="modal-heading"><div><p className="eyebrow">HOW TO PLAY</p><h2 id="info-title">PLAN-BAの楽しみ方</h2></div><button type="button" className="icon-button" onClick={() => setInfoOpen(false)} aria-label="閉じる">×</button></div><ol className="howto-list"><li><b>企画する</b><span>テレビ・ラジオ・ネット配信から選び、企画書を投稿。カテゴリーやタグで見つけてもらえます。</span></li><li><b>オンエアする</b><span>気になる番組のボタンを押すと視聴率ポイントが加算。回数制限はありません。</span></li><li><b>実写を楽しむ</b><span>妄想が動画・音声・画像になったら、実写モードでチェック。</span></li></ol><p className="auth-note">公開してよい企画・ファイルだけを投稿してください。アップロードは公開コンテンツになります。</p><button type="button" className="button-primary auth-submit" onClick={() => setInfoOpen(false)}>わかった！</button></section></div>}
      {activeProgram && <ProgramDetail program={activeProgram} feedback={feedbacks[activeProgram.id]?.text} onClose={() => setActiveProgram(null)} onVote={onVote} />}
    </div>
  )
}

export default App
