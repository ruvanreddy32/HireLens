/**
 * Shared contact & external profile links strip for recruiter candidate views.
 */
export default function CandidateContactLinks({ candidate }) {
  if (!candidate) return null

  const ghProfileUrl =
    candidate.githubUrl ||
    candidate.github_telemetry?.profile_url ||
    candidate.githubProfile?.profile_url ||
    (candidate.github_telemetry?.github_username
      ? `https://github.com/${candidate.github_telemetry.github_username}`
      : null)

  const links = [
    candidate.portfolioUrl && {
      key: 'portfolio',
      href: candidate.portfolioUrl,
      icon: 'language',
      label: 'Portfolio',
    },
    ghProfileUrl && {
      key: 'github',
      href: ghProfileUrl,
      icon: 'code',
      label: 'GitHub',
    },
    candidate.linkedinUrl && {
      key: 'linkedin',
      href: candidate.linkedinUrl,
      icon: 'account_box',
      label: 'LinkedIn',
    },
  ].filter(Boolean)

  if (links.length === 0 && !candidate.email && !candidate.phone) {
    return null
  }

  return (
    <div className="flex items-center gap-3 flex-wrap text-xs">
      {candidate.email && (
        <a
          href={`mailto:${candidate.email}`}
          className="text-on-surface-variant hover:text-primary flex items-center gap-1 font-medium transition-colors"
        >
          <span className="material-symbols-outlined text-[14px]">mail</span>
          <span>{candidate.email}</span>
        </a>
      )}
      {candidate.phone && (
        <span className="text-on-surface-variant flex items-center gap-1 font-medium">
          <span className="material-symbols-outlined text-[14px]">call</span>
          <span>{candidate.phone}</span>
        </span>
      )}
      {links.length > 0 && (candidate.email || candidate.phone) && (
        <span className="text-outline-variant">•</span>
      )}
      {links.map((link) => (
        <a
          key={link.key}
          href={link.href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary hover:underline flex items-center gap-1 font-semibold"
        >
          <span className="material-symbols-outlined text-[15px]">{link.icon}</span>
          <span>{link.label}</span>
        </a>
      ))}
    </div>
  )
}
