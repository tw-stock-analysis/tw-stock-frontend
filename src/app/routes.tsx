import { InstrumentsPage, loadInstruments } from '../pages/InstrumentsPage'
import { FactorPage } from '../pages/FactorPage'
import { BacktestPage } from '../pages/BacktestPage'
import { WorkspacePage } from '../pages/WorkspacePage'
import type { RouteObject } from 'react-router-dom'
import { HomePage } from '../pages/HomePage'
import { NotFoundPage } from '../pages/NotFoundPage'
import { PersonalWatchlistsPage } from '../pages/PersonalWatchlistsPage'
import { loadCompanyStudy } from '../services/companyStudy'
import { ComparisonSelectionProvider } from '../components/ComparisonSelection'
import { StockAnalysisPage } from '../pages/StockAnalysisPage'
import { AdvancedResearchPage } from '../pages/AdvancedResearchPage'
import { loadAdvancedResearch } from '../services/advanced'
import { loadStockAnalysis } from '../services/analysis'
import { StockSearchPage } from '../pages/StockSearchPage'
import { TradingCatalogPage } from '../pages/TradingCatalogPage'
import { TradingDatasetPage } from '../pages/TradingDatasetPage'
import { TradingErrorPage } from '../pages/TradingErrorPage'
import { loadCatalog, loadDataset } from '../services/twse'
import { loadStocks } from '../services/stocks'
import { WatchlistPage } from '../pages/WatchlistPage'
import { App } from './App'
import { AuthProvider, RequireAuth } from '../features/auth/AuthProvider'
import { LoginPage } from '../pages/LoginPage'
import { RegisterPage } from '../pages/RegisterPage'
import { SessionsPage } from '../pages/SessionsPage'
import { ScreenerPage } from '../pages/ScreenerPage'
import { ComparisonPage } from '../pages/ComparisonPage'
import { MarketOverviewPage } from '../pages/MarketOverviewPage'
import { CalendarPage } from '../pages/CalendarPage'
import { RisksPage } from '../pages/RisksPage'
import { loadCalendar, loadRisks } from '../services/notices'
import {
  loadScreener,
  loadComparison,
  loadOverview,
} from '../services/research'

const loadIdentityRoute = async () => {
  const module = await import('../pages/SecurityIdentityPage')
  return {
    Component: module.SecurityIdentityPage,
    loader: module.loadSecurityIdentity,
  }
}

export const routes: RouteObject[] = [
  {
    path: '/',
    element: (
      <AuthProvider>
        <ComparisonSelectionProvider>
          <App />
        </ComparisonSelectionProvider>
      </AuthProvider>
    ),
    hydrateFallbackElement: (
      <p className="page page-heading" role="status">
        正在載入頁面…
      </p>
    ),
    children: [
      {
        path: 'research/market-screen',
        lazy: async () => ({
          Component: (await import('../pages/MarketScreenPage'))
            .MarketScreenPage,
        }),
      },
      {
        path: 'research/portfolio-backtest',
        lazy: async () => ({
          Component: (await import('../pages/PortfolioBacktestPage'))
            .PortfolioBacktestPage,
        }),
      },
      {
        path: 'research/security-identity',
        lazy: loadIdentityRoute,
      },
      {
        path: 'research/security-identity/:securityId',
        lazy: loadIdentityRoute,
      },
      {
        path: 'instruments',
        element: <InstrumentsPage />,
        loader: loadInstruments,
        errorElement: <TradingErrorPage />,
      },
      {
        path: 'instruments/:market/:code',
        element: <InstrumentsPage />,
        loader: loadInstruments,
        errorElement: <TradingErrorPage />,
      },
      {
        path: 'instruments/:market/:code/history',
        element: <StockAnalysisPage />,
        loader: loadStockAnalysis,
        errorElement: <TradingErrorPage />,
      },
      {
        path: 'instruments/:market/:code/research/:topic',
        element: <AdvancedResearchPage />,
        loader: loadAdvancedResearch,
        errorElement: <TradingErrorPage />,
      },
      {
        path: 'learn',
        lazy: async () => ({
          Component: (await import('../pages/LearnPage')).LearnPage,
        }),
      },
      { path: 'research/factors', element: <FactorPage /> },
      { path: 'research/backtest', element: <BacktestPage /> },
      {
        path: 'research',
        lazy: async () => ({
          Component: (await import('../pages/ResearchHubPage')).ResearchHubPage,
        }),
      },
      {
        path: 'research/screener',
        element: <ScreenerPage />,
        loader: loadScreener,
        errorElement: <TradingErrorPage />,
      },
      {
        path: 'research/compare',
        element: <ComparisonPage />,
        loader: loadComparison,
        errorElement: <TradingErrorPage />,
      },
      {
        path: 'research/overview',
        element: <MarketOverviewPage />,
        loader: loadOverview,
        errorElement: <TradingErrorPage />,
      },
      { path: 'login', element: <LoginPage /> },
      { path: 'register', element: <RegisterPage /> },
      {
        path: 'research/calendar',
        element: <CalendarPage />,
        loader: loadCalendar,
        errorElement: <TradingErrorPage />,
      },
      {
        path: 'research/risks',
        element: <RisksPage />,
        loader: loadRisks,
        errorElement: <TradingErrorPage />,
      },
      {
        element: <RequireAuth />,
        children: [
          { path: 'watchlists', element: <PersonalWatchlistsPage /> },
          {
            path: 'practice',
            lazy: async () => ({
              Component: (await import('../pages/PracticePage')).PracticePage,
            }),
          },
          { path: 'account/sessions', element: <SessionsPage /> },
          { path: 'workspace', element: <WorkspacePage key="workspace" /> },
          {
            path: 'portfolio',
            element: <WorkspacePage key="portfolio" portfoliosOnly />,
          },
        ],
      },
      {
        index: true,
        element: <HomePage />,
        loader: (args) =>
          loadDataset({ ...args, params: { datasetId: 'market-indices' } }),
        errorElement: <TradingErrorPage />,
      },
      {
        path: 'stocks',
        element: <StockSearchPage />,
        loader: loadStocks,
        errorElement: <TradingErrorPage />,
      },
      {
        path: 'market',
        element: <TradingCatalogPage />,
        loader: loadCatalog,
        errorElement: <TradingErrorPage />,
      },
      {
        path: 'market/:datasetId',
        element: <TradingDatasetPage />,
        loader: loadDataset,
        errorElement: <TradingErrorPage />,
      },
      {
        path: 'stocks/:code/research/:topic',
        element: <AdvancedResearchPage />,
        loader: loadAdvancedResearch,
        errorElement: <TradingErrorPage />,
      },
      {
        path: 'stocks/:code/history',
        element: <StockAnalysisPage />,
        loader: loadStockAnalysis,
        errorElement: <TradingErrorPage />,
      },
      {
        path: 'stocks/:code',
        lazy: async () => ({
          Component: (await import('../pages/CompanyResearchPage'))
            .CompanyResearchPage,
          loader: loadCompanyStudy,
        }),
        errorElement: <TradingErrorPage />,
      },
      { path: 'watchlists/demo', element: <WatchlistPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]
