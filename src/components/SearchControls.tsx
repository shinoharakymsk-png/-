import type { Category, Tag } from '../types'

interface Props {
  categories: Category[]
  tags: Tag[]
  query: string
  selectedCategory: string
  selectedTag: string
  onQuery: (value: string) => void
  onCategory: (id: string) => void
  onTag: (tag: string) => void
  onClear: () => void
}

export function SearchControls({ categories, tags, query, selectedCategory, selectedTag, onQuery, onCategory, onTag, onClear }: Props) {
  const hasFilter = Boolean(query || selectedCategory || selectedTag)
  return (
    <section className="search-controls" aria-label="企画の探索">
      <label className="search-box">
        <span aria-hidden="true">⌕</span>
        <input type="search" value={query} onChange={(event) => onQuery(event.target.value)} placeholder="企画名・気になるワードで検索" aria-label="キーワード検索" />
        {query && <button type="button" onClick={onClear} aria-label="検索をクリア">×</button>}
      </label>
      <div className="filter-section">
        <div className="filter-title"><strong>カテゴリーで探す</strong><small>ひとつ選択</small></div>
        <div className="chip-scroller">
          <button type="button" className={!selectedCategory && !selectedTag && !query ? 'filter-chip active' : 'filter-chip'} onClick={onClear}>すべて</button>
          {categories.map((category) => <button type="button" key={category.id} className={selectedCategory === category.id ? 'filter-chip active' : 'filter-chip'} onClick={() => onCategory(category.id)}>{category.name}</button>)}
        </div>
      </div>
      <div className="filter-section filter-tags">
        <div className="filter-title"><strong>タグで探す</strong><small>キーワード・カテゴリーと独立</small></div>
        <div className="chip-scroller">
          {tags.map((tag) => <button type="button" key={tag.id} className={selectedTag === tag.name ? 'filter-chip tag-filter active' : 'filter-chip tag-filter'} onClick={() => onTag(tag.name)}>{tag.name}</button>)}
        </div>
      </div>
      {hasFilter && <div className="active-filter-row"><span>検索方法は一度にひとつ</span><button type="button" onClick={onClear}>絞り込みを解除 ×</button></div>}
    </section>
  )
}
