import { useEffect, useId, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../features/auth/AuthProvider'
import { AuthError } from '../services/auth'
import { labRequest, message, type WorkspaceItem } from '../services/lab'
import type { Watchlist } from '../services/companyStudy'

export interface WatchStatus {
  code: string
  userId: string | undefined
  ready: boolean
  busy: boolean
  watched: boolean
}
interface PrivateProps {
  code: string
  name: string
  period: string
  editor: boolean
  onWatchState?: (status: WatchStatus) => void
}

export function CompanyPrivateResearch({
  code,
  name,
  period,
  editor,
  onWatchState,
}: PrivateProps) {
  const { state } = useAuth()
  const location = useLocation()
  if (state.status !== 'authenticated' || state.busy === 'logout')
    return (
      <section className="section">
        <h2>我的研究</h2>
        <p>登入後可儲存個人觀察與私人研究筆記。</p>
        <Link
          className="button"
          to={
            '/login?next=' +
            encodeURIComponent(location.pathname + location.search)
          }
        >
          登入後繼續
        </Link>
      </section>
    )
  return (
    <PrivateResearch
      key={`${state.user?.id}:${code}`}
      code={code}
      name={name}
      period={period}
      editor={editor}
      onWatchState={onWatchState}
    />
  )
}
function PrivateResearch({
  code,
  name,
  period,
  editor,
  onWatchState,
}: PrivateProps) {
  const { store, state } = useAuth()
  const bodyId = useId()
  const [lists, setLists] = useState<Watchlist[]>([])
  const [selected, setSelected] = useState('')
  const [notes, setNotes] = useState<WorkspaceItem[]>([])
  const [noteId, setNoteId] = useState('')
  const [body, setBody] = useState('')
  const [title, setTitle] = useState(
    `${code} ${name} · ${period}`.slice(0, 100),
  )
  const [loading, setLoading] = useState(true)
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [conflict, setConflict] = useState(false)
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setLists([])
    setNotes([])
    setNoteId('')
    setBody('')
    setReady(false)
    setFeedback('')
    void store
      .privateRequest(async (signal) => {
        const result = await labRequest<{ data: Watchlist[] }>(
          '/watchlists',
          signal,
        )
        const saved = await labRequest<WorkspaceItem[]>(
          '/workspace/items?kind=note',
          signal,
        )
        return {
          lists: result.data,
          notes: saved.filter(
            (item) =>
              item.document.kind === 'note' &&
              item.document.instrument.market === 'TWSE' &&
              item.document.instrument.code === code,
          ),
        }
      }, controller.signal)
      .then((result) => {
        setLists(result.lists)
        setSelected(result.lists[0]?.id ?? '')
        setNotes(result.notes)
        const first = result.notes[0]
        setNoteId(first?.id ?? '')
        setTitle(first?.name ?? `${code} ${name} · ${period}`.slice(0, 100))
        setBody(first?.document.kind === 'note' ? first.document.body : '')
        setConflict(false)
        setReady(true)
      })
      .catch((error) => {
        if (!controller.signal.aborted && error.name !== 'AbortError')
          setFeedback(message(error))
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
    // Period is context for a new note, not a trigger that discards an existing draft.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, name, store, revision])
  const list = lists.find((item) => item.id === selected)
  const watched = list?.items.some((item) => item.stock_code === code)
  useEffect(() => {
    onWatchState?.({
      code,
      userId: state.user?.id,
      ready: ready && !loading,
      busy,
      watched: !!watched,
    })
  }, [onWatchState, code, state.user?.id, ready, loading, busy, watched])
  const note = notes.find((item) => item.id === noteId)
  async function observe() {
    if (busy || loading || !ready) return
    setBusy(true)
    setFeedback('')
    try {
      const result = await store.privateRequest(async (signal) => {
        const target =
          list ??
          (await labRequest<Watchlist>('/watchlists', signal, 'POST', {
            name: '我的觀察',
          }))
        return labRequest<Watchlist>(
          `/watchlists/${target.id}/items${watched ? '/' + code : ''}`,
          signal,
          watched ? 'DELETE' : 'POST',
          watched ? undefined : { code },
        )
      })
      setLists((old) =>
        old.some((item) => item.id === result.id)
          ? old.map((item) => (item.id === result.id ? result : item))
          : [...old, result],
      )
      setSelected(result.id)
      setFeedback(watched ? '已移出觀察。' : '已加入觀察。')
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError'))
        setFeedback(message(error))
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="section private-research" aria-label="我的研究">
      <h2>我的研究</h2>
      {loading ? (
        <p role="status">正在取得本人觀察與筆記…</p>
      ) : (
        <>
          <form
            id={`company-observe-${code}`}
            className="source-toolbar"
            onSubmit={(event) => {
              event.preventDefault()
              void observe()
            }}
          >
            {lists.length > 0 && (
              <label>
                觀察清單
                <select
                  value={selected}
                  onChange={(e) => setSelected(e.target.value)}
                >
                  {lists.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <button className="button" disabled={busy || !ready}>
              {watched ? '已加入觀察 · 移除' : '加入觀察'}
            </button>
            <Link to="/watchlists">管理自選股</Link>
          </form>
          {!editor ? (
            <>
              <p>
                {note
                  ? `最近儲存：${note.name} · ${new Date(note.updated_at).toLocaleString('zh-TW', { timeZone: 'Asia/Taipei' })}`
                  : '尚未儲存這家公司的研究筆記。'}
              </p>
              {note?.document.kind === 'note' && (
                <p className="note-preview">
                  {note.document.body.slice(0, 300)}
                </p>
              )}
            </>
          ) : (
            <form
              onSubmit={async (event) => {
                event.preventDefault()
                if (busy || conflict) return
                setBusy(true)
                setFeedback('')
                try {
                  const result = await store.privateRequest((signal) =>
                    labRequest<WorkspaceItem>(
                      '/workspace/items' + (note ? '/' + note.id : ''),
                      signal,
                      note ? 'PUT' : 'POST',
                      {
                        document: {
                          kind: 'note',
                          name: title,
                          instrument: { market: 'TWSE', code },
                          body,
                        },
                        ...(note ? { version: note.version } : {}),
                      },
                    ),
                  )
                  setNotes((old) => [
                    result,
                    ...old.filter((item) => item.id !== result.id),
                  ])
                  setNoteId(result.id)
                  setFeedback('研究筆記已儲存。')
                } catch (error) {
                  if (error instanceof AuthError && error.status === 409) {
                    setConflict(true)
                    setFeedback(
                      '其他頁面已修改這份筆記。此處文字仍保留，請先複製編輯內容，再重新載入後合併。',
                    )
                  } else if (
                    !(
                      error instanceof DOMException &&
                      error.name === 'AbortError'
                    )
                  )
                    setFeedback(message(error))
                } finally {
                  setBusy(false)
                }
              }}
            >
              <label>
                選擇筆記
                <select
                  value={noteId}
                  disabled={busy}
                  onChange={(e) => {
                    const item = notes.find((n) => n.id === e.target.value)
                    setNoteId(e.target.value)
                    setTitle(
                      item?.name ?? `${code} ${name} · ${period}`.slice(0, 100),
                    )
                    setBody(
                      item?.document.kind === 'note' ? item.document.body : '',
                    )
                    setConflict(false)
                    setFeedback('')
                  }}
                >
                  <option value="">新增筆記</option>
                  {notes.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                筆記標題
                <input
                  required
                  maxLength={100}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </label>
              <label htmlFor={bodyId}>研究內容</label>
              <textarea
                id={bodyId}
                required
                rows={10}
                maxLength={20000}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="研究理由、接下來觀察什麼、什麼情況會改變想法？"
              />
              <p className="source-note">
                研究背景：TWSE:{code}，截止 {period}。只儲存你輸入的筆記。
              </p>
              <button className="button" disabled={busy || conflict || !ready}>
                儲存研究筆記
              </button>
            </form>
          )}
        </>
      )}
      {feedback && <p role="status">{feedback}</p>}
      <button
        className="text-button"
        disabled={busy || loading}
        onClick={() => setRevision((old) => old + 1)}
      >
        重新載入私人資料（捨棄未儲存編輯）
      </button>
    </section>
  )
}
