/**
 * Computes aggregate market skill alignment directly from backend-evaluated
 * `job.relevance.matchedSkills` across active openings, avoiding duplicated
 * client-side skill normalization rules.
 */
export function calculateMarketSkillCoverage(activeJobs = [], hasCompletedResume = false) {
  if (!activeJobs.length || !hasCompletedResume) {
    return {
      coveragePercent: 0,
      inDemandPossessed: [],
      inDemandMissing: [],
      totalMarketSkills: 0,
    }
  }

  const skillStats = new Map()

  for (const job of activeJobs) {
    const matchedSet = new Set(
      (job.relevance?.matchedSkills || []).map((s) => String(s).trim().toLowerCase())
    )
    for (const rawSkill of job.requiredSkills || []) {
      const display = String(rawSkill || '').trim()
      if (!display) continue
      const key = display.toLowerCase()
      const existing = skillStats.get(key) || { display, count: 0, matched: false }
      existing.count += 1
      if (matchedSet.has(key)) {
        existing.matched = true
      }
      skillStats.set(key, existing)
    }
  }

  const sorted = Array.from(skillStats.values()).sort((a, b) => b.count - a.count)
  const totalMarketSkills = sorted.length
  if (totalMarketSkills === 0) {
    return {
      coveragePercent: 0,
      inDemandPossessed: [],
      inDemandMissing: [],
      totalMarketSkills: 0,
    }
  }

  const inDemandPossessed = []
  const inDemandMissing = []
  let coveredCount = 0

  for (const entry of sorted) {
    if (entry.matched) {
      coveredCount += 1
      if (inDemandPossessed.length < 5) inDemandPossessed.push(entry.display)
    } else if (inDemandMissing.length < 4) {
      inDemandMissing.push(entry.display)
    }
  }

  return {
    coveragePercent: Math.round((coveredCount / totalMarketSkills) * 100),
    inDemandPossessed,
    inDemandMissing,
    totalMarketSkills,
  }
}
