// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { routes } from '../src/app/routes'
import { PortfolioAllocation } from '../src/components/PortfolioAllocation'
import type { PracticeAccount } from '../src/services/practice'

const user = {
  id: 'practice-member',
  email: 'member@example.test',
  display_name: '練習會員',
  status: 'active',
  email_verified_at: '2026-10-01T00:00:00Z',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
const account = (): PracticeAccount => ({
  id: 'account-one',
  name: '合成練習',
  initial_cash: '1000.00',
  cash: '1000.00',
  realized: '0',
  fees_and_taxes: '0',
  version: 1,
  orders: [],
  positions: [],
})
const fetchMock = vi.fn()
const routers: ReturnType<typeof createMemoryRouter>[] = []
beforeEach(() => {
  fetchMock
    .mockReset()
    .mockImplementation(async (path: string, options?: RequestInit) => {
      if (path === '/api/v1/me') return json(user)
      if (path === '/api/v1/auth/logout')
        return new Response(null, { status: 204 })
      if (path === '/api/v1/practice/accounts')
        return options?.method === 'POST'
          ? json(
              { ...account(), name: JSON.parse(String(options.body)).name },
              201,
            )
          : json([account()])
      if (path === '/api/v1/practice/progress')
        return json({
          observe: true,
          note: false,
          paper_buy: true,
          reflection: false,
        })
      if (path.startsWith('/api/v1/practice/reference?'))
        return json({
          code: '0050',
          name: '合成標的',
          date: '2026-11-06',
          close: '10.12500000',
          note: '歷史原始收盤參考，非真實撮合。',
          meta: {
            source: 'FinMind',
            dataset: 'TaiwanStockPrice',
            source_url: 'https://api.finmindtrade.com/api/v4/data',
            retrieved_at: '2026-11-08T10:00:00Z',
            query_start: '2026-11-06',
            query_end: '2026-11-06',
            row_count: 1,
          },
        })
      if (path.endsWith('/orders')) {
        const body = JSON.parse(String(options?.body))
        return json({
          ...account(),
          version: 2,
          cash: '989.87500000',
          orders: [{ ...body.order, reflection: '' }],
          positions: [
            {
              market: 'TWSE',
              code: '0050',
              quantity: '1',
              cost: '10.12500000',
              realized: '0',
            },
          ],
        })
      }
      return json(
        { error: { code: 'SOURCE_UNAVAILABLE', message: '測試未提供此回應' } },
        503,
      )
    })
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => {
  cleanup()
  routers.splice(0).forEach((router) => router.dispose())
  vi.unstubAllGlobals()
})
function show(path = '/practice?code=0050') {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  routers.push(router)
  render(<RouterProvider router={router} />)
  return router
}

it('research hub groups the four goals without fetching quotes or paid datasets', async () => {
  show('/research')
  await screen.findByRole('heading', { name: '今天想完成什麼？' })
  expect(screen.getByRole('link', { name: '進入新手村' })).toHaveAttribute(
    'href',
    '/learn',
  )
  expect(screen.getByRole('link', { name: '我的自選股' })).toHaveAttribute(
    'href',
    '/watchlists',
  )
  expect(
    screen.getByRole('link', { name: '基本面與籌碼條件' }),
  ).toHaveAttribute('href', '/research/factors')
  expect(fetchMock.mock.calls.every(([path]) => path === '/api/v1/me')).toBe(
    true,
  )
})

it('visitors can learn but do not fetch private progress; practice retains login return path', async () => {
  fetchMock.mockResolvedValue(json({ error: { code: 'SESSION_INVALID' } }, 401))
  const router = show('/learn')
  await screen.findByRole('heading', { name: '從理解到練習，一次完成一件事' })
  expect(
    screen.getByRole('link', { name: '登入查看我的進度' }),
  ).toBeInTheDocument()
  expect(fetchMock.mock.calls.every(([path]) => path === '/api/v1/me')).toBe(
    true,
  )
  fireEvent.click(screen.getByRole('link', { name: '用虛擬資金開始練習' }))
  await screen.findByRole('heading', { name: '登入台股研究室' })
  expect(router.state.location.search).toBe('?next=%2Fpractice')
})

it('learning progress reflects private actions and has no quote requests', async () => {
  show('/learn')
  await screen.findByText('已完成 2／4 項')
  expect(screen.getAllByText(/任務 .*已完成/)).toHaveLength(2)
  expect(
    fetchMock.mock.calls.every(([path]) =>
      ['/api/v1/me', '/api/v1/practice/progress'].includes(path),
    ),
  ).toBe(true)
})

it('practice opens without quotes and records only confirmed user input, including exact price and reason', async () => {
  show()
  await screen.findByRole('heading', { name: '合成練習' })
  expect(screen.getByLabelText('上市代碼')).toHaveValue('0050')
  expect(
    fetchMock.mock.calls.some(([path]) => path.includes('/reference')),
  ).toBe(false)
  fireEvent.change(screen.getByLabelText('練習日期'), {
    target: { value: '2026-11-06' },
  })
  fireEvent.click(screen.getByRole('button', { name: '取得該日收盤參考' }))
  await waitFor(() =>
    expect(screen.getByLabelText('你指定的練習價（元）')).toHaveValue(10.125),
  )
  expect(
    fetchMock.mock.calls.some(
      ([path, options]) =>
        path.endsWith('/orders') && options.method === 'POST',
    ),
  ).toBe(false)
  fireEvent.change(screen.getByLabelText('這次買賣的理由與觀察條件'), {
    target: { value: '先觀察營收，不因為怕錯過就追價' },
  })
  fireEvent.change(screen.getByLabelText('當時心情'), {
    target: { value: 'fomo' },
  })
  fireEvent.click(screen.getByRole('button', { name: '確認記錄模擬買進' }))
  await screen.findByText('已記錄模擬交易，可在下方日誌補上覆盤。')
  const call = fetchMock.mock.calls.find(([path]) => path.endsWith('/orders'))
  expect(JSON.parse(call?.[1].body)).toMatchObject({
    version: 1,
    order: {
      market: 'TWSE',
      code: '0050',
      date: '2026-11-06',
      quantity: 1,
      price: '10.12500000',
      reason: '先觀察營收，不因為怕錯過就追價',
      emotion: 'fomo',
    },
  })
  expect(call?.[1]).toMatchObject({
    cache: 'no-store',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Protection': '1' },
  })
  expect(screen.getByText('989.87500000')).toBeInTheDocument()
  expect(screen.getByText(/當時心情：怕錯過/)).toBeInTheDocument()
})

it('conflicts keep the trade draft, and reloading updates version without discarding inputs', async () => {
  show()
  await screen.findByRole('heading', { name: '合成練習' })
  fireEvent.change(screen.getByLabelText('你指定的練習價（元）'), {
    target: { value: '100' },
  })
  fireEvent.change(screen.getByLabelText('這次買賣的理由與觀察條件'), {
    target: { value: '保留這個研究假設' },
  })
  fetchMock.mockImplementation(async (path: string) =>
    path.endsWith('/orders')
      ? json(
          {
            error: { code: 'PRACTICE_VERSION_CONFLICT', message: '帳戶已更新' },
          },
          409,
        )
      : json([{ ...account(), version: 3 }]),
  )
  fireEvent.click(screen.getByRole('button', { name: '確認記錄模擬買進' }))
  await screen.findByRole('alert')
  expect(screen.getByLabelText('這次買賣的理由與觀察條件')).toHaveValue(
    '保留這個研究假設',
  )
  fireEvent.click(screen.getByRole('button', { name: '重新載入帳戶' }))
  await screen.findByText(/帳戶版本 3/)
  expect(screen.getByLabelText('這次買賣的理由與觀察條件')).toHaveValue(
    '保留這個研究假設',
  )
})

it('logout removes private balances and practice drafts', async () => {
  show()
  await screen.findByRole('heading', { name: '合成練習' })
  fireEvent.change(screen.getByLabelText('這次買賣的理由與觀察條件'), {
    target: { value: '不能留下的私人理由' },
  })
  fireEvent.click(screen.getByRole('button', { name: '登出' }))
  await screen.findByRole('heading', { name: '登入台股研究室' })
  expect(screen.queryByText('合成練習')).not.toBeInTheDocument()
  expect(
    screen.queryByDisplayValue('不能留下的私人理由'),
  ).not.toBeInTheDocument()
})

it('missing valuations do not render a misleading allocation chart', () => {
  render(
    <PortfolioAllocation
      allocation={{
        status: 'incomplete',
        total_market_value: null,
        by_instrument: [],
        by_industry: [],
      }}
    />,
  )
  expect(screen.queryByRole('img')).not.toBeInTheDocument()
  expect(screen.getByText(/部分持股缺少估值/)).toBeInTheDocument()
})

it('allocation shows exact percentages, unknown industry and concentration context', () => {
  render(
    <PortfolioAllocation
      allocation={{
        status: 'ok',
        total_market_value: '1000',
        by_instrument: [
          { label: 'TWSE:0050', value: '1000', percent: '100.0000' },
        ],
        by_industry: [
          { label: '產業未確認', value: '1000', percent: '100.0000' },
        ],
      }}
    />,
  )
  expect(screen.getAllByRole('img')).toHaveLength(2)
  expect(screen.getAllByText('100.0000')).toHaveLength(2)
  expect(screen.getAllByText(/產業未確認/).length).toBeGreaterThan(0)
})

it('refreshing a historical reference clears old price and metadata when the source fails', async () => {
  show()
  await screen.findByRole('heading', { name: '合成練習' })
  fireEvent.change(screen.getByLabelText('練習日期'), {
    target: { value: '2026-11-06' },
  })
  fireEvent.click(screen.getByRole('button', { name: '取得該日收盤參考' }))
  await waitFor(() =>
    expect(screen.getByLabelText('你指定的練習價（元）')).toHaveValue(10.125),
  )
  fetchMock.mockResolvedValueOnce(
    json(
      { error: { code: 'SOURCE_UNAVAILABLE', message: '本次來源失敗' } },
      503,
    ),
  )
  fireEvent.click(screen.getByRole('button', { name: '取得該日收盤參考' }))
  await screen.findByRole('alert')
  expect(screen.getByLabelText('你指定的練習價（元）')).toHaveValue(null)
  expect(screen.queryByText(/合成標的/)).not.toBeInTheDocument()
})
