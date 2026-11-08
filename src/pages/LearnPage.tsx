import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../features/auth/AuthProvider'
import { labRequest, message } from '../services/lab'
const missions = [
  [
    'observe',
    '建立第一份觀察',
    '從研究頁將一家公司加入個人清單，開始記錄自己關注什麼。',
    '/stocks',
    '搜尋公司',
  ],
  [
    'note',
    '寫下研究理由',
    '用自己的話寫下研究理由、待確認的事，以及改變想法的條件。',
    '/workspace',
    '開啟研究筆記',
  ],
  [
    'paper_buy',
    '完成第一筆模擬買進',
    '先查歷史收盤參考，再指定練習價與股數，確認虛擬現金是否足夠。',
    '/practice',
    '前往模擬投資',
  ],
  [
    'reflection',
    '完成一次事後覆盤',
    '回看當時理由與心情，寫下這次練習學到什麼，不只看盈虧。',
    '/practice',
    '回顧交易日誌',
  ],
] as const
const glossary = [
  ['股與張', '台股一般 1 張是 1,000 股；零股可按股練習。這裡輸入的是股數。'],
  [
    'K 線',
    '一根日 K 表示當日開、高、低、收；成交量反映成交股數。歷史圖形不保證未來走勢。',
  ],
  [
    '本益比',
    '價格相對盈餘的倍數。盈餘不是正數時不適合一般解讀，不等於越低越便宜。',
  ],
  ['殖利率', '依來源股利口徑相對價格的比例。過去配息不保證未來收益。'],
  ['EPS', '每股盈餘，需先確認期間與股數基準。不同來源或季度不能任意加總。'],
  [
    '毛利率與營業利益率',
    '分別觀察營收扣除成本後、以及營運費用後的獲利比例；金融業等不一定適用。',
  ],
  [
    '除息與填息',
    '除息會影響參考價；填息觀察是否回到除息前價位，並不保證多久能回補。',
  ],
  ['法說會', '公司向投資人說明營運與展望的活動。展望不是已實現的營收或獲利。'],
  [
    '已實現與未實現',
    '賣出部分的損益叫已實現；尚未賣出、以來源價格估算的損益叫未實現。費稅也會影響結果。',
  ],
  [
    '集中風險',
    '持股都集中在同家公司或產業，可能一起受相同事件影響。分散本身仍不保證獲利。',
  ],
]
export function LearnPage() {
  const { state } = useAuth()
  return (
    <>
      <header className="page-heading">
        <p className="eyebrow">新手村</p>
        <h1>從理解到練習，一次完成一件事</h1>
        <p className="intro">
          公開閱讀名詞與任務，登入後查看本人完成狀態。完成任務代表做過這些動作，不代表已具備投資能力。
        </p>
        <Link to="/research">← 返回研究首頁</Link>
      </header>
      <LearningProgress key={state.user?.id ?? 'visitor'} />
      <section className="section">
        <h2>白話名詞小抄</h2>
        <div className="health-grid">
          {glossary.map(([title, body]) => (
            <details className="summary-card" key={title}>
              <summary>{title}</summary>
              <p>{body}</p>
            </details>
          ))}
        </div>
      </section>
      <section className="section">
        <h2>練習前先知道</h2>
        <p>
          模擬帳戶沒有真實金錢與券商委託。指定價格的練習不會重現排隊成交、滑價、漲跌停或實際費率；原始歷史價未還原，跨除權息、分割等事件需另外理解。
        </p>
        <Link className="button" to="/practice">
          用虛擬資金開始練習
        </Link>
      </section>
    </>
  )
}
function LearningProgress() {
  const { state, store } = useAuth()
  const [progress, setProgress] = useState<Record<string, boolean> | null>(null)
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)
  useEffect(() => {
    if (state.status !== 'authenticated' || state.busy === 'logout') {
      setProgress(null)
      return
    }
    const controller = new AbortController()
    setProgress(null)
    setError('')
    void store
      .privateRequest(
        (signal) =>
          labRequest<Record<string, boolean>>('/practice/progress', signal),
        controller.signal,
      )
      .then(setProgress)
      .catch((error) => {
        if (!controller.signal.aborted && error.name !== 'AbortError')
          setError(message(error))
      })
    return () => controller.abort()
  }, [state.status, state.busy, store, refresh])
  const signedIn = state.status === 'authenticated' && state.busy !== 'logout'
  return (
    <section aria-label="新手任務">
      <h2>四個研究任務</h2>
      {!signedIn ? (
        <Link to="/login?next=%2Flearn">登入查看我的進度</Link>
      ) : (
        <>
          <p role="status">
            {progress
              ? `已完成 ${Object.values(progress).filter(Boolean).length}／4 項`
              : error || '正在取得本人進度…'}
          </p>
          <button
            className="text-button"
            onClick={() => setRefresh((v) => v + 1)}
          >
            重新取得任務進度
          </button>
        </>
      )}
      <ol className="mission-grid">
        {missions.map(([key, title, description, path, action], index) => (
          <li className="summary-card" key={key}>
            <span className="tag">
              任務 {index + 1} ·{' '}
              {signedIn && progress
                ? progress[key]
                  ? '已完成'
                  : '待完成'
                : '登入後確認'}
            </span>
            <h3>{title}</h3>
            <p>{description}</p>
            <Link to={path}>{action} →</Link>
          </li>
        ))}
      </ol>
    </section>
  )
}
