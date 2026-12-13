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
import { json, study } from './fixtures/company-study'

const user = {
  id: 'member-one',
  email: 'member@example.test',
  display_name: '測試會員',
  status: 'active',
  email_verified_at: '2026-10-01T00:00:00Z',
}
const list = {
  id: 'list-one',
  name: '本人清單',
  updated_at: '2026-10-18T00:00:00Z',
  items: [] as { market: string; stock_code: string; position: number }[],
}
const note = {
  id: 'note-one',
  name: '原筆記',
  kind: 'note',
  version: 1,
  updated_at: '2026-10-18T00:00:00Z',
  document: {
    kind: 'note',
    name: '原筆記',
    instrument: { market: 'TWSE', code: '0050' },
    body: '私人研究理由',
  },
}
const fetchMock = vi.fn()
const routers: ReturnType<typeof createMemoryRouter>[] = []
beforeEach(() => {
  fetchMock
    .mockReset()
    .mockImplementation(async (path: string, options?: RequestInit) => {
      if (path === '/api/v1/me') return json(user)
      if (path === '/api/v1/auth/logout')
        return new Response(null, { status: 204 })
      if (path === '/api/v1/watchlists') return json({ data: [list] })
      if (path.startsWith('/api/v1/watchlists/'))
        return json({
          ...list,
          items:
            options?.method === 'POST'
              ? [{ market: 'TWSE', stock_code: '0050', position: 0 }]
              : [],
        })
      if (path.includes('/workspace/items?')) return json([note])
      if (path.includes('/workspace/items'))
        return json(
          {
            error: { code: 'WORKSPACE_VERSION_CONFLICT', message: '版本衝突' },
          },
          409,
        )
      return json(
        study(
          '0050',
          new URL(path, 'http://localhost').searchParams.get('view') ??
            'overview',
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
function show(path = '/stocks/0050?view=notes') {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  routers.push(router)
  render(<RouterProvider router={router} />)
}

it('loads only owner data, adds and removes a real watchlist item with CSRF', async () => {
  show()
  await screen.findByRole('button', { name: '加入觀察' })
  await waitFor(() =>
    expect(screen.getByRole('button', { name: '切換個股觀察' })).toBeEnabled(),
  )
  fireEvent.click(screen.getByRole('button', { name: '切換個股觀察' }))
  await screen.findByRole('button', { name: '已加入觀察 · 移除' })
  const add = fetchMock.mock.calls.find(
    ([path, options]) =>
      path === '/api/v1/watchlists/list-one/items' && options.method === 'POST',
  )
  expect(add?.[1]).toEqual(
    expect.objectContaining({
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Protection': '1' },
      body: JSON.stringify({ code: '0050' }),
    }),
  )
  fireEvent.click(screen.getByRole('button', { name: '已加入觀察 · 移除' }))
  await screen.findByRole('button', { name: '加入觀察' })
  expect(
    fetchMock.mock.calls.some(
      ([path, options]) =>
        path === '/api/v1/watchlists/list-one/items/0050' &&
        options.method === 'DELETE',
    ),
  ).toBe(true)
})

it('keeps an edited note after a version conflict and prevents stale overwrites', async () => {
  show()
  const body = await screen.findByLabelText('研究內容')
  expect(body).toHaveValue('私人研究理由')
  expect(body).toHaveAccessibleName('研究內容')
  fireEvent.change(body, { target: { value: '保留我的本機編輯' } })
  fireEvent.click(screen.getByRole('button', { name: '儲存研究筆記' }))
  await screen.findByText(/其他頁面已修改這份筆記/)
  expect(body).toHaveValue('保留我的本機編輯')
  expect(screen.getByRole('button', { name: '儲存研究筆記' })).toBeDisabled()
  const save = fetchMock.mock.calls.find(
    ([path]) => path === '/api/v1/workspace/items/note-one',
  )
  expect(JSON.parse(save?.[1].body)).toMatchObject({
    version: 1,
    document: {
      body: '保留我的本機編輯',
      instrument: { market: 'TWSE', code: '0050' },
    },
  })
})

it('saves a new note and immediately clears private text on logout', async () => {
  fetchMock.mockImplementation(async (path: string, options?: RequestInit) => {
    if (path === '/api/v1/me') return json(user)
    if (path === '/api/v1/auth/logout')
      return new Response(null, { status: 204 })
    if (path === '/api/v1/watchlists') return json({ data: [] })
    if (path.includes('/workspace/items?')) return json([])
    if (path === '/api/v1/workspace/items' && options?.body)
      return json({
        ...note,
        document: JSON.parse(String(options.body)).document,
      })
    return json(study())
  })
  show()
  fireEvent.change(await screen.findByLabelText('研究內容'), {
    target: { value: '新私人內容' },
  })
  fireEvent.click(screen.getByRole('button', { name: '儲存研究筆記' }))
  await screen.findByText('研究筆記已儲存。')
  fireEvent.click(screen.getByRole('button', { name: '登出' }))
  await screen.findByRole('link', { name: '登入後繼續' })
  expect(screen.queryByDisplayValue('新私人內容')).not.toBeInTheDocument()
  expect(screen.getByText('123.4500')).toBeInTheDocument()
})

it('a private 401 clears the editor and preserves public research', async () => {
  show()
  await screen.findByLabelText('研究內容')
  fetchMock.mockResolvedValue(json({ error: { code: 'SESSION_INVALID' } }, 401))
  fireEvent.click(screen.getByRole('button', { name: '儲存研究筆記' }))
  await screen.findByRole('link', { name: '登入後繼續' })
  expect(screen.queryByDisplayValue('私人研究理由')).not.toBeInTheDocument()
  expect(screen.getByText('123.4500')).toBeInTheDocument()
})

it('personal watchlists has no demo or quote requests and creates owner lists', async () => {
  show('/watchlists')
  await screen.findByRole('heading', { name: '本人清單' })
  expect(screen.queryByText(/假資料/)).not.toBeInTheDocument()
  fireEvent.change(screen.getByLabelText('新清單名稱'), {
    target: { value: '新觀察' },
  })
  fireEvent.click(screen.getByRole('button', { name: '建立清單' }))
  await waitFor(() =>
    expect(
      fetchMock.mock.calls.some(
        ([path, options]) =>
          path === '/api/v1/watchlists' && options?.method === 'POST',
      ),
    ).toBe(true),
  )
  expect(
    fetchMock.mock.calls.every(([path]) => !path.includes('/stocks/')),
  ).toBe(true)
})
