import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../features/auth/AuthProvider'
import { labRequest, message } from '../services/lab'
import { taipeiDate } from '../services/analysis'
import {
  emotions,
  type PracticeAccount,
  type PracticeOrder,
  type PracticeValuation,
  type PriceReference,
} from '../services/practice'
import { FactorResults } from './WorkspaceResults'
import { ResearchSources } from '../components/ResearchSources'

export function PracticePage() {
  const { state } = useAuth()
  return <Practice key={state.user?.id} />
}
function Practice() {
  const { store } = useAuth()
  const [accounts, setAccounts] = useState<PracticeAccount[]>([])
  const [selected, setSelected] = useState('')
  const [name, setName] = useState('我的第一個模擬帳戶')
  const [capital, setCapital] = useState('1000000')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [error, setError] = useState('')
  const [valuation, setValuation] = useState<PracticeValuation | null>(null)
  const [deleteConfirm, setDeleteConfirm] = useState(false)
  const pending = useRef(false)
  const lifecycle = useRef<AbortController | null>(null)
  useEffect(() => {
    const controller = new AbortController()
    lifecycle.current = controller
    void store
      .privateRequest(
        (signal) => labRequest<PracticeAccount[]>('/practice/accounts', signal),
        controller.signal,
      )
      .then((items) => {
        setAccounts(items)
        setSelected(items[0]?.id ?? '')
      })
      .catch((error) => {
        if (!controller.signal.aborted && error.name !== 'AbortError')
          setError(message(error))
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [store])
  async function run<T>(
    work: (signal: AbortSignal) => Promise<T>,
    apply: (value: T) => void,
  ): Promise<boolean> {
    if (pending.current || loading) return false
    pending.current = true
    setBusy(true)
    setError('')
    setFeedback('')
    setValuation(null)
    try {
      const result = await store.privateRequest(work, lifecycle.current?.signal)
      apply(result)
      return true
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError'))
        setError(message(error))
      return false
    } finally {
      pending.current = false
      setBusy(false)
    }
  }
  function update(item: PracticeAccount) {
    setAccounts((old) =>
      old.some((a) => a.id === item.id)
        ? old.map((a) => (a.id === item.id ? item : a))
        : [...old, item],
    )
    setSelected(item.id)
  }
  const account = accounts.find((a) => a.id === selected)
  return (
    <>
      <header className="page-heading">
        <p className="eyebrow">虛擬資金 · 個人練習</p>
        <h1>模擬投資與交易日誌</h1>
        <p className="intro">
          先研究、寫下理由，再指定練習價格。這是私人學習帳戶，和真實投資帳本分開。
        </p>
        <div className="actions">
          <Link to="/learn">新手村任務</Link>
          <Link to="/research">研究首頁</Link>
          <Link to="/portfolio">真實投資帳本</Link>
        </div>
      </header>
      <details className="source-records">
        <summary>模擬規則與限制</summary>
        <p>
          只支援以股為單位的 TWSE
          練習，不提供真實委託或撮合。價格、股數、費稅、理由與心情由你指定；歷史收盤只作參考，沒有自動填單或即時盯盤。
        </p>
        <p>
          不能透支或放空；依輸入順序記帳，同一天可多筆，日期不可早於前一筆。手續費與稅預設
          0
          只是練習假設，並非實際券商費率。未處理交割延遲、股利入帳、除權息或分割調整，跨公司事件需另開練習帳戶或自行評估可比性。
        </p>
        <p>
          每人最多 5 個帳戶，每戶最多 500 筆與 10
          檔。交易一經記錄不可改動成交內容，可補上覆盤；有需要可建立新情境或明確刪除整個模擬帳戶。
        </p>
      </details>
      <section className="section">
        <h2>建立模擬帳戶</h2>
        <form
          className="inline-form"
          onSubmit={(event) => {
            event.preventDefault()
            void run(
              (signal) =>
                labRequest<PracticeAccount>(
                  '/practice/accounts',
                  signal,
                  'POST',
                  { name, initial_cash: capital },
                ),
              (item) => {
                update(item)
                setFeedback('已建立獨立的虛擬資金帳戶。')
              },
            )
          }}
        >
          <label>
            帳戶名稱
            <input
              required
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label>
            起始虛擬資金（元）
            <input
              required
              type="number"
              min="0.01"
              max="1000000000"
              step="0.01"
              value={capital}
              onChange={(e) => setCapital(e.target.value)}
            />
          </label>
          <button
            className="button"
            disabled={busy || loading || accounts.length >= 5}
          >
            建立模擬帳戶
          </button>
        </form>
      </section>
      {error && (
        <p className="form-error" role="alert">
          {error} 輸入仍保留；版本衝突時先重新載入帳戶再檢查。
        </p>
      )}
      {feedback && <p role="status">{feedback}</p>}
      {loading ? (
        <p role="status">正在取得本人模擬帳戶…</p>
      ) : (
        <>
          <div className="source-toolbar">
            <label>
              使用帳戶
              <select
                aria-label="使用帳戶"
                disabled={busy}
                value={selected}
                onChange={(e) => {
                  setSelected(e.target.value)
                  setValuation(null)
                  setDeleteConfirm(false)
                  setError('')
                  setFeedback('')
                }}
              >
                <option value="">選擇帳戶</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </label>
            <button
              className="text-button"
              disabled={busy}
              onClick={() =>
                void run(
                  (signal) =>
                    labRequest<PracticeAccount[]>('/practice/accounts', signal),
                  (items) => {
                    setAccounts(items)
                    if (!items.some((a) => a.id === selected))
                      setSelected(items[0]?.id ?? '')
                    setFeedback('帳戶已重新載入；請確認版本與交易後再提交。')
                  },
                )
              }
            >
              重新載入帳戶
            </button>
          </div>
          {account ? (
            <>
              <section className="section" aria-label="虛擬帳戶摘要">
                <h2>{account.name}</h2>
                <p className="source-note">
                  帳戶版本 {account.version} · 本頁金額皆為虛擬練習記錄。
                </p>
                <dl className="summary-grid">
                  {[
                    ['起始資金', account.initial_cash],
                    ['可用虛擬現金', account.cash],
                    ['已實現損益', account.realized],
                    ['累計費稅', account.fees_and_taxes],
                  ].map(([label, value]) => (
                    <div className="summary-card" key={label}>
                      <dt>{label}（元）</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
              </section>
              <TradeForm
                key={account.id}
                account={account}
                busy={busy}
                run={run}
                update={(item) => {
                  update(item)
                  setFeedback('已記錄模擬交易，可在下方日誌補上覆盤。')
                }}
              />
              <section className="section">
                <h2>檢視目前持股</h2>
                <p className="source-note">
                  本輪不自動入帳股利或調整分割，跨公司事件時不可把顯示損益當作完整績效。
                </p>
                <p>
                  只在按下按鈕後依序取得來源價格。沒有報價時保留缺值；最新來源快照不能當作歷史時點的已知資訊。
                </p>
                <button
                  className="button"
                  disabled={busy}
                  onClick={() =>
                    void run(
                      (signal) =>
                        labRequest<PracticeValuation>(
                          `/practice/accounts/${account.id}/valuation`,
                          signal,
                        ),
                      setValuation,
                    )
                  }
                >
                  手動取得模擬持股估值
                </button>
                <div
                  className="table-scroll"
                  tabIndex={0}
                  role="region"
                  aria-label="模擬帳本持股"
                >
                  <table className="source-table">
                    <thead>
                      <tr>
                        <th>證券</th>
                        <th>持有股數</th>
                        <th>剩餘成本（元）</th>
                      </tr>
                    </thead>
                    <tbody>
                      {account.positions.map((position) => (
                        <tr key={position.code}>
                          <th>
                            <Link to={`/stocks/${position.code}`}>
                              TWSE:{position.code}
                            </Link>
                          </th>
                          <td>{position.quantity}</td>
                          <td>{position.cost}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {valuation && (
                  <>
                    <p>
                      含虛擬現金的估計總資產：
                      {valuation.equity ?? '部分行情缺漏，無法計算'}{' '}
                      元。配置圖只計算持股。
                    </p>
                    <FactorResults
                      valuation={valuation}
                      factors={null}
                      comparison={null}
                    />
                  </>
                )}
              </section>
              <Journal
                account={account}
                busy={busy}
                run={run}
                update={update}
              />
              <section className="section">
                {deleteConfirm ? (
                  <>
                    <p>確定永久刪除此模擬帳戶及所有練習日誌？</p>
                    <button
                      className="text-button"
                      disabled={busy}
                      onClick={() =>
                        void run(
                          (signal) =>
                            labRequest(
                              `/practice/accounts/${account.id}?version=${account.version}`,
                              signal,
                              'DELETE',
                            ),
                          () => {
                            setAccounts((old) =>
                              old.filter((a) => a.id !== account.id),
                            )
                            setSelected('')
                            setDeleteConfirm(false)
                            setFeedback('模擬帳戶已刪除。')
                          },
                        )
                      }
                    >
                      確定刪除模擬帳戶
                    </button>
                    <button
                      className="text-button"
                      onClick={() => setDeleteConfirm(false)}
                    >
                      取消
                    </button>
                  </>
                ) : (
                  <button
                    className="text-button"
                    disabled={busy}
                    onClick={() => setDeleteConfirm(true)}
                  >
                    刪除這個模擬帳戶
                  </button>
                )}
              </section>
            </>
          ) : (
            <p className="empty-state">
              先建立或選擇模擬帳戶，再用虛擬資金練習。
            </p>
          )}
        </>
      )}
    </>
  )
}
type Run = <T>(
  work: (signal: AbortSignal) => Promise<T>,
  apply: (value: T) => void,
) => Promise<boolean>
function TradeForm({
  account,
  busy,
  run,
  update,
}: {
  account: PracticeAccount
  busy: boolean
  run: Run
  update: (item: PracticeAccount) => void
}) {
  const [search] = useSearchParams()
  const [draft, setDraft] = useState(() => ({
    id: crypto.randomUUID(),
    side: 'buy' as 'buy' | 'sell',
    code: /^[0-9A-Z]{4,6}$/.test(search.get('code') ?? '')
      ? search.get('code')!
      : '2330',
    date: taipeiDate(),
    quantity: '1',
    price: '',
    fees: '0',
    taxes: '0',
    reason: '',
    emotion: 'uncertain' as keyof typeof emotions,
  }))
  const [reference, setReference] = useState<PriceReference | null>(null)
  function change(value: Partial<typeof draft>) {
    setDraft((old) => ({ ...old, ...value, id: crypto.randomUUID() }))
  }
  return (
    <section className="section">
      <h2>下一筆模擬買賣</h2>
      <p>
        先查看公司研究與歷史收盤，再確認你指定的練習價。不是券商委託，也不會自動用來源報價成交。
      </p>
      <form
        className="lab-form"
        aria-label="模擬買賣"
        onSubmit={async (event) => {
          event.preventDefault()
          const order = {
            ...draft,
            market: 'TWSE',
            quantity: Number(draft.quantity),
          }
          if (
            await run(
              (signal) =>
                labRequest<PracticeAccount>(
                  `/practice/accounts/${account.id}/orders`,
                  signal,
                  'POST',
                  { version: account.version, order },
                ),
              update,
            )
          ) {
            change({ reason: '' })
            setReference(null)
          }
        }}
      >
        <fieldset disabled={busy}>
          <div className="lab-grid">
            <label>
              買賣方向
              <select
                aria-label="買賣方向"
                value={draft.side}
                onChange={(e) =>
                  change({ side: e.target.value as 'buy' | 'sell' })
                }
              >
                <option value="buy">買進</option>
                <option value="sell">賣出</option>
              </select>
            </label>
            <label>
              上市代碼
              <input
                required
                pattern="[0-9A-Z]{4,6}"
                maxLength={6}
                value={draft.code}
                onChange={(e) => {
                  change({ code: e.target.value.toUpperCase(), price: '' })
                  setReference(null)
                }}
              />
            </label>
            <label>
              練習日期
              <input
                type="date"
                required
                min={account.orders.at(-1)?.date ?? '1994-10-01'}
                max={taipeiDate()}
                value={draft.date}
                onChange={(e) => {
                  change({ date: e.target.value, price: '' })
                  setReference(null)
                }}
              />
            </label>
          </div>
          <div className="actions">
            <Link to={`/stocks/${draft.code}`}>先研究這家公司 →</Link>
            <button
              type="button"
              className="text-button"
              disabled={!/^[0-9A-Z]{4,6}$/.test(draft.code) || !draft.date}
              onClick={() => {
                setReference(null)
                change({ price: '' })
                void run(
                  (signal) =>
                    labRequest<PriceReference>(
                      `/practice/reference?code=${draft.code}&day=${draft.date}`,
                      signal,
                    ),
                  (result) => {
                    setReference(result)
                    change({ price: result.close })
                  },
                )
              }}
            >
              取得該日收盤參考
            </button>
          </div>
          {reference && (
            <div>
              <p>
                {reference.name} · {reference.date} 原始收盤 {reference.close}{' '}
                元。{reference.note}
              </p>
              <ResearchSources sources={[reference.meta]} />
            </div>
          )}
          <div className="lab-grid">
            <label>
              股數（不是張數）
              <input
                required
                type="number"
                min="1"
                max="1000000000"
                step="1"
                value={draft.quantity}
                onChange={(e) => change({ quantity: e.target.value })}
              />
            </label>
            <label>
              你指定的練習價（元）
              <input
                required
                type="number"
                min="0.00000001"
                max="1000000000"
                step="any"
                value={draft.price}
                onChange={(e) => change({ price: e.target.value })}
              />
            </label>
            <label>
              手續費（元）
              <input
                required
                type="number"
                min="0"
                step="any"
                value={draft.fees}
                onChange={(e) => change({ fees: e.target.value })}
              />
            </label>
            <label>
              交易稅（元）
              <input
                required
                type="number"
                min="0"
                step="any"
                value={draft.taxes}
                onChange={(e) => change({ taxes: e.target.value })}
              />
            </label>
          </div>
          <p className="source-note">
            費稅 0
            為練習假設，請自行調整。現金不足或超賣會被拒絕；指定價格並不保證實際可成交。
          </p>
          <label htmlFor="practice-reason">這次買賣的理由與觀察條件</label>
          <textarea
            id="practice-reason"
            rows={4}
            required
            maxLength={2000}
            value={draft.reason}
            onChange={(e) => change({ reason: e.target.value })}
          />
          <label>
            當時心情
            <select
              aria-label="當時心情"
              value={draft.emotion}
              onChange={(e) =>
                change({ emotion: e.target.value as keyof typeof emotions })
              }
            >
              {Object.entries(emotions).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <button className="button">
            確認記錄模擬{draft.side === 'buy' ? '買進' : '賣出'}
          </button>
        </fieldset>
      </form>
    </section>
  )
}
function Journal({
  account,
  busy,
  run,
  update,
}: {
  account: PracticeAccount
  busy: boolean
  run: Run
  update: (item: PracticeAccount) => void
}) {
  const [page, setPage] = useState(0)
  const ordered = [...account.orders].reverse()
  const lastPage = Math.max(0, Math.ceil(ordered.length / 20) - 1)
  const current = Math.min(page, lastPage)
  return (
    <section className="section">
      <h2>交易理由、心情與覆盤</h2>
      {!ordered.length ? (
        <p>完成第一筆模擬交易後，這裡會保留當時的理由與心情。</p>
      ) : (
        <>
          {ordered.slice(current * 20, current * 20 + 20).map((order) => (
            <JournalEntry
              key={order.id}
              order={order}
              account={account}
              busy={busy}
              run={run}
              update={update}
            />
          ))}
          <nav className="pagination" aria-label="交易日誌分頁">
            <button
              className="text-button"
              disabled={current === 0}
              onClick={() => setPage(current - 1)}
            >
              上一頁
            </button>
            <span>
              第 {current + 1}／{lastPage + 1} 頁
            </span>
            <button
              className="text-button"
              disabled={current === lastPage}
              onClick={() => setPage(current + 1)}
            >
              下一頁
            </button>
          </nav>
        </>
      )}
    </section>
  )
}
function JournalEntry({
  order,
  account,
  busy,
  run,
  update,
}: {
  order: PracticeOrder
  account: PracticeAccount
  busy: boolean
  run: Run
  update: (item: PracticeAccount) => void
}) {
  const [reflection, setReflection] = useState(order.reflection)
  const id = `reflection-${order.id}`
  return (
    <article className="summary-card practice-journal">
      <h3>
        {order.date} · {order.code} ·{' '}
        {order.side === 'buy' ? '模擬買進' : '模擬賣出'} {order.quantity} 股
      </h3>
      <p>
        指定練習價 {order.price} 元 · 手續費 {order.fees} 元 · 稅 {order.taxes}{' '}
        元
      </p>
      <p>當時心情：{emotions[order.emotion]}</p>
      <p className="note-preview">當時理由：{order.reason}</p>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          void run(
            (signal) =>
              labRequest<PracticeAccount>(
                `/practice/accounts/${account.id}/orders/${order.id}/reflection`,
                signal,
                'PUT',
                { version: account.version, reflection },
              ),
            update,
          )
        }}
      >
        <label htmlFor={id}>
          事後覆盤 · {order.date} {order.code}
        </label>
        <textarea
          id={id}
          rows={3}
          maxLength={2000}
          value={reflection}
          onChange={(e) => setReflection(e.target.value)}
          placeholder="原本的假設有改變嗎？下一次會如何調整？"
        />
        {reflection !== order.reflection && (
          <details className="source-records">
            <summary>比較目前已儲存的覆盤</summary>
            <p className="note-preview">
              {order.reflection || '尚無已儲存的覆盤。'}
            </p>
            <button
              type="button"
              className="text-button"
              disabled={busy}
              onClick={() => setReflection(order.reflection)}
            >
              載入已儲存覆盤（捨棄此處編輯）
            </button>
          </details>
        )}
        <button className="text-button" disabled={busy}>
          儲存這筆覆盤
        </button>
      </form>
    </article>
  )
}
