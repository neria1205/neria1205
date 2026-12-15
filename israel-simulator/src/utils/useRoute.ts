import { useEffect, useState } from 'react'
export function useRoute(): [string, (r: string) => void] {
  const get = () => (location.hash.replace(/^#\/?/, '').split('?')[0] || 'overview')
  const [r, setR] = useState(get)
  useEffect(() => { const h = () => setR(get()); addEventListener('hashchange', h); return () => removeEventListener('hashchange', h) }, [])
  return [r, (n: string) => { location.hash = `#/${n}` }]
}
export const go = (n: string) => { location.hash = `#/${n}` }
