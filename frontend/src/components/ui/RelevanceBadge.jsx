/**
 * RelevanceBadge — qualitative pre-apply job relevance indicator driven by backend data.
 */
export default function RelevanceBadge({ relevance, className = '' }) {
  if (!relevance) return null

  const tier = typeof relevance === 'string' ? relevance : relevance.tier
  const label =
    typeof relevance === 'object' && relevance.label
      ? relevance.label
      : tier === 'HIGHLY_RELEVANT'
      ? 'Highly Relevant'
      : tier === 'RELEVANT'
      ? 'Relevant'
      : null

  if (!label) return null

  const isHighly = tier === 'HIGHLY_RELEVANT' || label === 'Highly Relevant'
  const matched =
    typeof relevance === 'object' && typeof relevance.matchedCount === 'number'
      ? `${relevance.matchedCount} of ${relevance.totalRequired} required skills matched`
      : null

  return (
    <span
      title={matched || label}
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold shrink-0 border ${
        isHighly
          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
          : 'bg-blue-50 text-primary border-blue-200'
      } ${className}`}
    >
      <span
        className="material-symbols-outlined text-[13px]"
        style={{ fontVariationSettings: "'FILL' 1" }}
      >
        {isHighly ? 'auto_awesome' : 'check_circle'}
      </span>
      <span>{label}</span>
    </span>
  )
}
