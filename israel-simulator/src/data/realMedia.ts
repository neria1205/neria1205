/** Real Israeli news sites and channels, grouped by their commonly perceived editorial orientation.
 *  The grouping is a rough, subjective, general impression – not a factual claim and not a rating (verified: false).
 *  Only well-known public home pages; the game itself never contacts them. */
export type Orientation = 'right' | 'center' | 'left' | 'none'
export interface RealOutlet { name: string; url: string; kind: 'site' | 'channel' | 'paper'; orientation: Orientation; note?: string }
export const ORIENTATION_LABEL: Record<Orientation, string> = { right: 'ימין', center: 'מרכז', left: 'שמאל', none: 'לא מזוהה' }
export const REAL_OUTLETS: RealOutlet[] = [
  { name: 'ערוץ 14', url: 'https://www.c14.co.il', kind: 'channel', orientation: 'right' },
  { name: 'ישראל היום', url: 'https://www.israelhayom.co.il', kind: 'paper', orientation: 'right' },
  { name: 'ערוץ 7', url: 'https://www.inn.co.il', kind: 'site', orientation: 'right' },
  { name: 'כיפה', url: 'https://www.kipa.co.il', kind: 'site', orientation: 'right' },
  { name: 'The Jerusalem Post', url: 'https://www.jpost.com', kind: 'paper', orientation: 'right', note: 'אנגלית' },
  { name: 'מעריב', url: 'https://www.maariv.co.il', kind: 'paper', orientation: 'right' },
  { name: 'ynet', url: 'https://www.ynet.co.il', kind: 'site', orientation: 'center' },
  { name: 'חדשות 12 (N12)', url: 'https://www.n12.co.il', kind: 'channel', orientation: 'center' },
  { name: 'חדשות 13', url: 'https://13tv.co.il', kind: 'channel', orientation: 'center' },
  { name: 'כאן חדשות', url: 'https://www.kan.org.il', kind: 'channel', orientation: 'center', note: 'תאגיד השידור הציבורי' },
  { name: 'וואלה! חדשות', url: 'https://news.walla.co.il', kind: 'site', orientation: 'center' },
  { name: 'The Times of Israel', url: 'https://www.timesofisrael.com', kind: 'site', orientation: 'center', note: 'אנגלית' },
  { name: 'הארץ', url: 'https://www.haaretz.co.il', kind: 'paper', orientation: 'left' },
  { name: 'שיחה מקומית', url: 'https://www.mekomit.co.il', kind: 'site', orientation: 'left' },
  { name: 'העוקץ', url: 'https://www.haokets.org', kind: 'site', orientation: 'left' },
  { name: '+972 Magazine', url: 'https://www.972mag.com', kind: 'site', orientation: 'left', note: 'אנגלית' },
  { name: 'גלובס', url: 'https://www.globes.co.il', kind: 'paper', orientation: 'none', note: 'כלכלה ועסקים' },
  { name: 'כלכליסט', url: 'https://www.calcalist.co.il', kind: 'paper', orientation: 'none', note: 'כלכלה ועסקים' },
  { name: 'TheMarker', url: 'https://www.themarker.com', kind: 'paper', orientation: 'none', note: 'כלכלה ועסקים' },
  { name: 'i24NEWS', url: 'https://www.i24news.tv', kind: 'channel', orientation: 'none', note: 'ערוץ חדשות בינלאומי' },
]
