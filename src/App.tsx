import { lazy, Suspense } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppDataProvider } from './hooks/useAppData'
import { FeedbackProvider } from './components/common/Feedback'
import { AppLayout } from './components/layout/AppLayout'

const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })))
const ProgramPage = lazy(() => import('./pages/ProgramPage').then((m) => ({ default: m.ProgramPage })))
const ActiveWorkoutPage = lazy(() => import('./pages/ActiveWorkoutPage').then((m) => ({ default: m.ActiveWorkoutPage })))
const HistoryPage = lazy(() => import('./pages/HistoryPage').then((m) => ({ default: m.HistoryPage })))
const ProgressPage = lazy(() => import('./pages/ProgressPage').then((m) => ({ default: m.ProgressPage })))
const BodyPage = lazy(() => import('./pages/BodyPage').then((m) => ({ default: m.BodyPage })))
const RecordsPage = lazy(() => import('./pages/RecordsPage').then((m) => ({ default: m.RecordsPage })))
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })))

function PageLoader() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-line border-t-accent" />
    </div>
  )
}

// HashRouter keeps deep links working on static hosts (GitHub Pages) without rewrites.
export default function App() {
  return (
    <AppDataProvider>
      <FeedbackProvider>
        <HashRouter>
          <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route element={<AppLayout />}>
              <Route index element={<DashboardPage />} />
              <Route path="program" element={<ProgramPage />} />
              <Route path="workout" element={<ActiveWorkoutPage />} />
              <Route path="history" element={<HistoryPage />} />
              <Route path="progress" element={<ProgressPage />} />
              <Route path="progress/:key" element={<ProgressPage />} />
              <Route path="body" element={<BodyPage />} />
              <Route path="records" element={<RecordsPage />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
          </Suspense>
        </HashRouter>
      </FeedbackProvider>
    </AppDataProvider>
  )
}
