/** Real Israeli news sites and channels, grouped by their commonly perceived editorial orientation.
 *  The grouping is a rough, subjective, general impression – not a factual claim and not a rating (verified: false).
 *  Only well-known public home pages; the game itself never contacts them. */
export type Orientation = 'right' | 'center' | 'left' | 'none'
export interface RealOutlet { /** stable id used by the engine (saves, interviews) */ id: string; /** simulated exposure 0-100: a tuning assumption, not a measured rating (verified:false) */ reach: number; name: string; url: string; kind: 'site' | 'channel' | 'paper'; orientation: Orientation; note?: string }
export const ORIENTATION_LABEL: Record<Orientation, string> = { right: 'ימין', center: 'מרכז', left: 'שמאל', none: 'לא מזוהה' }
export const REAL_OUTLETS: RealOutlet[] = [
  { id: 'r-c14', reach: 74, name: 'ערוץ 14', url: 'https://www.c14.co.il', kind: 'channel', orientation: 'right' },
  { id: 'r-israelhayom', reach: 71, name: 'ישראל היום', url: 'https://www.israelhayom.co.il', kind: 'paper', orientation: 'right' },
  { id: 'r-inn', reach: 52, name: 'ערוץ 7', url: 'https://www.inn.co.il', kind: 'site', orientation: 'right' },
  { id: 'r-kipa', reach: 40, name: 'כיפה', url: 'https://www.kipa.co.il', kind: 'site', orientation: 'right' },
  { id: 'r-jpost', reach: 38, name: 'The Jerusalem Post', url: 'https://www.jpost.com', kind: 'paper', orientation: 'right', note: 'אנגלית' },
  { id: 'r-maariv', reach: 62, name: 'מעריב', url: 'https://www.maariv.co.il', kind: 'paper', orientation: 'right' },
  { id: 'r-ynet', reach: 89, name: 'ynet', url: 'https://www.ynet.co.il', kind: 'site', orientation: 'center' },
  { id: 'r-n12', reach: 92, name: 'חדשות 12', url: 'https://www.n12.co.il', kind: 'channel', orientation: 'center' },
  { id: 'r-ch13', reach: 85, name: 'חדשות 13', url: 'https://13tv.co.il', kind: 'channel', orientation: 'center' },
  { id: 'r-kan', reach: 68, name: 'כאן 11', url: 'https://www.kan.org.il', kind: 'channel', orientation: 'center', note: 'תאגיד השידור הציבורי' },
  { id: 'r-walla', reach: 80, name: 'וואלה! חדשות', url: 'https://news.walla.co.il', kind: 'site', orientation: 'center' },
  { id: 'r-toi', reach: 42, name: 'The Times of Israel', url: 'https://www.timesofisrael.com', kind: 'site', orientation: 'center', note: 'אנגלית' },
  { id: 'r-haaretz', reach: 54, name: 'הארץ', url: 'https://www.haaretz.co.il', kind: 'paper', orientation: 'left' },
  { id: 'r-mekomit', reach: 36, name: 'שיחה מקומית', url: 'https://www.mekomit.co.il', kind: 'site', orientation: 'left' },
  { id: 'r-haokets', reach: 33, name: 'העוקץ', url: 'https://www.haokets.org', kind: 'site', orientation: 'left' },
  { id: 'r-972', reach: 35, name: '+972 Magazine', url: 'https://www.972mag.com', kind: 'site', orientation: 'left', note: 'אנגלית' },
  { id: 'r-globes', reach: 58, name: 'גלובס', url: 'https://www.globes.co.il', kind: 'paper', orientation: 'none', note: 'כלכלה ועסקים' },
  { id: 'r-calcalist', reach: 60, name: 'כלכליסט', url: 'https://www.calcalist.co.il', kind: 'paper', orientation: 'none', note: 'כלכלה ועסקים' },
  { id: 'r-themarker', reach: 55, name: 'TheMarker', url: 'https://www.themarker.com', kind: 'paper', orientation: 'none', note: 'כלכלה ועסקים' },
  { id: 'r-i24', reach: 45, name: 'i24NEWS', url: 'https://www.i24news.tv', kind: 'channel', orientation: 'none', note: 'ערוץ חדשות בינלאומי' },
]
