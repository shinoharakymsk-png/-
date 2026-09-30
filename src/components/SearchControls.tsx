import { useState, type FormEvent } from 'react'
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
  onCreateCategory: (name: string) => Promise<Category>
}

export function SearchControls({ categories, tags, query, selectedCategory, selectedTag, onQuery, onCategory, onTag, onClear, onCreateCategory }: Props) {
  const [addingCategory, setAddingCategory] = useState(false)
  const [newCategory, setNewCategory] = useState('')
  const [categoryError, setCategoryError] = useState('')
  const [savingCategory, setSavingCategory] = useState(false)
  const hasFilter = Boolean(query || selectedCategory || selectedTag)

  async function createCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = newCategory.trim()
    if (!name) return
    setSavingCategory(true)
    setCategoryError('')
    try {
      const category = await onCreateCategory(name)
      setNewCategory('')
      setAddingCategory(false)
      onCategory(category.id)
    } catch (error) {
      setCategoryError(error instanceof Error ? error.message : 'カテゴリーを追加できませんでした。')
    } finally {
      setSavingCategory(false)
    }
  }

  return (
    <section className="search-controls" id="search-area" aria-label="企画の探索">
      <label className="search-box" id="keyword-search-box">
        <span aria-hidden="true">⌕</span>
        <input id="keyword-search" type="search" value={query} onChange={(event) => onQuery(event.target.value)} placeholder="企画名・気になるワードで検索" aria-label="キーワード検索" />
        {query && <button type="button" onClick={onClear} aria-label="検索をクリア">×</button>}
      </label>
      <div className="filter-section" id="categories-anchor">
        <div className="filter-title"><strong>カテゴリーで探す</strong><small>ひとつ選択</small><button type="button" className="category-add-link" onClick={() => { setAddingCategory((open) => !open); setCategoryError('') }}>{addingCategory ? '閉じる' : '＋ カテゴリー追加'}</button></div>
        {addingCategory && <form className="category-inline-form" onSubmit={createCategory}><input autoFocus maxLength={32} value={newCategory} onChange={(event) => setNewCategory(event.target.value)} placeholder="新しいカテゴリー名" aria-label="新しいカテゴリー名" /><button type="submit" disabled={savingCategory || !newCategory.trim()}>{savingCategory ? '保存中…' : '追加'}</button>{categoryError && <p role="alert">{categoryError}</p>}</form>}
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
