import { CoalitionNegotiationScreen } from '../components/CoalitionNegotiation'
import { go } from '../utils/useRoute'

/** Phase 99: the full coalition-negotiation screen (government formation, mid-term strengthening, partner / MK requests). */
export default function Negotiation() {
  return <CoalitionNegotiationScreen onBack={() => { try { if (history.length > 1) { history.back(); return } } catch { /* sandboxed */ } go('knesset') }} />
}
