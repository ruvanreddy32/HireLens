import Card from '../../ui/Card'

/**
 * Unified GitHub & Code Verification card replacing separate redundant
 * GitHub Verification and Code/Links cards across Workstation and Full Analysis views.
 */
export default function CandidateVerificationCard({ candidate }) {
  if (!candidate) return null

  const ghTelemetry =
    candidate.github_telemetry ||
    candidate.githubProfile ||
    candidate.parsedInfo?.github_telemetry ||
    candidate.proofOfWorkDetails?.githubTelemetry

  const ghVerification =
    candidate.proofOfWorkDetails?.githubVerification ||
    candidate.parsedInfo?.evaluation?.pillar_details?.proof_of_work?.evidence?.github_verification

  const isGhVerified = Boolean(ghTelemetry?.verified)
  const codeScore = candidate.pillarScores?.proof_of_work ?? 0
  const pow = candidate.proofOfWorkDetails || {}
  const verifiedLinks = pow.verifiedLinks || []
  const hackathonWins = pow.hackathonWins || []

  return (
    <Card className="border border-outline-variant/60 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <span
            className={`material-symbols-outlined text-[20px] ${
              isGhVerified ? 'text-emerald-600' : 'text-secondary'
            }`}
            style={{ fontVariationSettings: "'FILL' 1" }}
          >
            {isGhVerified ? 'verified_user' : 'code'}
          </span>
          <h3 className="text-sm font-bold text-on-surface">
            GitHub &amp; Project Verification
          </h3>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
            Code Score: {codeScore}%
          </span>
          {isGhVerified ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
              <span className="material-symbols-outlined text-[13px]">lock</span>
              GitHub Verified
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-semibold bg-surface-container text-secondary border border-outline-variant/60">
              Resume Only (Unverified)
            </span>
          )}
        </div>
      </div>

      {/* Sub-Scores Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
        <div className="bg-surface-container-low p-2 rounded-lg border border-outline-variant/40">
          <span className="text-[10px] text-on-surface-variant block font-medium">Code Repos</span>
          <span className="text-sm font-bold text-on-surface">{pow.codeRepos ?? 0}%</span>
        </div>
        <div className="bg-surface-container-low p-2 rounded-lg border border-outline-variant/40">
          <span className="text-[10px] text-on-surface-variant block font-medium">Live Apps</span>
          <span className="text-sm font-bold text-on-surface">{pow.liveDeployments ?? 0}%</span>
        </div>
        <div className="bg-surface-container-low p-2 rounded-lg border border-outline-variant/40">
          <span className="text-[10px] text-on-surface-variant block font-medium">Coding Profiles</span>
          <span className="text-sm font-bold text-on-surface">{pow.problemSolving ?? 0}%</span>
        </div>
        <div className="bg-surface-container-low p-2 rounded-lg border border-outline-variant/40">
          <span className="text-[10px] text-on-surface-variant block font-medium">Competitions</span>
          <span className="text-sm font-bold text-on-surface">{pow.hackathons ?? 0}%</span>
        </div>
      </div>

      {/* GitHub Account & Project Ownership Audit */}
      {isGhVerified ? (
        <div className="space-y-3 pt-1">
          <div className="flex items-center justify-between p-3 rounded-xl bg-surface-container-low border border-outline-variant/50 flex-wrap gap-2">
            <div className="flex items-center gap-3">
              {ghTelemetry.avatar_url ? (
                <img
                  src={ghTelemetry.avatar_url}
                  alt={ghTelemetry.github_username}
                  className="w-10 h-10 rounded-xl border border-outline-variant/60 object-cover"
                />
              ) : (
                <div className="w-10 h-10 rounded-xl bg-surface-container flex items-center justify-center font-bold text-secondary">
                  GH
                </div>
              )}
              <div>
                <a
                  href={ghTelemetry.profile_url || `https://github.com/${ghTelemetry.github_username}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-bold text-primary hover:underline inline-flex items-center gap-1"
                >
                  @{ghTelemetry.github_username}
                  <span className="material-symbols-outlined text-[12px]">open_in_new</span>
                </a>
                <p className="text-[11px] text-secondary">
                  Original repositories ({ghTelemetry.repos?.length || ghTelemetry.repoNames?.length || 0} non-forks)
                </p>
              </div>
            </div>

            {ghTelemetry.synced_at && (
              <span className="text-[10px] text-on-surface-variant font-medium">
                Synced: {new Date(ghTelemetry.synced_at).toLocaleDateString()}
              </span>
            )}
          </div>

          {/* Primary Authored Languages */}
          {Array.isArray(ghTelemetry.languages) && ghTelemetry.languages.length > 0 && (
            <div className="space-y-1">
              <span className="text-[10px] font-bold text-secondary uppercase tracking-wider block">
                Verified Languages:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {ghTelemetry.languages.map((lang) => (
                  <span
                    key={lang}
                    className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-surface-container text-on-surface border border-outline-variant/50"
                  >
                    {lang}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Project Verification Audit Breakdown */}
          {ghVerification && (
            <div className="pt-2 border-t border-outline-variant/40 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-on-surface">Project Ownership Check</span>
                <span className="text-[11px] font-semibold text-secondary">
                  Average: {ghVerification.average_score}% across {ghVerification.project_count} project(s)
                </span>
              </div>

              {Array.isArray(ghVerification.verified_projects) && ghVerification.verified_projects.length > 0 && (
                <div className="space-y-1">
                  {ghVerification.verified_projects.map((proj, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-2 rounded-lg bg-emerald-50/70 border border-emerald-200/80 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="material-symbols-outlined text-emerald-600 text-[16px] shrink-0"
                          style={{ fontVariationSettings: "'FILL' 1" }}
                        >
                          check_circle
                        </span>
                        <span className="font-semibold text-emerald-900 truncate">{proj}</span>
                      </div>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 shrink-0">
                        GitHub Verified
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {Array.isArray(ghVerification.unverified_projects) && ghVerification.unverified_projects.length > 0 && (
                <div className="space-y-1">
                  {ghVerification.unverified_projects.map((proj, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-2 rounded-lg bg-surface-container-low border border-outline-variant/50 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="material-symbols-outlined text-outline text-[16px] shrink-0">
                          help_outline
                        </span>
                        <span className="font-medium text-secondary truncate">{proj}</span>
                      </div>
                      <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-surface-container text-on-surface-variant shrink-0">
                        Resume Only (Unverified)
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {Array.isArray(ghVerification.impersonated_projects) && ghVerification.impersonated_projects.length > 0 && (
                <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-900 space-y-1">
                  <div className="flex items-center gap-1.5 font-bold text-red-800">
                    <span className="material-symbols-outlined text-[16px]">warning</span>
                    <span>Author Mismatch Detected:</span>
                  </div>
                  <p className="text-[11px] text-red-700">
                    Resume cited project repositories belonging to other GitHub accounts. These were excluded from scoring.
                  </p>
                  <ul className="list-disc list-inside text-[10px] text-red-800 font-mono">
                    {ghVerification.impersonated_projects.map((imp, idx) => (
                      <li key={idx} className="truncate">{imp}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="p-3 rounded-xl bg-surface-container-low border border-outline-variant/40 text-xs text-secondary space-y-1">
          <p className="font-medium text-on-surface">Candidate has not connected GitHub.</p>
          <p className="text-[11px] text-on-surface-variant">
            Project score is based on resume descriptions without extra penalty.
          </p>
        </div>
      )}

      {/* External Project Links */}
      {verifiedLinks.length > 0 ? (
        <div className="space-y-2 pt-2 border-t border-outline-variant/40">
          <span className="text-xs font-bold text-on-surface block">Repositories &amp; Public Links</span>
          <div className="space-y-1.5">
            {verifiedLinks.map((link, idx) => (
              <a
                key={idx}
                href={link.url}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between p-2.5 rounded-lg bg-surface-container-low hover:bg-surface-container border border-outline-variant/50 transition-colors text-xs group"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`material-symbols-outlined text-[18px] shrink-0 ${
                      link.verified ? 'text-emerald-600' : 'text-primary'
                    }`}
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    {link.verified ? 'verified_user' : 'link'}
                  </span>
                  <span className="font-semibold text-on-surface group-hover:text-primary transition-colors truncate">
                    {link.label}
                  </span>
                </div>
                <span className="material-symbols-outlined text-[16px] text-outline group-hover:text-primary shrink-0">
                  arrow_outward
                </span>
              </a>
            ))}
          </div>
        </div>
      ) : !isGhVerified ? null : (
        <p className="text-xs text-on-surface-variant italic pt-1">
          No additional public project URLs listed in resume.
        </p>
      )}

      {/* Recognitions & Awards */}
      {hackathonWins.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-outline-variant/40">
          <span className="text-xs font-bold text-on-surface flex items-center gap-1.5">
            <span className="material-symbols-outlined text-amber-600 text-[16px]">military_tech</span>
            Recognitions &amp; Awards
          </span>
          <div className="space-y-1">
            {hackathonWins.map((win, idx) => (
              <div
                key={idx}
                className="p-2 rounded-lg bg-amber-50 text-amber-900 border border-amber-200 text-xs font-medium flex items-center gap-2"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                <span>{win}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  )
}
