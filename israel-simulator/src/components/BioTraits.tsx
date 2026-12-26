import { Award, Briefcase, Radio, Scale, ShieldCheck, Sparkles, MapPin, Zap, type LucideIcon } from 'lucide-react'
import type { BioTrait } from '../types'
import { traitDef, bioHints } from '../engine/biographyTraits'
import { useGame } from '../store/gameStore'

const ICON: Record<string, LucideIcon> = { ShieldCheck, Zap, Award, Briefcase, Scale, Radio, MapPin }
const PILL = { buff: 'bg-emerald-500/20 text-emerald-200 border-emerald-500/50', special: 'bg-sky-500/20 text-sky-200 border-sky-500/50', tradeoff: 'bg-amber-500/20 text-amber-200 border-amber-500/50' } as const

/** One row per detected trait: icon, label and semantic impact pills (emerald buff, sky special, amber trade-off). */
export function TraitRows({ traits, testid = 'bio-traits' }: { traits: BioTrait[]; testid?: string }) {
  return (
    <ul className="grid gap-2" data-testid={testid}>
      {traits.map(t => { const d = traitDef(t.id); const Ic = ICON[d?.icon ?? 'Award'] ?? Award
        return (
          <li key={t.id} className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-sm" data-testid="bio-trait" data-trait={t.id}>
            <Ic size={16} strokeWidth={1.75} className="text-tx2 shrink-0" aria-hidden /><span className="font-semibold">{t.label}</span>
            {d?.pills.map(p => <span key={p.t} className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-bold whitespace-nowrap ${PILL[p.k]}`}>{p.t}</span>)}
          </li>) })}
    </ul>)
}

/** The "השפעות שזוהו מהביוגרפיה" panel inside the new-career form. */
export function BioPreview({ traits }: { traits: BioTrait[] }) {
  return (
    <div className="rounded-xl border border-line bg-black/20 p-3 grid gap-2" data-testid="bio-preview" aria-live="polite">
      <div className="flex items-center gap-1.5 text-sm font-bold text-sky-300"><Sparkles size={16} strokeWidth={1.75} aria-hidden />השפעות שזוהו מהביוגרפיה</div>
      {traits.length ? <TraitRows traits={traits} testid="bio-preview-list" /> : <p className="text-[12px] text-tx2" data-testid="bio-preview-hint">כתבו כמה מילים על הרקע שלכם כדי לראות איך העולם יגיב אליכם</p>}
    </div>)
}

/** Small pills on an action card when a biography trait boosts or challenges it. Renders nothing otherwise. */
export function BioHintPills({ ctx }: { ctx: { topic?: string; tone?: string; kind?: 'speech' | 'field' | 'committee' } }) {
  const g = useGame(s => s.game); const hints = bioHints(g, ctx)
  if (!hints.length) return null
  return <div className="flex flex-wrap gap-1.5" data-testid="bio-hints">{hints.map(h => <span key={h.t} className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-bold ${h.tone === 'buff' ? PILL.buff : PILL.tradeoff}`}>{h.t}</span>)}</div>
}
