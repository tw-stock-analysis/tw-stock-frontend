import type { Valuation } from './lab'
import type { AnalysisMeta } from './analysis'

export const emotions = {
  calm: '冷靜',
  optimistic: '樂觀',
  anxious: '焦慮',
  fomo: '怕錯過',
  uncertain: '還不確定',
} as const
export interface PracticeOrder {
  id: string
  side: 'buy' | 'sell'
  market: 'TWSE'
  code: string
  date: string
  quantity: number
  price: string
  fees: string
  taxes: string
  reason: string
  emotion: keyof typeof emotions
  reflection: string
}
export interface PracticeAccount {
  id: string
  name: string
  initial_cash: string
  cash: string
  realized: string
  fees_and_taxes: string
  version: number
  orders: PracticeOrder[]
  positions: {
    market: string
    code: string
    quantity: string
    cost: string
    realized: string
  }[]
}
export interface PracticeValuation extends Valuation {
  cash: string
  equity: string | null
  initial_cash: string
  version: number
}
export interface PriceReference {
  code: string
  name: string
  date: string
  close: string
  meta: AnalysisMeta
  note: string
}
export interface Allocation {
  status: 'ok' | 'empty' | 'incomplete'
  total_market_value: string | null
  by_instrument: AllocationSlice[]
  by_industry: AllocationSlice[]
}
export interface AllocationSlice {
  label: string
  value: string
  percent: string
}
