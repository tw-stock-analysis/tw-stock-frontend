import type { LoaderFunctionArgs } from 'react-router-dom'
import {
  taipeiDate,
  type AnalysisMeta,
  type AnalysisSection,
  type HistoryPoint,
  type RevenuePoint,
  type InstitutionPoint,
} from './analysis'
import type { ResearchBlock } from './advanced'
import type {
  StockResponse,
  StockQuote,
  StockValuation,
  StockMargin,
} from './stocks'
import type { RiskResponse, CalendarResponse } from './notices'
import { labRequest, message } from './lab'

export const studyViews = {
  overview: '總覽',
  financial: '財務',
  valuation: '估值與股利',
  chips: '籌碼與事件',
  notes: '我的筆記',
} as const
export type StudyView = keyof typeof studyViews
export interface StudyMetric {
  key: string
  label: string
  value: string | null
  unit: string
  period: string | null
  status: 'ok' | 'insufficient' | 'not_applicable' | 'unavailable'
  explanation: string
  limitation: string
}
export interface CompanyStudy {
  code: string
  name: string
  market: 'TWSE'
  view: StudyView
  start_date: string
  end_date: string
  complete: boolean
  quote: StockResponse<StockQuote>
  change_percent: string | null
  classification_meta: AnalysisMeta | null
  industry: string | null
  security_kind: 'company' | 'etf' | 'unknown'
  valuation: AnalysisSection<StockResponse<StockValuation | null>>
  margin: AnalysisSection<StockResponse<StockMargin | null>>
  history: AnalysisSection<HistoryPoint>
  revenue: AnalysisSection<RevenuePoint>
  institutions: AnalysisSection<InstitutionPoint>
  blocks: ResearchBlock[]
  metrics: StudyMetric[]
  risks: RiskResponse | null
  calendar: CalendarResponse | null
  notes: string[]
}
export interface StudyPageData {
  code: string
  view: StudyView
  start: string
  end: string
  response: CompanyStudy | null
  error: string | null
}
export async function loadCompanyStudy({
  params,
  request,
}: Pick<LoaderFunctionArgs, 'params' | 'request'>): Promise<StudyPageData> {
  const query = new URL(request.url).searchParams
  const candidate = query.get('view') ?? 'overview'
  if (!Object.hasOwn(studyViews, candidate))
    throw new Response('找不到此研究視角', { status: 404 })
  const view = candidate as StudyView
  const end = query.get('end_date') ?? taipeiDate()
  const day = new Date(`${end}T00:00:00Z`)
  const start =
    query.get('start_date') ??
    (Number.isFinite(day.valueOf())
      ? new Date(day.valueOf() - 180 * 86400000).toISOString().slice(0, 10)
      : '')
  const code = params.code ?? ''
  const result = { code, view, start, end, response: null, error: null }
  if (!/^[0-9A-Z]{4,6}$/.test(code))
    return { ...result, error: '請使用有效的上市證券代碼。' }
  try {
    const search = new URLSearchParams({
      view,
      start_date: start,
      end_date: end,
    })
    const response = await labRequest<CompanyStudy>(
      `/stocks/${code}/study?${search}`,
      request.signal,
    )
    return { ...result, response }
  } catch (error) {
    if (request.signal.aborted) throw error
    return { ...result, error: message(error) }
  }
}

export interface Watchlist {
  id: string
  name: string
  updated_at: string
  items: { market: string; stock_code: string; position: number }[]
}
