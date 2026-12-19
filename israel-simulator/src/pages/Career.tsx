import { useEffect } from 'react'
import { go } from '../utils/useRoute'
import { useGame } from '../store/gameStore'

/** The legacy weekly career page is gone (schema 13 converts such saves to the monthly career). The route stays as an alias for old links. */
export default function Career() {
  const { game: g } = useGame()
  useEffect(() => { go(g.career61 ? 'month' : 'home') }, [g.career61])
  return null
}
