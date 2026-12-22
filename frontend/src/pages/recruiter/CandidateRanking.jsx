import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useUIStore } from '../../store/uiStore'
import { useRecruiterStore } from '../../store/recruiterStore'
import { api } from '../../services/api'
import { MACRO_PRESETS } from '../../constants/macroPresets'
import { toUIStatus } from '../../utils/applicationStatus'
import { evaluationLabel } from '../../utils/scoring'
import StatusBadge from '../../components/ui/StatusBadge'
import CandidateComparisonModal from '../../components/recruiter/CandidateComparisonModal'
import SmartBulkRejectModal from '../../components/recruiter/SmartBulkRejectModal'
import { formatSalaryRange, formatWorkMode } from '../../utils/format'

const DEFAULT_PAGINATION = {
  page: 1,
  limit: 10,
  total: 0,
  totalPages: 0,
  hasNextPage: false,
  hasPrevPage: false,
}

const DEFAULT_STAGE_COUNTS = {
  all: 0,
  APPLIED: 0,
  PROCESSING: 0,
  REVIEWING: 0,
  SHORTLISTED: 0,
  INTERVIEWING: 0,
  REJECTED: 0,
  WITHDRAWN: 0,
}

const PAGE_SIZE_OPTIONS = [10, 20, 50]

