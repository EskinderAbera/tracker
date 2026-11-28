import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { ActiveWorkout, AppData, BodyWeightEntry, NutritionEntry, UserSettings, WorkoutProgram, WorkoutSession } from '../types'
import { clearAllData, defaultAppData, loadAppData, saveSlice, type SliceKey } from '../services/storage/storage'
import { createActiveWorkout, finalizeWorkout } from '../services/workout/session'
import { uid } from '../utils/id'

type Updater<T> = T | ((prev: T) => T)

interface AppActions {
  updateSettings: (patch: Partial<UserSettings>) => void
  setProgram: (u: Updater<WorkoutProgram>) => void
  upsertBodyWeight: (entry: Omit<BodyWeightEntry, 'id'> & { id?: string }) => void
  deleteBodyWeight: (id: string) => void
  addNutrition: (entry: Omit<NutritionEntry, 'id'>) => void
  updateNutrition: (entry: NutritionEntry) => void
  deleteNutrition: (id: string) => void
  deleteSession: (id: string) => void
  updateSession: (session: WorkoutSession) => void
  startWorkout: (dayId: string) => ActiveWorkout | null
  updateActive: (fn: (w: ActiveWorkout) => ActiveWorkout) => void
  discardWorkout: () => void
  finishWorkout: () => WorkoutSession | null
  replaceAll: (data: AppData) => void
  resetAll: () => void
}

interface AppContextValue extends AppActions {
  data: AppData
  /** Slices that failed to load or save. */
  storageIssues: string[]
}

const AppContext = createContext<AppContextValue | null>(null)

const resolve = <T,>(u: Updater<T>, prev: T): T => (typeof u === 'function' ? (u as (p: T) => T)(prev) : u)

export function AppDataProvider({ children }: { children: ReactNode }) {
  const initial = useMemo(() => loadAppData(), [])
  const [data, setData] = useState<AppData>(initial.data)
  const [storageIssues, setStorageIssues] = useState<string[]>(
    initial.corrupted.map((s) => `Stored ${s} data was unreadable and has been reset (a backup copy was kept).`),
  )
  const prev = useRef<AppData>(initial.data)

  // Persist only the slices that changed.
  useEffect(() => {
    const failed: string[] = []
    for (const key of Object.keys(data) as SliceKey[]) {
      if (data[key] !== prev.current[key] || prev.current === initial.data) {
        if (!saveSlice(key, data[key] as never)) failed.push(key)
      }
    }
    prev.current = data
    if (failed.length) setStorageIssues((s) => [...s, `Could not save ${failed.join(', ')} – browser storage may be full or disabled.`])
  }, [data, initial.data])

  // Theme
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', data.settings.theme)
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', data.settings.theme === 'light' ? '#f5f6f8' : '#0a0b0d')
  }, [data.settings.theme])

  const patch = useCallback(<K extends keyof AppData>(key: K, u: Updater<AppData[K]>) => {
    setData((d) => ({ ...d, [key]: resolve(u, d[key]) }))
  }, [])

  const dataRef = useRef(data)
  dataRef.current = data

  const actions = useMemo<AppActions>(
    () => ({
      updateSettings: (p) => patch('settings', (s) => ({ ...s, ...p })),
      setProgram: (u) => patch('program', u),
      upsertBodyWeight: (entry) =>
        patch('bodyWeights', (list) => {
          // One entry per date: replace an existing entry for the same date.
          const others = list.filter((e) => e.id !== entry.id && e.date !== entry.date)
          return [...others, { ...entry, id: entry.id ?? uid() }].sort((a, b) => a.date.localeCompare(b.date))
        }),
      deleteBodyWeight: (id) => patch('bodyWeights', (l) => l.filter((e) => e.id !== id)),
      addNutrition: (entry) => patch('nutrition', (l) => [...l, { ...entry, id: uid() }]),
      updateNutrition: (entry) => patch('nutrition', (l) => l.map((e) => (e.id === entry.id ? entry : e))),
      deleteNutrition: (id) => patch('nutrition', (l) => l.filter((e) => e.id !== id)),
      deleteSession: (id) => patch('sessions', (l) => l.filter((s) => s.id !== id)),
      updateSession: (session) => patch('sessions', (l) => l.map((s) => (s.id === session.id ? session : s))),
      startWorkout: (dayId) => {
        const d = dataRef.current
        const day = d.program.days.find((x) => x.id === dayId)
        if (!day) return null
        const w = createActiveWorkout(day, d.sessions)
        patch('activeWorkout', w)
        return w
      },
      updateActive: (fn) => patch('activeWorkout', (w) => (w ? fn(w) : w)),
      discardWorkout: () => patch('activeWorkout', null),
      finishWorkout: () => {
        const active = dataRef.current.activeWorkout
        if (!active) return null
        const session = finalizeWorkout(active)
        setData((d) => ({
          ...d,
          activeWorkout: null,
          sessions: [...d.sessions.filter((s) => s.id !== session.id), session].sort((a, b) => a.startedAt - b.startedAt),
        }))
        return session
      },
      replaceAll: (next) => setData(next),
      resetAll: () => {
        clearAllData()
        setData(defaultAppData())
      },
    }),
    [patch],
  )

  const value = useMemo(() => ({ data, storageIssues, ...actions }), [data, storageIssues, actions])
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useAppData(): AppContextValue {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useAppData must be used inside AppDataProvider')
  return ctx
}
