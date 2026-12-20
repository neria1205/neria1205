import { BarChart3, Map as MapIcon, CalendarDays, Newspaper as News61, Wrench, Handshake, House, ScrollText, Building2, Flag, Gavel, Globe2, History, Landmark, Newspaper, Settings, Users, Vote, Zap } from 'lucide-react'
import type { ComponentType } from 'react'

export interface NavItem { id: string; label: string; icon: ComponentType<{ size?: number }>; primary?: boolean }
export const NAV: NavItem[] = [
  { id: 'home', label: 'מסך הבית', icon: House },
  { id: 'director', label: 'החודש', icon: CalendarDays, primary: true },
  { id: 'overview', label: 'סקירה', icon: Landmark },
  { id: 'knesset', label: 'כנסת', icon: Building2, primary: true },
  { id: 'government', label: 'ממשלה', icon: Gavel, primary: true },
  { id: 'parties', label: 'מפלגות וח"כים', icon: Flag, primary: true },
  { id: 'politics', label: 'פוליטיקה ועלילות', icon: Zap, primary: true },
  { id: 'legislation', label: 'חקיקה וועדות', icon: ScrollText },
  { id: 'elections', label: 'בחירות', icon: Vote },
  { id: 'politicians', label: 'פוליטיקאים', icon: Users },
  { id: 'nation', label: 'כלכלה וביטחון', icon: Globe2 },
  { id: 'media', label: 'מדיה', icon: Newspaper },
  { id: 'history', label: 'היסטוריה', icon: History },
  { id: 'architect', label: 'כלי במאי (ארכיטקט ופקודות)', icon: Wrench },
  { id: 'settings', label: 'שמירות והגדרות', icon: Settings },
]
export const ABOUT_ICON = Globe2

/** Career-mode shell (spec 16 Part C): a short bottom bar; everything else lives behind "עוד". */
export const NAV61: NavItem[] = [
  { id: 'month', label: 'החודש שלי', icon: CalendarDays, primary: true },
  { id: 'm-outside', label: 'קשרים', icon: Handshake, primary: true },
  { id: 'news', label: 'חדשות', icon: News61, primary: true },
  { id: 'map', label: 'מפה', icon: MapIcon, primary: true },
  { id: 'government', label: 'הממשלה', icon: Gavel },
  { id: 'knesset', label: 'הכנסת (מליאה ורשימה)', icon: Building2 },
  { id: 'm-party', label: 'המפלגה', icon: Flag },
  { id: 'parties', label: 'מפלגות וח"כים', icon: Users },
  { id: 'state', label: 'מצב המדינה', icon: BarChart3 },
]
