import { Link } from 'react-router-dom'
export function ResearchHubPage() {
  return (
    <>
      <header className="page-heading">
        <p className="eyebrow">從目標開始研究</p>
        <h1>今天想完成什麼？</h1>
        <p className="intro">
          把資料放進同一個研究流程：理解公司、留下理由，再用模擬或帳本回顧自己的決定。
        </p>
      </header>
      <div className="goal-grid">
        <article className="summary-card">
          <h2>第一次認識股票</h2>
          <p>
            先理解名詞，建立觀察清單，再用虛擬資金練習。任務以完成研究動作為準，不以賺錢當作學會投資。
          </p>
          <Link className="button" to="/learn">
            進入新手村
          </Link>
          <Link to="/practice">開啟模擬投資 →</Link>
        </article>
        <article className="summary-card">
          <h2>忙碌時掌握關注公司</h2>
          <p>從個人自選股進入整合研究，查看營收、財務、股利與事件。</p>
          <Link className="button" to="/watchlists">
            我的自選股
          </Link>
          <Link to="/research/calendar">股利與事件日曆 →</Link>
          <p className="source-note">
            提醒通知維持暫緩；日曆提供手動查詢與單次下載。
          </p>
        </article>
        <article className="summary-card">
          <h2>用基本面建立候選名單</h2>
          <p>
            用營收成長、獲利、負債與法人條件縮小候選，再進入個股五面向健檢與比較。
          </p>
          <Link className="button" to="/research/factors">
            基本面與籌碼條件
          </Link>
          <Link to="/research/screener">價格與成交量選股 →</Link>
          <Link to="/stocks">整合個股研究 →</Link>
        </article>
        <article className="summary-card">
          <h2>回顧配置與投資心情</h2>
          <p>
            真實持倉使用個人帳本；模擬交易另有虛擬現金、理由、情緒與事後覆盤，兩者分開管理。
          </p>
          <Link className="button" to="/portfolio">
            真實投資帳本
          </Link>
          <Link to="/practice">模擬交易與日誌 →</Link>
          <Link to="/workspace">研究筆記與已存比較 →</Link>
        </article>
      </div>
      <details className="section">
        <summary>進階研究與來源工具</summary>
        <div className="actions">
          <Link to="/instruments">多市場名錄</Link>
          <Link to="/research/security-identity">歷史身分</Link>
          <Link to="/research/market-screen">全市場基本面</Link>
          <Link to="/research/portfolio-backtest">組合與因子回測</Link>
          <Link to="/research/backtest">單股策略回測</Link>
          <Link to="/research/risks">風險公告</Link>
          <Link to="/market">官方原始資料</Link>
        </div>
      </details>
    </>
  )
}
