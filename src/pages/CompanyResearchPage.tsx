import { useState, type ReactNode } from 'react'
import { Form, Link, useLoaderData, useRevalidator } from 'react-router-dom'
import { studyViews, type StudyPageData } from '../services/companyStudy'
import type { AnalysisSection } from '../services/analysis'
import { taipeiDate } from '../services/analysis'
import { valueLabel } from '../features/market/fields'
import { StockSourceInfo } from '../components/StockSourceInfo'
import { ResearchSources } from '../components/ResearchSources'
import {
  TechnicalResearch,
  RevenueResearch,
} from '../components/AnalysisResearch'
import { AdvancedResearchBlock } from '../components/AdvancedResearchBlock'
import {
  CalendarCard,
  RiskCard,
  NoticeSources,
} from '../components/NoticeViews'
import { useAuth } from '../features/auth/AuthProvider'
import {
  CompanyPrivateResearch,
  type WatchStatus,
} from '../components/CompanyPrivateResearch'
import { useComparisonSelection } from '../components/ComparisonSelection'

function Values({ items }: { items: [string, string | null | undefined][] }) {
  return (
    <dl className="summary-grid">
      {items.map(([label, value]) => (
        <div className="summary-card" key={label}>
          <dt>{label}</dt>
          <dd>{valueLabel(value)}</dd>
        </div>
      ))}
    </dl>
  )
}
function SourceSection<T>({
  title,
  section,
  children,
}: {
  title: string
  section: AnalysisSection<T>
  children: ReactNode
}) {
  return (
    <section className="section">
      <h2>{title}</h2>
      {section.status !== 'ok' ? (
        <p className="form-error" role="alert">
          {section.error?.message ?? '本次尚未取得此區資料，請手動重新取得。'}
        </p>
      ) : !section.data?.length ? (
        <p className="empty-state">本次來源沒有此期間的資料。</p>
      ) : (
        children
      )}
      {section.meta && <ResearchSources sources={[section.meta]} />}
    </section>
  )
}
export function CompanyResearchPage() {
  const { code, start, end, view, response, error } =
    useLoaderData() as StudyPageData
  const revalidator = useRevalidator()
  const selection = useComparisonSelection()
  const { state: auth } = useAuth()
  const [watchStatus, setWatchStatus] = useState<WatchStatus | null>(null)
  const loading = revalidator.state !== 'idle'
  const study = !loading && !error ? response : null
  const quote = study?.quote.data
  const path = `/stocks/${code}`
  const viewPath = (next: string) =>
    path +
    '?' +
    new URLSearchParams({ view: next, start_date: start, end_date: end })
  const revenue = study?.revenue.data?.at(-1)
  const institutions = study?.institutions.data?.at(-1)
  const valuation = study?.valuation.data?.[0]
  const margin = study?.margin.data?.[0]
  return (
    <>
      <header className="page-heading">
        <Link to="/stocks">← 搜尋上市證券</Link>
        <p className="eyebrow">
          TWSE:{code} · 上市 · {study?.industry ?? '產業未確認'}
        </p>
        <h1>
          {loading
            ? `正在取得 ${code}…`
            : (study?.name ?? `${code} · 個股研究`)}
        </h1>
        <p className="intro">
          從經營數據、估值與市場變化，建立自己的研究理由。
        </p>
        <div className="source-toolbar">
          {auth.status === 'authenticated' && auth.busy !== 'logout' ? (
            <button
              className="button"
              type="submit"
              form={`company-observe-${code}`}
              aria-label="切換個股觀察"
              disabled={
                !study ||
                !watchStatus?.ready ||
                watchStatus.busy ||
                watchStatus.code !== code ||
                watchStatus.userId !== auth.user?.id
              }
            >
              {watchStatus?.code === code &&
              watchStatus.userId === auth.user?.id &&
              watchStatus.watched
                ? '已加入觀察 · 移除'
                : '加入觀察'}
            </button>
          ) : (
            <Link
              className="button"
              to={'/login?next=' + encodeURIComponent(viewPath(view))}
            >
              加入觀察
            </Link>
          )}
          <button
            className="text-button"
            disabled={
              !study ||
              selection.codes.includes(code) ||
              selection.codes.length >= 4
            }
            onClick={() => selection.add(code)}
          >
            {selection.codes.includes(code)
              ? '已加入比較'
              : selection.codes.length >= 4
                ? '比較已滿 4 檔'
                : '加入比較'}
          </button>
          <Link to={viewPath('notes')}>寫研究筆記</Link>
          <Link to={`/practice?code=${code}`}>用虛擬資金練習</Link>
          <button
            className="text-button"
            disabled={loading}
            onClick={() => void revalidator.revalidate()}
          >
            重新取得研究資料
          </button>
        </div>
      </header>
      <nav className="study-tabs" aria-label="個股研究視角">
        {Object.entries(studyViews).map(([key, title]) => (
          <Link
            key={key}
            to={viewPath(key)}
            className={view === key ? 'active' : ''}
            aria-current={view === key ? 'page' : undefined}
          >
            {title}
          </Link>
        ))}
      </nav>
      <Form
        method="get"
        className="analysis-controls"
        key={`${code}:${start}:${end}:${view}`}
      >
        <input type="hidden" name="view" value={view} />
        <label>
          研究起日
          <input
            type="date"
            name="start_date"
            defaultValue={start}
            min="1994-10-01"
            max={end}
            required
          />
        </label>
        <label>
          研究截止日
          <input
            type="date"
            name="end_date"
            defaultValue={end}
            min={start}
            max={taipeiDate()}
            required
          />
        </label>
        <button className="button" disabled={loading}>
          套用研究期間
        </button>
        <span className="source-note">
          股價區間最多 366 日；財報另按來源期間呈現。
        </span>
      </Form>
      {loading ? (
        <p role="status">正在依序取得本次研究資料，原結果暫時隱藏…</p>
      ) : error ? (
        <section className="error-state" role="alert">
          <h2>無法取得本次研究資料</h2>
          <p>{error}</p>
        </section>
      ) : (
        study &&
        quote && (
          <>
            <section aria-label="最新收盤摘要">
              <div className="quote-panel">
                <div>
                  <h2>收盤價</h2>
                  <strong className="quote-price">
                    {valueLabel(quote.closing_price)}
                  </strong>
                  <p>
                    漲跌價差 {valueLabel(quote.change)} · 漲跌幅{' '}
                    {valueLabel(study.change_percent)} %
                  </p>
                </div>
                <span className="tag">交易日期 {valueLabel(quote.date)}</span>
              </div>
              <Values
                items={[
                  ['成交股數', quote.trade_volume],
                  ['開盤價', quote.opening_price],
                  ['最高價', quote.highest_price],
                  ['最低價', quote.lowest_price],
                ]}
              />
              <p className="source-note">
                日成交資料，非盤中即時價。證券分類：
                {study.security_kind === 'company'
                  ? '一般公司來源分類'
                  : study.security_kind === 'etf'
                    ? 'ETF，不套用一般公司健檢'
                    : '尚未確認，不提供財務總評'}
                。
              </p>
              <StockSourceInfo meta={study.quote.meta} />
            </section>
            {!study.complete && (
              <p className="form-error" role="alert">
                本次部分研究資料未完成，已保留成功區塊；可手動重新取得。
              </p>
            )}
            <details className="source-records">
              <summary>資料與身分說明</summary>
              <p>產業為最新參考名錄的分類，非歷史研究截止日當時的分類。</p>
              {study.classification_meta && (
                <ResearchSources sources={[study.classification_meta]} />
              )}
              {study.notes.map((note) => (
                <p key={note}>{note}</p>
              ))}
              <Link to={`/research/security-identity?market=TWSE&code=${code}`}>
                查詢歷史身分證據 →
              </Link>
            </details>
            {(view === 'overview' || view === 'financial') && (
              <>
                {study.security_kind === 'etf' ? (
                  <p className="source-note">
                    ETF 不套用一般公司的月營收與財報健檢。
                  </p>
                ) : (
                  <SourceSection title="最近營收變化" section={study.revenue}>
                    <Values
                      items={[
                        ['營收月份', revenue?.month],
                        ['月營收（元）', revenue?.revenue],
                        ['年增率（%）', revenue?.yoy],
                        ['月增率（%）', revenue?.mom],
                      ]}
                    />
                    <p className="source-note">
                      來源紀錄日 {valueLabel(revenue?.record_date)}
                      ；比較月份不足或比較基準不為正時，不計算成長率。
                    </p>
                    {view === 'financial' ? (
                      <RevenueResearch points={study.revenue.data ?? []} />
                    ) : (
                      <Link to={viewPath('financial')}>展開營收與財報 →</Link>
                    )}
                  </SourceSection>
                )}
                <section className="section" aria-label="白話財務健檢">
                  <h2>白話財務健檢 · 5 個觀察面向</h2>
                  <p>
                    成長、獲利、財務結構、現金流與股利。只解釋數據，沒有總分或買賣建議。
                  </p>
                  <div className="health-grid">
                    {study.metrics.map((metric) => (
                      <article className="summary-card" key={metric.key}>
                        <h3>{metric.label}</h3>
                        <strong>
                          {metric.status === 'ok'
                            ? valueLabel(metric.value)
                            : (
                                {
                                  insufficient: '比較期或科目不足',
                                  unavailable: '來源未取得',
                                  not_applicable: '不適用',
                                } as const
                              )[metric.status]}
                        </strong>
                        <span> {metric.unit}</span>
                        <p className="source-note">
                          期間：{valueLabel(metric.period)}
                        </p>
                        <details>
                          <summary>這是什麼？怎麼看？</summary>
                          <p>{metric.explanation}</p>
                          <p>{metric.limitation}</p>
                        </details>
                      </article>
                    ))}
                  </div>
                </section>
              </>
            )}
            {(view === 'overview' || view === 'valuation') && (
              <>
                <SourceSection title="最新交易估值" section={study.valuation}>
                  {valuation && (
                    <>
                      {valuation.data ? (
                        <Values
                          items={[
                            ['本益比（倍）', valuation.data.pe_ratio],
                            ['股價淨值比（倍）', valuation.data.pb_ratio],
                            ['殖利率（%）', valuation.data.dividend_yield],
                          ]}
                        />
                      ) : (
                        <p>來源本次未提供估值。</p>
                      )}
                      <StockSourceInfo meta={valuation.meta} />
                      <details>
                        <summary>本益比與殖利率怎麼看？</summary>
                        <p>
                          本益比是價格相對盈餘的倍數，非正盈餘時不適合一般解讀；來源缺值不補零。殖利率是來源口徑的股利相對價格，過去分派不保證未來收益，也不是合理價結論。
                        </p>
                      </details>
                    </>
                  )}
                </SourceSection>
                <SourceSection
                  title="原始股價與成交量（未還原）"
                  section={study.history}
                >
                  <TechnicalResearch points={study.history.data ?? []} />
                </SourceSection>
              </>
            )}
            {(view === 'overview' || view === 'chips') && (
              <SourceSection title="法人最近變化" section={study.institutions}>
                <p>來源日期：{institutions?.date}</p>
                <div
                  className="table-scroll"
                  tabIndex={0}
                  role="region"
                  aria-label="法人買賣超，可橫向捲動"
                >
                  <table className="source-table">
                    <thead>
                      <tr>
                        <th>分類</th>
                        <th>當日買賣超（股）</th>
                        <th>近 5 筆合計（股）</th>
                        <th>近 20 筆合計（股）</th>
                      </tr>
                    </thead>
                    <tbody>
                      {institutions?.trades.map((trade) => (
                        <tr key={trade.name}>
                          <th>{trade.label}</th>
                          <td>{trade.net}</td>
                          <td>{valueLabel(trade.net5)}</td>
                          <td>{valueLabel(trade.net20)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="source-note">
                  各分類分開觀察，不重複加總；筆數不足時保留缺值，並非連續日曆天。
                </p>
              </SourceSection>
            )}
            {view === 'chips' && (
              <SourceSection title="融資融券" section={study.margin}>
                {margin && (
                  <>
                    {margin.data ? (
                      <Values
                        items={[
                          ['融資餘額（來源單位）', margin.data.margin_balance],
                          ['融券餘額（來源單位）', margin.data.short_balance],
                          ['資券互抵', margin.data.offsetting],
                        ]}
                      />
                    ) : (
                      <p>來源本次未提供資券資料。</p>
                    )}
                    <StockSourceInfo meta={margin.meta} />
                  </>
                )}
              </SourceSection>
            )}
            {study.blocks.map((block) =>
              view === 'overview' ? (
                <details className="source-records" key={block.id}>
                  <summary>{block.title} · 查看明細與來源</summary>
                  <AdvancedResearchBlock block={block} />
                </details>
              ) : (
                <AdvancedResearchBlock
                  key={`${code}:${start}:${end}:${block.id}`}
                  block={block}
                />
              ),
            )}
            {(view === 'overview' || view === 'chips') && (
              <section className="section">
                <h2>交易風險與除權息事件</h2>
                {study.risks ? (
                  <>
                    <p>{study.risks.note}</p>
                    {study.risks.data.length ? (
                      study.risks.data.map((notice) => (
                        <RiskCard key={notice.id} notice={notice} />
                      ))
                    ) : (
                      <p>本次來源未列出匹配的風險公告，不代表沒有投資風險。</p>
                    )}
                    <details>
                      <summary>
                        風險公告來源狀態
                        {!study.risks.complete && '（部分未取得）'}
                      </summary>
                      <NoticeSources sources={study.risks.sources} />
                    </details>
                  </>
                ) : (
                  <p>本次尚未取得風險公告。</p>
                )}
                {study.calendar ? (
                  <>
                    {study.calendar.data.length ? (
                      study.calendar.data
                        .filter((event) => event.code === code)
                        .map((event) => (
                          <CalendarCard key={event.id} event={event} />
                        ))
                    ) : (
                      <p>
                        研究截止日前後 30 日內，來源未列出匹配的除權息事件。
                      </p>
                    )}
                    <details>
                      <summary>
                        除權息來源狀態
                        {!study.calendar.complete && '（部分未取得）'}
                      </summary>
                      <NoticeSources sources={study.calendar.sources} />
                    </details>
                  </>
                ) : (
                  <p>本次尚未取得除權息日曆。</p>
                )}
                <Link to={`/research/calendar?q=${code}`}>
                  開啟日曆與單次 ICS 下載 →
                </Link>
              </section>
            )}
            <div id="my-research">
              <CompanyPrivateResearch
                key={code}
                code={code}
                name={study.name}
                period={end}
                editor={view === 'notes'}
                onWatchState={setWatchStatus}
              />
            </div>
          </>
        )
      )}
    </>
  )
}
