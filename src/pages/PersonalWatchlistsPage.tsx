import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../features/auth/AuthProvider'
import { labRequest, message } from '../services/lab'
import type { Watchlist } from '../services/companyStudy'
import { useComparisonSelection } from '../components/ComparisonSelection'

export function PersonalWatchlistsPage() {
  const { state } = useAuth()
  return <Watchlists key={state.user?.id} />
}
function Watchlists() {
  const { store } = useAuth()
  const comparison = useComparisonSelection()
  const [lists, setLists] = useState<Watchlist[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [name, setName] = useState('')
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setLists([])
    setError('')
    void store
      .privateRequest(
        (signal) => labRequest<{ data: Watchlist[] }>('/watchlists', signal),
        controller.signal,
      )
      .then((result) => setLists(result.data))
      .catch((error) => {
        if (!controller.signal.aborted && error.name !== 'AbortError')
          setError(message(error))
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [store, revision])
  async function change(
    path: string,
    method: 'POST' | 'PUT' | 'DELETE',
    body?: unknown,
  ) {
    if (busy) return false
    setBusy(true)
    setError('')
    try {
      await store.privateRequest((signal) =>
        labRequest(path, signal, method, body),
      )
      setRevision((old) => old + 1)
      return true
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError'))
        setError(message(error))
      return false
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <header className="page-heading">
        <p className="eyebrow">我的研究</p>
        <h1>個人自選股</h1>
        <p>只儲存你的清單與證券代碼。點進公司後才取得最新研究資料。</p>
        <Link to="/stocks">搜尋並研究公司 →</Link>
      </header>
      <form
        className="inline-form"
        onSubmit={async (event) => {
          event.preventDefault()
          if (await change('/watchlists', 'POST', { name })) setName('')
        }}
      >
        <label>
          新清單名稱
          <input
            required
            value={name}
            maxLength={100}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <button
          className="button"
          disabled={busy || loading || lists.length >= 10}
        >
          建立清單
        </button>
        <span className="source-note">最多 10 份清單，每份 100 檔。</span>
      </form>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <button
        className="text-button"
        disabled={busy || loading}
        onClick={() => setRevision((old) => old + 1)}
      >
        重新取得清單
      </button>
      {loading ? (
        <p role="status">正在取得本人清單…</p>
      ) : !lists.length ? (
        <p className="empty-state">
          尚無觀察清單。建立第一份清單，或從個股研究加入觀察。
        </p>
      ) : (
        lists.map((list) => (
          <List
            key={`${list.id}:${list.updated_at}`}
            list={list}
            busy={busy}
            change={change}
            comparison={comparison}
          />
        ))
      )}
    </>
  )
}
function List({
  list,
  busy,
  change,
  comparison,
}: {
  list: Watchlist
  busy: boolean
  change: (
    path: string,
    method: 'POST' | 'PUT' | 'DELETE',
    body?: unknown,
  ) => Promise<boolean>
  comparison: ReturnType<typeof useComparisonSelection>
}) {
  const [name, setName] = useState(list.name)
  const [code, setCode] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const base = `/watchlists/${list.id}`
  return (
    <section className="section" aria-label={list.name}>
      <h2>{list.name}</h2>
      <form
        className="inline-form"
        onSubmit={(event) => {
          event.preventDefault()
          void change(base, 'PUT', { name })
        }}
      >
        <label>
          清單名稱
          <input
            required
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <button className="text-button" disabled={busy}>
          重新命名
        </button>
      </form>
      <form
        className="inline-form"
        onSubmit={async (event) => {
          event.preventDefault()
          if (await change(base + '/items', 'POST', { code })) setCode('')
        }}
      >
        <label>
          加入上市代碼
          <input
            required
            pattern="[0-9A-Z]{4,6}"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
          />
        </label>
        <button className="button" disabled={busy || list.items.length >= 100}>
          加入清單
        </button>
      </form>
      {!list.items.length ? (
        <p>清單目前沒有股票。</p>
      ) : (
        <ol className="watchlist-items">
          {list.items.map((item, index) => (
            <li key={item.stock_code}>
              <Link to={`/stocks/${item.stock_code}`}>
                {item.market}:{item.stock_code} · 開啟研究
              </Link>
              <button
                className="text-button"
                disabled={
                  comparison.codes.includes(item.stock_code) ||
                  comparison.codes.length >= 4
                }
                onClick={() => comparison.add(item.stock_code)}
              >
                比較 {item.stock_code}
              </button>
              {[-1, 1].map((delta) => (
                <button
                  key={delta}
                  className="text-button"
                  disabled={
                    busy ||
                    index + delta < 0 ||
                    index + delta >= list.items.length
                  }
                  aria-label={`${item.stock_code} ${delta === -1 ? '上移' : '下移'}`}
                  onClick={() => {
                    const codes = list.items.map((row) => row.stock_code)
                    ;[codes[index], codes[index + delta]] = [
                      codes[index + delta],
                      codes[index],
                    ]
                    void change(base + '/order', 'PUT', { codes })
                  }}
                >
                  {delta === -1 ? '↑' : '↓'}
                </button>
              ))}
              <button
                className="text-button"
                disabled={busy}
                onClick={() =>
                  void change(base + '/items/' + item.stock_code, 'DELETE')
                }
              >
                移除 {item.stock_code}
              </button>
            </li>
          ))}
        </ol>
      )}
      {confirmDelete ? (
        <div>
          <p>確定刪除「{list.name}」與其中的觀察代碼？</p>
          <button
            className="text-button"
            disabled={busy}
            onClick={() => void change(base, 'DELETE')}
          >
            確定刪除清單
          </button>
          <button
            className="text-button"
            onClick={() => setConfirmDelete(false)}
          >
            取消
          </button>
        </div>
      ) : (
        <button
          className="text-button"
          disabled={busy}
          onClick={() => setConfirmDelete(true)}
        >
          刪除清單
        </button>
      )}
    </section>
  )
}
