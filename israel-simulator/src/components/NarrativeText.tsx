import { useEffect, useState } from 'react'
import { useGame } from '../store/gameStore'
import { Badge } from './ui'
import { narrate, type NarrativeContext, type NarrativeKind, type Narrated } from '../narrative'

/** Story text for an event/news item: template text offline, LLM text when enabled. Never alters the world. */
export function NarrativeText({ kind, ctx, label }: { kind: NarrativeKind; ctx: NarrativeContext; label: string }) {
  const { game } = useGame(); const [r, setR] = useState<Narrated | null>(null)
  const key = JSON.stringify(ctx)
  useEffect(() => { let on = true; setR(null); void narrate(kind, ctx, game).then(x => { if (on) setR(x) }); return () => { on = false } }, [kind, key]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!r) return null
  return <p className="text-sm leading-relaxed italic text-tx2 border-s-2 border-line ps-2" data-testid="narrative"><b className="not-italic">{label}: </b>{r.text} <Badge tone={r.source === 'llm' ? 'ok' : 'mute'} title={r.source === 'llm' ? 'נוסח על ידי מודל שפה (טקסט בלבד)' : 'נוסח מתבנית מקומית'}>{r.source === 'llm' ? 'מודל שפה' : 'תבנית'}</Badge></p>
}
