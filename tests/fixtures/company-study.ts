import type { CompanyStudy } from '../../src/services/companyStudy'
// Synthetic test data, never imported by the application.
const quote = {
  code: '0050',
  name: '測試ETF',
  date: '1151016',
  closing_price: '123.4500',
  change: '0',
  trade_volume: '12345678901234567890',
}
const meta = {
  source: 'TWSE',
  source_url: 'https://openapi.twse.com.tw/v1/exchangeReport/STOCK_DAY_ALL',
  retrieved_at: '2026-10-18T16:00:00Z',
  data_date: '1151016',
  retrieval: 'on_request',
  units: 'source_native',
  note: '取得時間不代表資料日期。',
}
export const section = () => ({
  status: 'ok',
  data: [],
  meta: null,
  error: null,
})
export function study(code = '0050', view = 'overview'): CompanyStudy {
  return {
    code,
    name: code === '0050' ? '測試ETF' : '另一家公司',
    market: 'TWSE',
    view,
    start_date: '2026-07-01',
    end_date: '2026-10-18',
    complete: true,
    quote: {
      data: {
        ...quote,
        code,
        name: code === '0050' ? '測試ETF' : '另一家公司',
      },
      meta,
    },
    change_percent: '0.0000',
    industry: 'ETF',
    security_kind: 'etf',
    valuation: {
      ...section(),
      data: [
        {
          data: {
            code,
            pe_ratio: '22.2200',
            pb_ratio: '0',
            dividend_yield: null,
          },
          meta: { ...meta, data_date: '1151015' },
        },
      ],
    },
    margin: section(),
    history: section(),
    revenue: section(),
    institutions: section(),
    blocks: [],
    metrics: [],
    risks: null,
    calendar: null,
    notes: ['最新快照不隨歷史研究截止日改變。'],
  } as unknown as CompanyStudy
}
export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
