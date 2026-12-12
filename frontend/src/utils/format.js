/**
 * Shared formatting and display helpers across recruiter and job seeker views.
 */

export function formatInrAmount(amount) {
  const num = Number(amount)
  if (!Number.isFinite(num) || num <= 0) return null
  if (num >= 100000) {
    const lakhs = num / 100000
    return Number.isInteger(lakhs) ? `₹${lakhs}L` : `₹${lakhs.toFixed(1).replace(/\.0$/, '')}L`
  }
  if (num >= 1000) {
    return `₹${Math.round(num / 1000)}k`
  }
  return `₹${Math.round(num)}`
}

export function formatSalaryRange(minSalary, maxSalary, fallback = 'Competitive') {
  const minText = formatInrAmount(minSalary)
  const maxText = formatInrAmount(maxSalary)
  if (minText && maxText) return `${minText} – ${maxText}`
  if (minText) return `From ${minText}`
  if (maxText) return `Up to ${maxText}`
  return fallback
}

export function formatWorkMode(workMode, fallback = 'Remote') {
  if (!workMode) return fallback
  const normalized = String(workMode).trim().toLowerCase()
  if (normalized === 'onsite' || normalized === 'on-site') return 'On-site'
  if (normalized === 'hybrid') return 'Hybrid'
  if (normalized === 'remote') return 'Remote'
  return String(workMode)
}

export function formatEmploymentType(type, fallback = 'Full-time') {
  if (!type) return fallback
  return String(type)
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
}

export function getInitials(name, fallback = 'U') {
  if (!name || typeof name !== 'string') return fallback
  const initials = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)
  return initials || fallback
}

export function safeExternalUrl(url) {
  if (!url || typeof url !== 'string') return null
  const trimmed = url.trim()
  if (!trimmed) return null
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  if (/^[a-z0-9.-]+\.[a-z]{2,}/i.test(trimmed)) return `https://${trimmed}`
  return null
}
