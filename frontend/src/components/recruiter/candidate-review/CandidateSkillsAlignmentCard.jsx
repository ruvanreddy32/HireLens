import Card from '../../ui/Card'

/**
 * Shared skills breakdown card displaying matched, missing, and bonus skills
 * consistently across the workstation dossier and full candidate analysis page.
 */
export default function CandidateSkillsAlignmentCard({ candidate, requiredTotal }) {
  if (!candidate) return null

  const matched = candidate.matchedSkills || []
  const missing = candidate.missingSkills || []
  const bonus = candidate.bonusSkills || []

  return (
    <Card className="border border-outline-variant/60 space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-on-surface flex items-center gap-1.5">
          <span className="material-symbols-outlined text-primary text-[18px]">checklist</span>
          <span>Skills Match</span>
        </h3>
        {typeof requiredTotal === 'number' && requiredTotal > 0 && (
          <span className="text-xs text-secondary font-semibold">
            {matched.length} / {requiredTotal} Required
          </span>
        )}
      </div>

      {/* Matched Required Skills */}
      <div className="space-y-1.5">
        <span className="text-[11px] font-bold text-emerald-700 flex items-center gap-1">
          <span className="material-symbols-outlined text-[14px]">check_circle</span>
          <span>Matched Required Skills ({matched.length})</span>
        </span>
        {matched.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {matched.map((skill) => (
              <span
                key={skill}
                className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 text-xs font-semibold border border-emerald-200"
              >
                {skill}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-xs text-on-surface-variant">No required skills matched directly.</p>
        )}
      </div>

      {/* Missing Required Skills */}
      {missing.length > 0 && (
        <div className="space-y-1.5 pt-1">
          <span className="text-[11px] font-bold text-amber-800 flex items-center gap-1">
            <span className="material-symbols-outlined text-[14px]">warning</span>
            <span>Missing Required Skills ({missing.length})</span>
          </span>
          <div className="flex flex-wrap gap-1.5">
            {missing.map((skill) => (
              <span
                key={skill}
                className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 text-xs font-semibold border border-amber-200"
              >
                {skill}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Bonus & Preferred Skills */}
      {bonus.length > 0 && (
        <div className="space-y-1.5 pt-1">
          <span className="text-[11px] font-bold text-purple-700 flex items-center gap-1">
            <span className="material-symbols-outlined text-[14px]">stars</span>
            <span>Bonus &amp; Preferred Skills ({bonus.length})</span>
          </span>
          <div className="flex flex-wrap gap-1.5">
            {bonus.map((skill) => (
              <span
                key={skill}
                className="px-2 py-0.5 rounded-md bg-purple-50 text-purple-800 text-xs font-semibold border border-purple-200"
              >
                +{skill}
              </span>
            ))}
          </div>
        </div>
      )}
    </Card>
  )
}
