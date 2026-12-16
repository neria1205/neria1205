import { CalendarDays, Newspaper as News61, UserRound, Wrench, House, BookOpen, ScrollText, BarChart3, Building2, Flag, Gavel, Globe2, History, Landmark, Newspaper, Scale, Settings, Shield, Swords, Users, Vote, Zap } from 'lucide-react'
import type { ComponentType } from 'react'

export interface NavItem { id: string; label: string; icon: ComponentType<{ size?: number }>; primary?: boolean }
export const NAV: NavItem[] = [
  { id: 'home', label: 'מסך הבית', icon: House },
  { id: 'overview', label: 'סקירה', icon: Landmark, primary: true },
  { id: 'knesset', label: 'כנסת', icon: Building2, primary: true },
  { id: 'government', label: 'ממשלה', icon: Gavel, primary: true },
  { id: 'parties', label: 'מפלגות', icon: Flag, primary: true },
  { id: 'politics', label: 'פוליטיקה', icon: Zap, primary: true },
  { id: 'career', label: 'קריירה', icon: Users },
  { id: 'legislation', label: 'חקיקה וועדות', icon: ScrollText },
  { id: 'storylines', label: 'עלילות', icon: BookOpen },
  { id: 'elections', label: 'בחירות', icon: Vote },
  { id: 'coalition', label: 'קואליציה', icon: Scale },
  { id: 'opposition', label: 'אופוזיציה', icon: Swords },
  { id: 'politicians', label: 'פוליטיקאים', icon: Users },
  { id: 'economy', label: 'כלכלה', icon: BarChart3 },
  { id: 'security', label: 'ביטחון', icon: Shield },
  { id: 'nation', label: 'מערכות לאומיות', icon: Globe2 },
  { id: 'media', label: 'מדיה', icon: Newspaper },
  { id: 'history', label: 'היסטוריה', icon: History },
  { id: 'architect', label: 'ארכיטקט', icon: Wrench },
  { id: 'commands', label: 'פקודות כל-יכול', icon: Zap },
  { id: 'settings', label: 'שמירות והגדרות', icon: Settings },
]
export const ABOUT_ICON = Globe2

/** Career-mode shell (spec 16 Part C): a short bottom bar; everything else lives behind "עוד". */
export const NAV61: NavItem[] = [
  { id: 'month', label: 'החודש שלי', icon: CalendarDays, primary: true },
  { id: 'people', label: 'אנשים', icon: UserRound, primary: true },
  { id: 'knesset', label: 'כנסת', icon: Building2, primary: true },
  { id: 'parties', label: 'מפלגה', icon: Flag, primary: true },
  { id: 'news', label: 'חדשות', icon: News61, primary: true },
]
