import { canSpeak, speak } from '../lib/speech';
import { Icon } from './Icon';

/** Small button that pronounces an English word or sentence. Hidden when speech is unavailable. */
export function SpeakButton({ text, slow, size = 'sm', label }: { text: string; slow?: boolean; size?: 'sm' | 'lg'; label?: string }) {
  if (!canSpeak()) return null;
  return (
    <button
      type="button"
      className={`icon-btn speak-btn ${size === 'lg' ? 'lg' : ''}`}
      onClick={(e) => {
        e.stopPropagation();
        speak(text, slow ? 0.6 : 0.85);
      }}
      aria-label={label ?? `השמעה: ${text}`}
      title="השמעה"
    >
      <Icon name="volume" size={size === 'lg' ? 22 : 16} />
    </button>
  );
}
