import type { LoaderFunctionArgs } from 'react-router-dom'
import { requestJSON } from './twse'

export interface StockSource {
  source: 'TWSE'
  source_url: string
  retrieved_at: string
  data_date: string | null
  retrieval: 'on_request'
  units: 'source_native'
  note: string
}
export interface StockQuote {
  code: string
  name: string
  date: string | null
  opening_price: string | null
  highest_price: string | null
  lowest_price: string | null
  closing_price: string | null
  change: string | null
  trade_volume: string | null
  trade_value: string | null
  transactions: string | null
}
export interface StockValuation {
  code: string
  name: string
  date: string | null
  pe_ratio: string | null
  dividend_yield: string | null
  pb_ratio: string | null
}
export interface StockMargin {
  code: string
  name: string
  margin_buy: string | null
  margin_sell: string | null
  margin_repayment: string | null
  margin_previous_balance: string | null
  margin_balance: string | null
  margin_limit: string | null
  short_sell: string | null
  short_buy: string | null
  short_repayment: string | null
  short_previous_balance: string | null
  short_balance: string | null
  short_limit: string | null
  offsetting: string | null
  note: string | null
}
export interface StockResponse<T> {
  data: T
  meta: StockSource
}
export interface StockSearchResponse extends StockResponse<StockQuote[]> {
  pagination: { page: number; limit: number; total: number }
}
export interface StockSearchPageData {
  q: string
  response: StockSearchResponse | null
  error: string | null
}
const message = (error: unknown) =>
  error instanceof Error ? error.message : '目前無法取得資料。'

export async function loadStocks({
  request,
}: LoaderFunctionArgs): Promise<StockSearchPageData> {
  const url = new URL(request.url)
  const q = url.searchParams.get('q') ?? ''
  const params = new URLSearchParams({
    q,
    page: url.searchParams.get('page') ?? '1',
    limit: '20',
  })
  try {
    return {
      q,
      response: await requestJSON<StockSearchResponse>(
        `/api/v1/stocks?${params}`,
        request.signal,
      ),
      error: null,
    }
  } catch (error) {
    if (request.signal.aborted) throw error
    return { q, response: null, error: message(error) }
  }
}
