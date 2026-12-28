import { Badge } from '@/components/ui/badge';

export type Tone = 'success' | 'info' | 'progress' | 'warning' | 'danger' | 'neutral';

const TONES: Record<Tone, string> = {
  success: 'tone-success', info: 'tone-info', progress: 'tone-progress', warning: 'tone-warning', danger: 'tone-danger', neutral: 'tone-neutral'
};
// One word has one colour in the whole admin.
const WORDS: Record<Tone, string[]> = {
  success: ['delivered', 'paid', 'success', 'succeeded', 'captured', 'completed', 'active', 'published', 'in stock', 'normal'],
  info: ['confirmed', 'authorized', 'scheduled'],
  progress: ['preparing', 'out for delivery', 'processing', 'in transit'],
  warning: ['pending', 'low stock', 'refund pending', 'partially refunded'],
  danger: ['cancelled', 'canceled', 'failed', 'rejected', 'out of stock', 'declined'],
  neutral: ['draft', 'inactive', 'refunded', 'ended', 'disabled', 'expired']
};
const toneOf = (word: string): Tone => (Object.keys(WORDS) as Tone[]).find((tone) => WORDS[tone].includes(word)) || 'neutral';

/** A status in words, with the colour that belongs to its meaning. `tone` only when the word alone does not tell it. */
export function StatusBadge({ children, tone }: { children: string; tone?: Tone }) {
  const words = children.replace(/_/g, ' ').trim();
  return <Badge className={TONES[tone || toneOf(words.toLowerCase())]}>{words.charAt(0).toUpperCase() + words.slice(1)}</Badge>;
}
