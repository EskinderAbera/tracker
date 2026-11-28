import { Activity, CalendarDays, Dumbbell, History, LayoutDashboard, Scale, Settings, TrendingUp, Trophy, type LucideIcon } from 'lucide-react'

export interface NavItem {
  to: string
  label: string
  icon: LucideIcon
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/program', label: 'Program', icon: CalendarDays },
  { to: '/workout', label: 'Workout', icon: Dumbbell },
  { to: '/history', label: 'History', icon: History },
  { to: '/progress', label: 'Progress', icon: TrendingUp },
  { to: '/body', label: 'Body & Nutrition', icon: Scale },
  { to: '/records', label: 'Records', icon: Trophy },
  { to: '/settings', label: 'Settings', icon: Settings },
]

/** Items shown directly in the mobile bottom bar; the rest live in "More". */
export const MOBILE_PRIMARY = ['/', '/program', '/workout', '/body']

export const BrandIcon = Activity
