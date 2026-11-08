import { createContext, useContext, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../features/auth/AuthProvider'
import { labRequest, message } from '../services/lab'

const Context = createContext<{
  codes: string[]
  add: (code: string) => void
  remove: (code: string) => void
} | null>(null)
export function ComparisonSelectionProvider({
  children,
}: {
  children: ReactNode
}) {
  const [codes, setCodes] = useState<string[]>([])
  return (
    <Context.Provider
      value={{
        codes,
        add: (code) =>
          setCodes((old) =>
            old.includes(code) || old.length >= 4 ? old : [...old, code],
          ),
        remove: (code) =>
          setCodes((old) => old.filter((item) => item !== code)),
      }}
    >
      {children}
    </Context.Provider>
  )
}
export function useComparisonSelection() {
  const value = useContext(Context)
  if (!value) throw new Error('ComparisonSelectionProvider is required')
  return value
}
export function ComparisonTray() {
  const { codes, remove } = useComparisonSelection()
  const { state } = useAuth()
  if (!codes.length) return null
  return (
    <aside className="comparison-tray" aria-label="目前比較清單">
      <strong>比較 {codes.length}／4 檔</strong>
      {codes.map((code) => (
        <button
          className="text-button"
          key={code}
          onClick={() => remove(code)}
          aria-label={`從比較移除 ${code}`}
        >
          {code} ×
        </button>
      ))}
      {codes.length >= 2 ? (
        <Link
          className="button"
          to={`/research/compare?codes=${codes.join(',')}`}
        >
          開始比較
        </Link>
      ) : (
        <span>再選一檔即可比較</span>
      )}
      <SaveComparison key={state.user?.id ?? 'visitor'} codes={codes} />
    </aside>
  )
}
function SaveComparison({ codes }: { codes: string[] }) {
  const { state, store } = useAuth()
  const location = useLocation()
  const [name, setName] = useState('')
  const [feedback, setFeedback] = useState('')
  const [busy, setBusy] = useState(false)
  if (codes.length < 2) return null
  if (state.status !== 'authenticated' || state.busy === 'logout')
    return (
      <Link
        to={
          '/login?next=' +
          encodeURIComponent(location.pathname + location.search)
        }
      >
        登入以保存比較
      </Link>
    )
  return (
    <form
      className="inline-form"
      onSubmit={async (event) => {
        event.preventDefault()
        if (busy) return
        setBusy(true)
        setFeedback('')
        try {
          await store.privateRequest((signal) =>
            labRequest('/workspace/items', signal, 'POST', {
              document: {
                kind: 'comparison',
                name,
                instruments: codes.map((code) => ({ market: 'TWSE', code })),
              },
            }),
          )
          setFeedback('比較組合已儲存至研究工作區。')
        } catch (error) {
          if (!(error instanceof DOMException && error.name === 'AbortError'))
            setFeedback(message(error))
        } finally {
          setBusy(false)
        }
      }}
    >
      <label>
        比較名稱
        <input
          value={name}
          maxLength={100}
          required
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <button className="text-button" disabled={busy || !name.trim()}>
        保存比較組合
      </button>
      <span role="status">{feedback}</span>
    </form>
  )
}
