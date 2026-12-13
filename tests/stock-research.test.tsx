// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest'
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { routes } from '../src/app/routes'
import { loadCompanyStudy } from '../src/services/companyStudy'

import { study, json, section } from './fixtures/company-study'
const fetchMock = vi.fn()
const routers: ReturnType<typeof createMemoryRouter>[] = []
beforeEach(() => {
  fetchMock.mockReset().mockImplementation(async (path: string) => {
    if (path === '/api/v1/me')
      return json({ error: { code: 'SESSION_INVALID' } }, 401)
    if (path.startsWith('/api/v1/stocks?'))
      return json({
        data: [study().quote.data],
        pagination: { page: 1, limit: 20, total: 1 },
        meta: study().quote.meta,
      })
    const url = new URL(path, 'http://localhost')
    return json(
      study(
        url.pathname.split('/')[4],
        url.searchParams.get('view') ?? 'overview',
      ),
    )
  })
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => {
  cleanup()
  routers.splice(0).forEach((router) => router.dispose())
  vi.unstubAllGlobals()
})
function renderPath(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  routers.push(router)
  render(<RouterProvider router={router} />)
  return router
}
const publicCalls = () =>
  fetchMock.mock.calls.filter(([path]) => path !== '/api/v1/me')

it('opens leading-zero codes in one integrated request and preserves exact values and dates', async () => {
  renderPath('/stocks?q=0050')
  fireEvent.click(await screen.findByRole('link', { name: /測試ETF/ }))
  await screen.findByRole('heading', { level: 1, name: '測試ETF' })
  expect(
    screen
      .getByRole('navigation', { name: '個股研究視角' })
      .querySelectorAll('[aria-current=page]'),
  ).toHaveLength(1)
  expect(publicCalls()).toHaveLength(2)
  expect(publicCalls()[1][0]).toMatch(
    /^\/api\/v1\/stocks\/0050\/study\?view=overview/,
  )
  expect(publicCalls()[1][1]).toEqual(
    expect.objectContaining({ cache: 'no-store' }),
  )
  expect(screen.getByText('12345678901234567890')).toBeInTheDocument()
  expect(screen.getByText('資料日期：1151016')).toBeInTheDocument()
  expect(screen.getByText('資料日期：1151015')).toBeInTheDocument()
})

it('changes view while retaining company and dates', async () => {
  const router = renderPath(
    '/stocks/0050?start_date=2026-07-01&end_date=2026-10-18',
  )
  await screen.findByText('123.4500')
  fireEvent.click(screen.getByRole('link', { name: '財務' }))
  await waitFor(() =>
    expect(router.state.location.search).toContain('view=financial'),
  )
  expect(publicCalls().at(-1)?.[0]).toBe(
    '/api/v1/stocks/0050/study?view=financial&start_date=2026-07-01&end_date=2026-10-18',
  )
  expect(screen.getByRole('link', { name: '我的筆記' })).toHaveAttribute(
    'href',
    '/stocks/0050?view=notes&start_date=2026-07-01&end_date=2026-10-18',
  )
})

it('keeps quote after an optional failure and removes old valuation on refresh', async () => {
  renderPath('/stocks/0050')
  await screen.findByText('22.2200')
  fetchMock.mockImplementation(async () => {
    const result = study()
    result.complete = false
    result.valuation = {
      ...section(),
      status: 'error',
      error: { code: 'SOURCE_UNAVAILABLE', message: '估值來源暫時不可用。' },
    }
    return json(result)
  })
  fireEvent.click(screen.getByRole('button', { name: '重新取得研究資料' }))
  await screen.findByText('估值來源暫時不可用。')
  expect(screen.getByText('123.4500')).toBeInTheDocument()
  expect(screen.queryByText('22.2200')).not.toBeInTheDocument()
  expect(publicCalls()).toHaveLength(2)
})

it('hides old content during refresh and clears it after failure', async () => {
  renderPath('/stocks/0050')
  await screen.findByText('123.4500')
  let finish!: (value: Response) => void
  fetchMock.mockImplementation(
    () =>
      new Promise<Response>((resolve) => {
        finish = resolve
      }),
  )
  fireEvent.click(screen.getByRole('button', { name: '重新取得研究資料' }))
  await screen.findByText('正在依序取得本次研究資料，原結果暫時隱藏…')
  expect(screen.queryByText('123.4500')).not.toBeInTheDocument()
  await act(async () =>
    finish(
      json(
        { error: { code: 'SOURCE_UNAVAILABLE', message: '本次不可用' } },
        503,
      ),
    ),
  )
  await screen.findByText('本次不可用')
  expect(screen.queryByText('22.2200')).not.toBeInTheDocument()
})

it('rejects invalid codes without fetching and propagates cancellation', async () => {
  const controller = new AbortController()
  const request = new Request('http://localhost/stocks/invalid', {
    signal: controller.signal,
  })
  expect(
    (await loadCompanyStudy({ request, params: { code: 'invalid' } })).error,
  ).toContain('代碼')
  expect(fetchMock).not.toHaveBeenCalled()
  fetchMock.mockImplementation(async () => {
    controller.abort()
    return json(study())
  })
  await expect(
    loadCompanyStudy({ request, params: { code: '0050' } }),
  ).rejects.toThrow()
})

it('a slow old company cannot overwrite the current company', async () => {
  const router = renderPath('/stocks/0050')
  await screen.findByText('123.4500')
  let finish!: (value: Response) => void
  fetchMock.mockImplementation((path: string) =>
    path.includes('/0050/')
      ? new Promise<Response>((resolve) => {
          finish = resolve
        })
      : Promise.resolve(json(study('2330'))),
  )
  fireEvent.click(screen.getByRole('button', { name: '重新取得研究資料' }))
  await waitFor(() => expect(finish).toBeDefined())
  await act(() => router.navigate('/stocks/2330'))
  await screen.findByRole('heading', { level: 1, name: '另一家公司' })
  await act(async () => finish(json(study())))
  expect(
    screen.queryByRole('heading', { level: 1, name: '測試ETF' }),
  ).not.toBeInTheDocument()
})

it('comparison selects references without fetching prices or duplicate codes', async () => {
  const router = renderPath('/stocks/0050')
  await screen.findByText('123.4500')
  const count = publicCalls().length
  fireEvent.click(screen.getByRole('button', { name: '加入比較' }))
  expect(publicCalls()).toHaveLength(count)
  expect(screen.getByRole('button', { name: '已加入比較' })).toBeDisabled()
  await act(() => router.navigate('/stocks/2330'))
  await screen.findByRole('heading', { level: 1, name: '另一家公司' })
  fireEvent.click(screen.getByRole('button', { name: '加入比較' }))
  expect(screen.getByRole('link', { name: '開始比較' })).toHaveAttribute(
    'href',
    '/research/compare?codes=0050,2330',
  )
})

it('visitors load no private data and retain their research URL when logging in', async () => {
  renderPath(
    '/stocks/0050?view=notes&end_date=2026-10-18&start_date=2026-07-01',
  )
  const login = await screen.findByRole('link', { name: '登入後繼續' })
  expect(login.getAttribute('href')).toContain(
    encodeURIComponent(
      '/stocks/0050?view=notes&end_date=2026-10-18&start_date=2026-07-01',
    ),
  )
  expect(publicCalls().every(([path]) => path.includes('/study?'))).toBe(true)
})
