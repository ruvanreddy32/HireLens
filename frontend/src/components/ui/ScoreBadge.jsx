/**
 * ScoreBadge — match percentage pill for job cards
 *
 * Props:
 *   score {number} 0–100
 */
export default function ScoreBadge({ score }) {
  const safeScore = Number.isFinite(Number(score)) ? Math.round(Number(score)) : 0
  const style =
    safeScore >= 85
      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
      : safeScore >= 70
      ? 'bg-blue-50 text-primary border border-blue-200'
      : safeScore >= 55
      ? 'bg-amber-50 text-amber-800 border border-amber-200'
      : 'bg-surface-container-low text-on-surface-variant'

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold shrink-0 ${style}`}
    >
      {safeScore}% Match
    </span>
  )
}
