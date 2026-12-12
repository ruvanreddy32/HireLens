export function getMatchTier(tier) {
  if (tier === 'exceptional') {
    return {
      tier: 'Exceptional Match',
      color: 'text-emerald-700',
      bgColor: 'bg-emerald-50 border-emerald-200',
      badgeColor: 'bg-emerald-100 text-emerald-800',
      dotColor: 'bg-emerald-500',
      action: 'Fast-track to onsite / direct interview',
    }
  }
  if (tier === 'strong') {
    return {
      tier: 'Strong Match',
      color: 'text-blue-700',
      bgColor: 'bg-blue-50 border-blue-200',
      badgeColor: 'bg-blue-100 text-blue-800',
      dotColor: 'bg-blue-500',
      action: 'High-priority recruiter phone screen',
    }
  }
  if (tier === 'moderate') {
    return {
      tier: 'Moderate Match',
      color: 'text-amber-800',
      bgColor: 'bg-amber-50 border-amber-200',
      badgeColor: 'bg-amber-100 text-amber-800',
      dotColor: 'bg-amber-500',
      action: 'Standard pipeline screen; review pillar gaps',
    }
  }
  if (tier === 'marginal') {
    return {
      tier: 'Marginal Match',
      color: 'text-pink-700',
      bgColor: 'bg-pink-50 border-pink-200',
      badgeColor: 'bg-pink-100 text-pink-800',
      dotColor: 'bg-pink-500',
      action: 'Secondary consideration if applicant pool constrained',
    }
  }
  return {
    tier: tier === 'weak' ? 'Weak Match' : 'Unranked',
    color: 'text-slate-600',
    bgColor: 'bg-slate-50 border-slate-200',
    badgeColor: 'bg-slate-100 text-slate-700',
    dotColor: 'bg-slate-400',
    action: tier === 'weak' ? 'Filter out / reject' : 'Review the available evaluation details',
  }
}

export function evaluationLabel(status) {
  return {
    pending: 'Evaluating', failed: 'Evaluation failed', provisional: 'Provisional',
    unscored: 'Unranked',
  }[status] ?? 'Unranked'
}