export default function CandidateRanking() {
  const { setPageTitle } = useUIStore()
  const { id: routeJobId } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()

  const {
    jobs,
    updateJob,
    batchUpdateStatus,
    fetchRecruiterData,
  } = useRecruiterStore()

  // URL-synced query state
  const page = Math.max(1, Number.parseInt(searchParams.get('page') || '1', 10) || 1)
  const rawLimit = Number.parseInt(searchParams.get('limit') || '10', 10)
  const limit = PAGE_SIZE_OPTIONS.includes(rawLimit) ? rawLimit : 10
  const searchQuery = searchParams.get('search') || ''
  const rawStatus = (searchParams.get('status') || 'all').toUpperCase()
  const statusFilter = [
    'ALL',
    'APPLIED',
    'REVIEWING',
    'SHORTLISTED',
    'INTERVIEWING',
    'REJECTED',
    'WITHDRAWN',
    'PROCESSING',
  ].includes(rawStatus)
    ? rawStatus === 'ALL'
      ? 'all'
      : rawStatus
    : 'all'
  const rawTier = (searchParams.get('tier') || 'all').toLowerCase()
  const tierFilter = ['all', 'exceptional', 'strong', 'moderate', 'marginal', 'weak'].includes(
    rawTier
  )
    ? rawTier
    : 'all'

  const [searchInput, setSearchInput] = useState(searchQuery)
  const [items, setItems] = useState([])
  const [pagination, setPagination] = useState(DEFAULT_PAGINATION)
  const [stageCounts, setStageCounts] = useState(DEFAULT_STAGE_COUNTS)
  const [rankingConfig, setRankingConfig] = useState({ preset: 'balanced' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const requestSeqRef = useRef(0)

  // Selection state (for current page)
  const [selectedIds, setSelectedIds] = useState(() => new Set())
  const [isCompareModalOpen, setIsCompareModalOpen] = useState(false)
  const [isSmartRejectOpen, setIsSmartRejectOpen] = useState(false)

  // Weights drawer
  const [showWeightsDrawer, setShowWeightsDrawer] = useState(false)
  const [weightDraft, setWeightDraft] = useState(null)
  const [savingWeights, setSavingWeights] = useState(false)
  const [saveError, setSaveError] = useState('')

  useEffect(() => {
    setPageTitle('Candidate Review')
    fetchRecruiterData()
  }, [setPageTitle, fetchRecruiterData])

  useEffect(() => {
    setSearchInput(searchQuery)
  }, [searchQuery])

  const updateQueryParams = (updates, resetPage = true) => {
    const next = new URLSearchParams(searchParams)
    Object.entries(updates).forEach(([key, value]) => {
      if (value === undefined || value === null || value === '' || value === 'all') {
        next.delete(key)
      } else {
        next.set(key, String(value))
      }
    })
    if (resetPage) next.set('page', '1')
    setSearchParams(next, { replace: true })
  }

  const publishedJobs = jobs.filter((j) => j.status !== 'DRAFT')
  const activeJob = routeJobId ? publishedJobs.find((j) => j.id === routeJobId) || null : null

  const loadCandidates = useCallback(async () => {
    if (!routeJobId) return
    const seq = ++requestSeqRef.current
    setLoading(true)
    setError('')
    try {
      const response = await api.getJobCandidates(routeJobId, {
        page,
        limit,
        search: searchQuery || undefined,
        status: statusFilter !== 'all' ? statusFilter : undefined,
        tier: tierFilter !== 'all' ? tierFilter : undefined,
      })
      if (seq !== requestSeqRef.current) return
      setItems(response.items)
      setPagination(response.pagination)
      setStageCounts(response.stageCounts)
      setRankingConfig(response.rankingConfig)
      setSelectedIds(new Set())
    } catch (err) {
      if (seq !== requestSeqRef.current) return
      setError(err.message || 'Failed to load candidates')
    } finally {
      if (seq === requestSeqRef.current) setLoading(false)
    }
  }, [routeJobId, page, limit, searchQuery, statusFilter, tierFilter])

  useEffect(() => {
    loadCandidates()
  }, [loadCandidates])

  const handleSearchSubmit = (e) => {
    e.preventDefault()
    updateQueryParams({ search: searchInput.trim() }, true)
  }

  const handleClearSearch = () => {
    setSearchInput('')
    if (searchQuery) updateQueryParams({ search: '' }, true)
  }

  const handlePageChange = (nextPage) => {
    if (nextPage < 1 || nextPage > pagination.totalPages || nextPage === page) return
    updateQueryParams({ page: nextPage }, false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const toggleSelect = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const allVisibleSelected = items.length > 0 && selectedIds.size === items.length
  const toggleSelectAll = (checked) => {
    if (checked) {
      setSelectedIds(new Set(items.map((item) => item.id)))
    } else {
      setSelectedIds(new Set())
    }
  }

  const selectedRows = items.filter((item) => selectedIds.has(item.id))

  // Weight drawer helpers
  const activePresetKey = weightDraft?.preset ?? rankingConfig.preset
  const effectiveWeights =
    weightDraft?.weights ??
    (weightDraft ? MACRO_PRESETS[weightDraft.preset]?.weights : null) ??
    rankingConfig.weights ??
    MACRO_PRESETS[rankingConfig.preset]?.weights ??
    MACRO_PRESETS.balanced.weights

  const totalWeight =
    (effectiveWeights.skills || 0) +
      (effectiveWeights.experience || 0) +
      (effectiveWeights.projects || 0) +
      (effectiveWeights.proof_of_work || 0) || 1

  const handleSliderChange = (pillar, value) => {
    const val = parseInt(value, 10) || 0
    setWeightDraft({ preset: 'custom', weights: { ...effectiveWeights, [pillar]: val } })
  }

  const applyWeights = async () => {
    if (!routeJobId || !weightDraft) return
    setSavingWeights(true)
    setSaveError('')
    try {
      await updateJob(routeJobId, { rankingConfig: weightDraft })
      setWeightDraft(null)
      setShowWeightsDrawer(false)
      if (page !== 1) {
        updateQueryParams({ page: 1 }, false)
      } else {
        await loadCandidates()
      }
    } catch (err) {
      setSaveError(err.message || String(err))
    } finally {
      setSavingWeights(false)
    }
  }

  const stageTabs = [
    { key: 'all', label: 'All', count: stageCounts.all },
    { key: 'PROCESSING', label: 'Evaluating', count: stageCounts.PROCESSING },
    { key: 'APPLIED', label: 'Applied', count: stageCounts.APPLIED },
    { key: 'REVIEWING', label: 'Reviewing', count: stageCounts.REVIEWING },
    { key: 'SHORTLISTED', label: 'Shortlisted', count: stageCounts.SHORTLISTED },
    { key: 'INTERVIEWING', label: 'Interviewing', count: stageCounts.INTERVIEWING },
    { key: 'REJECTED', label: 'Rejected', count: stageCounts.REJECTED },
    { key: 'WITHDRAWN', label: 'Withdrawn', count: stageCounts.WITHDRAWN },
  ]

  const rangeStart = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1
  const rangeEnd =
    pagination.total === 0 ? 0 : Math.min(pagination.page * pagination.limit, pagination.total)

  // Shape rows for existing Compare / SmartBulkReject modals
  const toModalCandidate = (row) => ({
    id: row.id,
    name: row.applicantName,
    email: row.applicantEmail,
    status: toUIStatus(row.status),
    backendStatus: row.status,
    overallScore: row.matchScore,
    skillsScore: row.skillsScore,
    experienceScore: row.experienceScore,
    projectScore: row.projectScore,
    proofOfWorkScore: row.proofOfWorkScore,
    rank: row.rank,
  })

  if (!routeJobId) {
    return (
      <div className="p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto py-16 text-center space-y-4">
        <h1 className="text-xl font-bold text-on-surface">Select a job to review candidates</h1>
        <p className="text-xs text-secondary max-w-md mx-auto">
          Candidate ranking and filtering are scoped per job opening. Open any published job from Job Postings to review its applicants.
        </p>
        <Link
          to="/recruiter/jobs"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:opacity-90"
        >
          <span className="material-symbols-outlined text-[16px]">work</span>
          Go to Job Postings
        </Link>
      </div>
    )
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-5 max-w-6xl mx-auto pb-28">
      {/* Back Link */}
      <div>
        <Link
          to="/recruiter/jobs"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-secondary hover:text-primary transition-colors"
        >
          <span className="material-symbols-outlined text-[16px]">arrow_back</span>
          <span>Back to Job Postings</span>
        </Link>
      </div>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl font-bold text-on-surface tracking-tight">
              {activeJob ? activeJob.title : 'Candidate Review'}
            </h1>
            {activeJob && !activeJob.isActive && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200/80">
                Paused
              </span>
            )}
          </div>

          {activeJob && (
            <p className="text-xs text-secondary flex items-center gap-x-2 gap-y-0.5 flex-wrap">
              <span>
                {[activeJob.department, activeJob.location, formatWorkMode(activeJob.workMode)]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
              <span className="text-outline">·</span>
              <span>
                {activeJob.maxExperience
                  ? `${activeJob.minExperience || 0}–${activeJob.maxExperience} yrs`
                  : `${activeJob.minExperience || 0}+ yrs`}
              </span>
              <span className="text-outline">·</span>
              <span>{formatSalaryRange(activeJob.minSalary, activeJob.maxSalary)}</span>
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowWeightsDrawer(true)}
          className="px-3.5 py-2 rounded-xl border border-outline-variant/80 bg-surface-container-lowest hover:bg-surface-container text-xs font-semibold text-on-surface inline-flex items-center gap-1.5 shrink-0 self-start shadow-xs transition-colors"
        >
          <span className="material-symbols-outlined text-[16px] text-primary">tune</span>
          <span>Weights: {MACRO_PRESETS[rankingConfig.preset]?.name || 'Balanced'}</span>
        </button>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-xs p-3.5 rounded-xl flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px]">error</span>
            <span className="font-medium">{error}</span>
          </div>
          <button
            type="button"
            onClick={loadCandidates}
            className="px-2.5 py-1 bg-red-100 text-red-800 rounded-lg font-semibold hover:bg-red-200 transition-colors"
          >
            Retry
          </button>
        </div>
      )}

      {/* Single Toolbar: Underline Stage Tabs + Explicit Search + Tier Filter */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3 border-b border-outline-variant/70">
        <div className="flex items-center gap-5 overflow-x-auto no-scrollbar">
          {stageTabs.map((tab) => {
            const isActive = statusFilter === tab.key
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => updateQueryParams({ status: tab.key }, true)}
                className={`pb-2.5 text-xs font-semibold whitespace-nowrap border-b-2 transition-colors inline-flex items-center gap-1.5 ${
                  isActive
                    ? 'border-primary text-primary'
                    : 'border-transparent text-secondary hover:text-on-surface'
                }`}
              >
                <span>{tab.label}</span>
                <span className={`text-[11px] ${isActive ? 'text-primary/80' : 'text-outline'}`}>
                  {tab.count}
                </span>
              </button>
            )
          })}
        </div>

        <div className="flex items-center gap-2 pb-2 flex-wrap">
          <form onSubmit={handleSearchSubmit} className="flex items-center gap-1.5">
            <div className="relative w-48 sm:w-56">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-outline text-[16px] pointer-events-none">
                search
              </span>
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search name or email..."
                className="w-full pl-9 pr-7 py-1.5 text-xs rounded-lg border border-outline-variant/70 bg-surface-container-lowest focus:border-primary outline-hidden"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={handleClearSearch}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-outline hover:text-on-surface"
                >
                  <span className="material-symbols-outlined text-[15px]">close</span>
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={loading}
              className="px-3 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-semibold hover:opacity-90 disabled:opacity-60 shrink-0"
            >
              Search
            </button>
          </form>

          <select
            value={tierFilter}
            onChange={(e) => updateQueryParams({ tier: e.target.value }, true)}
            className="px-2.5 py-1.5 rounded-lg border border-outline-variant/70 bg-surface-container-lowest text-xs font-semibold text-on-surface outline-hidden cursor-pointer shrink-0"
          >
            <option value="all">All Tiers</option>
            <option value="exceptional">85%+</option>
            <option value="strong">70–84%</option>
            <option value="moderate">55–69%</option>
            <option value="marginal">40–54%</option>
            <option value="weak">&lt;40%</option>
          </select>
        </div>
      </div>

      {/* Contextual Bulk Action Bar */}
      {selectedRows.length > 0 && (
        <div className="bg-blue-50/80 border border-blue-200/80 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="font-semibold text-on-surface">
            {selectedRows.length} candidate{selectedRows.length === 1 ? '' : 's'} selected
          </span>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setIsCompareModalOpen(true)}
              className="px-3 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant/80 text-on-surface font-semibold hover:bg-surface-container transition-colors"
            >
              Compare ({Math.min(selectedRows.length, 3)})
            </button>
            <button
              type="button"
              onClick={() => setIsSmartRejectOpen(true)}
              className="px-3 py-1.5 rounded-lg bg-red-600 text-white font-semibold hover:bg-red-700 transition-colors"
            >
              Bulk Reject
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="px-2.5 py-1.5 text-secondary font-semibold hover:text-on-surface"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Ranked Table */}
      {loading && items.length === 0 ? (
        <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/80 shadow-card py-16 text-center space-y-2">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs text-secondary">Loading candidates...</p>
        </div>
      ) : items.length === 0 ? (
        <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/80 shadow-card py-14 px-6 text-center space-y-3">
          <span className="material-symbols-outlined text-[40px] text-outline">search_off</span>
          <div>
            <h3 className="text-sm font-bold text-on-surface">No candidates match current filters</h3>
            <p className="text-xs text-secondary mt-1">
              Try resetting your search, tier filter, or stage tab.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setSearchInput('')
              setSearchParams(new URLSearchParams(), { replace: true })
            }}
            className="px-3.5 py-1.5 rounded-lg border border-outline-variant text-xs font-semibold text-on-surface hover:bg-surface-container transition-colors"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div
          className={`bg-surface-container-lowest rounded-2xl border border-outline-variant/80 shadow-card overflow-hidden transition-opacity ${
            loading ? 'opacity-60 pointer-events-none' : 'opacity-100'
          }`}
        >
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-outline-variant/60 bg-surface-container-low/40 text-[11px] font-semibold uppercase tracking-wider text-secondary">
                  <th className="py-3 pl-4 pr-2 w-10">
                    <input
                      type="checkbox"
                      checked={allVisibleSelected}
                      onChange={(e) => toggleSelectAll(e.target.checked)}
                      aria-label="Select all visible candidates"
                      className="w-4 h-4 rounded border-outline-variant accent-primary cursor-pointer"
                    />
                  </th>
                  <th className="py-3 px-2 w-16">Rank</th>
                  <th className="py-3 px-3">Candidate</th>
                  <th className="py-3 px-3 text-right">Match</th>
                  <th className="py-3 px-3 hidden md:table-cell text-center">Skills</th>
                  <th className="py-3 px-3 hidden md:table-cell text-center">Exp</th>
                  <th className="py-3 px-3 hidden lg:table-cell text-center">Projects</th>
                  <th className="py-3 px-3 hidden lg:table-cell text-center">PoW</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 pl-2 pr-4 w-10" aria-label="Open" />
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/60 text-xs">
                {items.map((row) => {
                  const isSelected = selectedIds.has(row.id)
                  const uiStatus = toUIStatus(row.status)
                  return (
                    <tr
                      key={row.id}
                      className={`hover:bg-surface-container-low/45 transition-colors ${
                        isSelected ? 'bg-blue-50/40' : ''
                      }`}
                    >
                      <td className="py-3.5 pl-4 pr-2">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelect(row.id)}
                          aria-label={`Select ${row.applicantName}`}
                          className="w-4 h-4 rounded border-outline-variant accent-primary cursor-pointer"
                        />
                      </td>
                      <td className="py-3.5 px-2 font-bold text-secondary whitespace-nowrap">
                        {row.rank != null ? `#${row.rank}` : '—'}
                      </td>
                      <td className="py-3.5 px-3 min-w-[200px]">
                        <Link
                          to={`/recruiter/candidates/${row.id}`}
                          className="font-bold text-on-surface hover:text-primary transition-colors block truncate"
                        >
                          {row.applicantName}
                        </Link>
                        <p className="text-[11px] text-secondary truncate">{row.applicantEmail}</p>
                      </td>
                      <td className="py-3.5 px-3 text-right whitespace-nowrap">
                        {row.matchScore !== null ? (
                          <span className="font-bold text-primary text-sm">
                            {Math.round(row.matchScore)}%
                          </span>
                        ) : (
                          <span className="text-[11px] text-secondary font-medium">
                            {evaluationLabel(row.evaluationStatus)}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-3 hidden md:table-cell text-center text-secondary font-medium">
                        {Math.round(row.skillsScore)}%
                      </td>
                      <td className="py-3.5 px-3 hidden md:table-cell text-center text-secondary font-medium">
                        {Math.round(row.experienceScore)}%
                      </td>
                      <td className="py-3.5 px-3 hidden lg:table-cell text-center text-secondary font-medium">
                        {Math.round(row.projectScore)}%
                      </td>
                      <td className="py-3.5 px-3 hidden lg:table-cell text-center text-secondary font-medium">
                        {Math.round(row.proofOfWorkScore)}%
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <StatusBadge status={uiStatus} />
                      </td>
                      <td className="py-3.5 pl-2 pr-4 text-right">
                        <Link
                          to={`/recruiter/candidates/${row.id}`}
                          aria-label={`View ${row.applicantName}`}
                          className="inline-flex items-center justify-center w-7 h-7 rounded-lg text-secondary hover:text-primary hover:bg-surface-container transition-colors"
                        >
                          <span className="material-symbols-outlined text-[18px]">
                            chevron_right
                          </span>
                        </Link>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Server-side Pagination Bar */}
      {pagination.total > 0 && (
        <div className="bg-surface-container-lowest border border-outline-variant/70 rounded-2xl px-4 py-3 shadow-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-xs text-secondary flex-wrap">
            <span>
              Showing <strong className="text-on-surface">{rangeStart}–{rangeEnd}</strong> of{' '}
              <strong className="text-on-surface">{pagination.total}</strong> candidates
            </span>
            <div className="flex items-center gap-1.5 pl-3 border-l border-outline-variant/60">
              <span className="text-[11px] font-medium">Per page:</span>
              <select
                value={limit}
                onChange={(e) => updateQueryParams({ limit: Number(e.target.value) }, true)}
                className="px-2 py-1 rounded-lg text-xs font-semibold bg-surface-container border border-outline-variant/60 text-on-surface outline-hidden cursor-pointer"
              >
                {PAGE_SIZE_OPTIONS.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {pagination.totalPages > 1 && (
            <div className="flex items-center gap-1 flex-wrap">
              <button
                type="button"
                onClick={() => handlePageChange(page - 1)}
                disabled={!pagination.hasPrevPage || loading}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-outline-variant/70 text-on-surface hover:bg-surface-container disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1 transition-colors"
              >
                <span className="material-symbols-outlined text-[15px]">chevron_left</span>
                <span className="hidden sm:inline">Previous</span>
              </button>

              {Array.from({ length: pagination.totalPages }, (_, idx) => idx + 1).map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => handlePageChange(num)}
                  disabled={loading}
                  aria-current={num === page ? 'page' : undefined}
                  className={`min-w-[32px] h-8 px-2 rounded-lg text-xs font-semibold transition-colors ${
                    num === page
                      ? 'bg-primary text-on-primary shadow-xs'
                      : 'text-secondary hover:bg-surface-container border border-transparent hover:border-outline-variant/60'
                  }`}
                >
                  {num}
                </button>
              ))}

              <button
                type="button"
                onClick={() => handlePageChange(page + 1)}
                disabled={!pagination.hasNextPage || loading}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-outline-variant/70 text-on-surface hover:bg-surface-container disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1 transition-colors"
              >
                <span className="hidden sm:inline">Next</span>
                <span className="material-symbols-outlined text-[15px]">chevron_right</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Slide-over Weights Drawer */}
      {showWeightsDrawer && (
        <div className="fixed inset-0 z-50 flex justify-end bg-on-surface/35 backdrop-blur-xs">
          <button
            type="button"
            aria-label="Close weights drawer"
            onClick={() => setShowWeightsDrawer(false)}
            className="flex-1 cursor-default"
          />
          <aside className="w-full max-w-sm bg-surface-container-lowest h-full shadow-2xl border-l border-outline-variant flex flex-col">
            <header className="px-6 py-4 border-b border-outline-variant/70 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-on-surface">Ranking Weights</h2>
                <p className="text-[11px] text-secondary truncate max-w-[240px]">
                  {activeJob?.title || 'Job Opening'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowWeightsDrawer(false)}
                className="w-8 h-8 rounded-lg hover:bg-surface-container text-secondary flex items-center justify-center"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </header>

            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
              <div className="space-y-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-secondary block">
                  Preset
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {Object.values(MACRO_PRESETS)
                    .filter((preset) => preset.key !== 'custom')
                    .map((preset) => (
                      <button
                        key={preset.key}
                        type="button"
                        disabled={savingWeights}
                        onClick={() => setWeightDraft({ preset: preset.key })}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors border ${
                          activePresetKey === preset.key
                            ? 'bg-primary text-on-primary border-primary'
                            : 'bg-surface-container-low border-outline-variant/70 text-secondary hover:text-on-surface'
                        }`}
                        title={preset.description}
                      >
                        {preset.name}
                      </button>
                    ))}
                </div>
              </div>

              <div className="space-y-4 pt-4 border-t border-outline-variant/60">
                {[
                  { key: 'skills', label: 'Skills', color: 'accent-primary text-primary' },
                  { key: 'experience', label: 'Experience', color: 'accent-blue-600 text-blue-600' },
                  { key: 'projects', label: 'Projects', color: 'accent-purple-600 text-purple-600' },
                  {
                    key: 'proof_of_work',
                    label: 'Code & Projects',
                    color: 'accent-emerald-600 text-emerald-600',
                  },
                ].map((pillar) => (
                  <div key={pillar.key} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-on-surface">{pillar.label}</span>
                      <span className={`font-bold ${pillar.color.split(' ')[1]}`}>
                        {Math.round(((effectiveWeights[pillar.key] || 0) / totalWeight) * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      disabled={savingWeights}
                      min="0"
                      max="100"
                      value={effectiveWeights[pillar.key] || 0}
                      onChange={(e) => handleSliderChange(pillar.key, e.target.value)}
                      className={`w-full cursor-pointer ${pillar.color.split(' ')[0]}`}
                    />
                  </div>
                ))}
              </div>

              {saveError && (
                <p
                  role="alert"
                  className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2.5"
                >
                  {saveError}
                </p>
              )}
            </div>

            <footer className="px-6 py-4 border-t border-outline-variant/70 flex items-center justify-end gap-2 bg-surface-container-low/40">
              <button
                type="button"
                onClick={() => {
                  setWeightDraft(null)
                  setShowWeightsDrawer(false)
                }}
                className="px-3.5 py-2 rounded-xl border border-outline-variant/80 text-xs font-semibold text-secondary hover:bg-surface-container"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={applyWeights}
                disabled={
                  !weightDraft || savingWeights || !Object.values(effectiveWeights).some(Boolean)
                }
                className="px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:opacity-90 disabled:opacity-50"
              >
                {savingWeights ? 'Applying...' : 'Apply Weights'}
              </button>
            </footer>
          </aside>
        </div>
      )}

      {/* Comparison Modal */}
      {isCompareModalOpen && (
        <CandidateComparisonModal
          candidates={selectedRows.slice(0, 3).map(toModalCandidate)}
          onClose={() => setIsCompareModalOpen(false)}
          onRemove={(candidateId) => toggleSelect(candidateId)}
        />
      )}

      {/* Bulk Reject Modal */}
      {isSmartRejectOpen && (
        <SmartBulkRejectModal
          candidates={selectedRows.map(toModalCandidate)}
          onClose={() => setIsSmartRejectOpen(false)}
          onConfirmReject={async (ids) => {
            await batchUpdateStatus(ids, 'Rejected')
            setIsSmartRejectOpen(false)
            setSelectedIds(new Set())
            await loadCandidates()
          }}
        />
      )}
    </div>
  )
}
