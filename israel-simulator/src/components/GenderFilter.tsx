import { useEffect } from 'react'
import { useGame } from '../store/gameStore'
import { gnd } from '../utils/gender'

const SLASH = /[֐-׿"']\/[֐-׿]/
/** Safety net for the unified gender engine: any slash form ("חבר/ה", "שר/ה") that still reaches the screen is rendered in the player's gender.
 *  Text inside an element marked data-nogender is left alone. Runs only when the player's gender is known. */
export function GenderFilter() {
  const gender = useGame(s => s.game.career61?.gender)
  useEffect(() => {
    if (!gender) return
    const fix = (n: Node) => { if (n.nodeType === 3) { const v = n.nodeValue ?? ''; if (SLASH.test(v) && !(n.parentElement?.closest('[data-nogender]'))) { const r = gnd(v, gender); if (r !== v) n.nodeValue = r } } else if (n.nodeType === 1) { const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT); let t = w.nextNode(); while (t) { fix(t); t = w.nextNode() } } }
    fix(document.body)
    const mo = new MutationObserver(ms => { for (const m of ms) { if (m.type === 'characterData') fix(m.target); else m.addedNodes.forEach(fix) } })
    mo.observe(document.body, { childList: true, subtree: true, characterData: true })
    return () => mo.disconnect()
  }, [gender])
  return null
}
