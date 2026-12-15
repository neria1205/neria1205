import { BarChart3, Building2, Flag, Gavel, Globe2, History, Landmark, Newspaper, Scale, Settings, Shield, Swords, Users, Vote, Zap } from 'lucide-react'
import type { ComponentType } from 'react'

export interface NavItem { id: string; label: string; icon: ComponentType<{ size?: number }>; primary?: boolean }
export const NAV: NavItem[] = [
  { id: 'overview', label: 'סקירה', icon: Landmark, primary: true },
  { id: 'elections', label: 'בחירות', icon: Vote, primary: true },
  { id: 'knesset', label: 'הכנסת', icon: Building2 },
  { id: 'government', label: 'ממשלה', icon: Gavel, primary: true },
  { id: 'parties', label: 'מפלגות', icon: Flag },
  { id: 'politicians', label: 'פוליטיקאים', icon: Users },
  { id: 'coalition', label: 'קואליציה', icon: Scale, primary: true },
  { id: 'opposition', label: 'אופוזיציה', icon: Swords },
  { id: 'economy', label: 'כלכלה', icon: BarChart3 },
  { id: 'security', label: 'ביטחון', icon: Shield },
  { id: 'media', label: 'מדיה', icon: Newspaper },
  { id: 'history', label: 'היסטוריה', icon: History },
  { id: 'commands', label: 'פקודות כל-יכול', icon: Zap },
  { id: 'settings', label: 'שמירות והגדרות', icon: Settings },
]
export const ABOUT_ICON = Globe2
