import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useUIStore } from '../../store/uiStore'
import { useRecruiterStore } from '../../store/recruiterStore'
import { MACRO_PRESETS } from '../../constants/macroPresets'
import { formatSalaryRange } from '../../utils/format'

export default function JobManagement() {
  const { setPageTitle } = useUIStore()
  const navigate = useNavigate()
  const {
    jobs,
    updateJob,
    deleteJob,
    setSelectedJobId,
    fetchRecruiterData,
    loading,
    error,
  } = useRecruiterStore()

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all') // 'all' | 'ACTIVE' | 'PAUSED' | 'DRAFT'
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)

  // Toast feedback
  const [toast, setToast] = useState(null)
  const toastTimerRef = useRef(null)
  const showToast = (message, type = 'success') => {
    setToast({ message, type })
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    toastTimerRef.current = setTimeout(() => setToast(null), 3500)
  }

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current)
    }
  }, [])

  useEffect(() => {
    setPageTitle('Job Postings')
    fetchRecruiterData()
  }, [setPageTitle, fetchRecruiterData])

  const openCreateModal = () => {
    navigate('/recruiter/jobs/new')
  }

  const openEditModal = (job) => {
    navigate(`/recruiter/jobs/${job.id}/edit`)
  }

  const handleTogglePause = async (job) => {
    const isCurrentlyActive = job.status === 'ACTIVE' || (!job.status && job.isActive)
    const newStatus = isCurrentlyActive ? 'PAUSED' : 'ACTIVE'
    try {
      await updateJob(job.id, { status: newStatus, isActive: newStatus === 'ACTIVE' })
      showToast(
        newStatus === 'ACTIVE'
          ? `Resumed applications for "${job.title}"`
          : `Applications paused for "${job.title}"`
      )
    } catch (err) {
      showToast(err.message || 'Failed to update job status', 'error')
    }
  }

  const handleQuickPublishDraft = async (job) => {
    if (!job.title) {
      openEditModal(job)
      return
    }
    try {
      await updateJob(job.id, { status: 'ACTIVE', isActive: true })
      showToast(`Published "${job.title}"! Applications are open now.`)
    } catch (err) {
      showToast(err.message || 'Failed to publish draft', 'error')
    }
  }

  const handleDeleteJobConfirm = async (job) => {
    const isDraft = job.status === 'DRAFT'
    const confirmMsg = isDraft
      ? `Discard draft "${job.title || 'Untitled Job'}"? This cannot be undone.`
      : `Delete job "${job.title}"? Associated candidates and evaluations will be removed.`

    if (window.confirm(confirmMsg)) {
      try {
        await deleteJob(job.id)
        showToast(isDraft ? 'Draft discarded' : 'Job deleted')
      } catch (err) {
        showToast(err.message || 'Failed to delete job', 'error')
      }
    }
  }

  const handleViewCandidates = (jobId) => {
    setSelectedJobId(jobId)
    navigate(`/recruiter/jobs/${jobId}/candidates`)
  }

  // Count calculations
  const getJobStatus = (job) => job.status || (job.isActive ? 'ACTIVE' : 'PAUSED')
  const totalCount = jobs.length
  const activeCount = jobs.filter((j) => getJobStatus(j) === 'ACTIVE').length
  const pausedCount = jobs.filter((j) => getJobStatus(j) === 'PAUSED').length
  const draftCount = jobs.filter((j) => getJobStatus(j) === 'DRAFT').length

  const filterTabs = [
    { key: 'all', label: 'All Roles', count: totalCount },
    { key: 'ACTIVE', label: 'Active', count: activeCount },
    { key: 'PAUSED', label: 'Paused', count: pausedCount },
    { key: 'DRAFT', label: 'Drafts', count: draftCount },
  ]

  // Filtered jobs
  const filteredJobs = jobs.filter((job) => {
    const jobStatus = getJobStatus(job)
    if (statusFilter !== 'all' && jobStatus !== statusFilter) return false
    if (!search) return true
    const q = search.toLowerCase()
    return (
      (job.title || '').toLowerCase().includes(q) ||
      (job.department || '').toLowerCase().includes(q) ||
      (job.location || '').toLowerCase().includes(q) ||
      (job.requiredSkills || []).some((s) => s.toLowerCase().includes(q))
    )
  })

  // Client-side pagination
  const totalFiltered = filteredJobs.length
  const totalPages = totalFiltered === 0 ? 0 : Math.ceil(totalFiltered / pageSize)
  const currentPage = totalPages === 0 ? 1 : Math.min(page, totalPages)
  const startIndex = (currentPage - 1) * pageSize
  const paginatedJobs = filteredJobs.slice(startIndex, startIndex + pageSize)
  const rangeStart = totalFiltered === 0 ? 0 : startIndex + 1
  const rangeEnd = Math.min(startIndex + pageSize, totalFiltered)

  const handlePageChange = (nextPage) => {
    if (nextPage < 1 || nextPage > totalPages || nextPage === currentPage) return
    setPage(nextPage)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // Reset to page 1 when filters change
  useEffect(() => {
    setPage(1)
  }, [statusFilter, search, pageSize])

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-6xl mx-auto pb-24">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed top-4 right-4 z-50 px-4 py-3 rounded-xl shadow-lg border flex items-center gap-2 text-xs font-semibold ${
            toast.type === 'error'
              ? 'bg-red-50 text-red-800 border-red-200'
              : 'bg-emerald-50 text-emerald-800 border-emerald-200'
          }`}
        >
          <span className="material-symbols-outlined text-[18px]">
            {toast.type === 'error' ? 'error' : 'check_circle'}
          </span>
          <span>{toast.message}</span>
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-xs p-3.5 rounded-xl flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px]">error</span>
            <span className="font-medium">{error}</span>
          </div>
          <button
            type="button"
            onClick={() => fetchRecruiterData()}
            className="px-2.5 py-1 bg-red-100 text-red-800 rounded-lg font-semibold hover:bg-red-200 transition-colors"
          >
            Retry
          </button>
        </div>
      )}

      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-on-surface tracking-tight">Job Postings</h1>
          <p className="text-xs text-on-surface-variant mt-1">
            Create openings, manage drafts, control intake, and rank applicants.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:opacity-90 transition-opacity inline-flex items-center gap-1.5 self-start sm:self-auto shadow-xs"
        >
          <span className="material-symbols-outlined text-[17px]">add</span>
          Post a New Job
        </button>
      </div>

      {/* Clean Underline Tabs & Inline Search */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-outline-variant/70">
        <div className="flex items-center gap-5 overflow-x-auto no-scrollbar">
          {filterTabs.map((tab) => {
            const isSelected = statusFilter === tab.key
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`pb-2.5 text-xs font-semibold whitespace-nowrap border-b-2 transition-colors inline-flex items-center gap-1.5 ${
                  isSelected
                    ? 'border-primary text-primary'
                    : 'border-transparent text-secondary hover:text-on-surface'
                }`}
              >
                <span>{tab.label}</span>
                <span className={`text-[11px] ${isSelected ? 'text-primary/80' : 'text-outline'}`}>
                  {tab.count}
                </span>
              </button>
            )
          })}
        </div>

        <div className="relative w-full sm:w-64 pb-2">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 -mt-1 text-outline text-[16px] pointer-events-none">
            search
          </span>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search title, dept, or skill..."
            className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-outline-variant/70 bg-surface-container-lowest focus:border-primary outline-hidden"
          />
        </div>
      </div>

      {/* Loading State */}
      {loading && jobs.length === 0 ? (
        <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/80 shadow-card py-16 text-center space-y-2">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs text-on-surface-variant">Loading jobs...</p>
        </div>
      ) : filteredJobs.length === 0 ? (
        <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/80 shadow-card py-14 px-6 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-surface-container flex items-center justify-center mx-auto text-secondary">
            <span className="material-symbols-outlined text-[26px]">
              {statusFilter === 'DRAFT' ? 'edit_note' : 'work_off'}
            </span>
          </div>
          <div>
            <h3 className="text-sm font-bold text-on-surface">
              {statusFilter === 'DRAFT'
                ? 'No draft jobs found'
                : statusFilter === 'PAUSED'
                ? 'No paused jobs'
                : 'No jobs found'}
            </h3>
            <p className="text-xs text-on-surface-variant max-w-sm mx-auto mt-1">
              {statusFilter === 'DRAFT'
                ? 'Choose "Save as Draft" when creating a job to finish and publish it later.'
                : 'Adjust your search or create a new job posting to get started.'}
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateModal}
            className="px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:opacity-90 transition-opacity inline-flex items-center gap-1 mt-1"
          >
            <span className="material-symbols-outlined text-[16px]">add</span>
            Create Job
          </button>
        </div>
      ) : (
        <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/80 shadow-card divide-y divide-outline-variant/60 overflow-hidden">
          {paginatedJobs.map((job) => {
            const isDraft = job.status === 'DRAFT'
            const isPaused = job.status === 'PAUSED' || (!isDraft && !job.isActive)
            const isActive = !isDraft && !isPaused

            const isMissingDescription = !job.description || job.description.trim() === ''
            const isMissingSkills = !job.requiredSkills || job.requiredSkills.length === 0
            const salaryLabel = formatSalaryRange(job.minSalary, job.maxSalary, '')
            const expLabel = job.maxExperience
              ? `${job.minExperience || 0}–${job.maxExperience} yrs`
              : `${job.minExperience || 0}+ yrs`

            return (
              <div
                key={job.id}
                className="px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-surface-container-low/40 transition-colors"
              >
                {/* Left: Title, single status pill, metadata */}
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => (isDraft ? openEditModal(job) : handleViewCandidates(job.id))}
                      className="text-sm font-bold text-on-surface hover:text-primary transition-colors text-left truncate"
                    >
                      {job.title || 'Untitled Job'}
                    </button>

                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold inline-flex items-center gap-1 shrink-0 ${
                        isDraft
                          ? 'bg-surface-container text-secondary'
                          : isActive
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/80'
                          : 'bg-amber-50 text-amber-800 border border-amber-200/80'
                      }`}
                    >
                      {!isDraft && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isActive ? 'bg-emerald-500' : 'bg-amber-500'
                          }`}
                        />
                      )}
                      {isDraft ? 'Draft' : isActive ? 'Active' : 'Paused'}
                    </span>
                  </div>

                  <p className="text-xs text-secondary flex items-center gap-x-2 gap-y-0.5 flex-wrap">
                    <span>
                      {[job.department || 'General', job.location || 'Remote', job.workMode || 'Hybrid']
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                    <span className="text-outline">·</span>
                    <span>{expLabel}</span>
                    {salaryLabel && (
                      <>
                        <span className="text-outline">·</span>
                        <span className="text-on-surface-variant font-medium">{salaryLabel}</span>
                      </>
                    )}
                    <span className="text-outline">·</span>
                    <span>Focus: {MACRO_PRESETS[job.presetKey]?.name || 'Balanced'}</span>
                  </p>

                  {isDraft && (isMissingDescription || isMissingSkills) && (
                    <p className="text-[11px] text-amber-700 flex items-center gap-1 pt-0.5">
                      <span className="material-symbols-outlined text-[14px]">info</span>
                      <span>
                        Missing {isMissingDescription ? 'description' : ''}
                        {isMissingDescription && isMissingSkills ? ' and ' : ''}
                        {isMissingSkills ? 'required skills' : ''}
                      </span>
                    </p>
                  )}
                </div>

                {/* Right: Actions */}
                <div className="flex items-center gap-1.5 shrink-0 justify-end">
                    {isDraft ? (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditModal(job)}
                          className="px-3 py-1.5 rounded-lg border border-outline-variant/80 hover:bg-surface-container text-xs font-semibold text-on-surface transition-colors"
                        >
                          Continue
                        </button>
                        <button
                          type="button"
                          onClick={() => handleQuickPublishDraft(job)}
                          className="px-3 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-semibold hover:opacity-90 transition-opacity inline-flex items-center gap-1"
                        >
                          <span>Publish</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteJobConfirm(job)}
                          className="p-1.5 rounded-lg text-secondary hover:text-red-600 hover:bg-red-50 transition-colors"
                          title="Discard Draft"
                          aria-label={`Discard draft ${job.title || 'Untitled Job'}`}
                        >
                          <span className="material-symbols-outlined text-[18px]">delete</span>
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => handleTogglePause(job)}
                          className="p-1.5 rounded-lg text-secondary hover:text-amber-700 hover:bg-amber-50 transition-colors"
                          title={isActive ? 'Pause Applications' : 'Resume Applications'}
                          aria-label={isActive ? `Pause ${job.title}` : `Resume ${job.title}`}
                        >
                          <span className="material-symbols-outlined text-[18px]">
                            {isActive ? 'pause_circle' : 'play_circle'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(job)}
                          className="p-1.5 rounded-lg text-secondary hover:text-primary hover:bg-surface-container transition-colors"
                          title="Edit Job"
                          aria-label={`Edit ${job.title}`}
                        >
                          <span className="material-symbols-outlined text-[18px]">edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteJobConfirm(job)}
                          className="p-1.5 rounded-lg text-secondary hover:text-red-600 hover:bg-red-50 transition-colors"
                          title="Delete Job"
                          aria-label={`Delete ${job.title}`}
                        >
                          <span className="material-symbols-outlined text-[18px]">delete</span>
                        </button>
                      </>
                    )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Client-side Pagination Bar */}
      {totalFiltered > 0 && (
        <div className="bg-surface-container-lowest border border-outline-variant/70 rounded-2xl px-4 py-3 shadow-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-xs text-secondary flex-wrap">
            <span>
              Showing <strong className="text-on-surface">{rangeStart}–{rangeEnd}</strong> of{' '}
              <strong className="text-on-surface">{totalFiltered}</strong> jobs
            </span>
            <div className="flex items-center gap-1.5 pl-3 border-l border-outline-variant/60">
              <span className="text-[11px] font-medium">Per page:</span>
              <select
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                className="px-2 py-1 rounded-lg text-xs font-semibold bg-surface-container border border-outline-variant/60 text-on-surface outline-hidden cursor-pointer"
              >
                {[5, 10].map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center gap-1 flex-wrap">
              <button
                type="button"
                onClick={() => handlePageChange(currentPage - 1)}
                disabled={currentPage <= 1}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-outline-variant/70 text-on-surface hover:bg-surface-container disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1 transition-colors"
              >
                <span className="material-symbols-outlined text-[15px]">chevron_left</span>
                <span className="hidden sm:inline">Previous</span>
              </button>

              {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => handlePageChange(num)}
                  aria-current={num === currentPage ? 'page' : undefined}
                  className={`min-w-[32px] h-8 px-2 rounded-lg text-xs font-semibold transition-colors ${
                    num === currentPage
                      ? 'bg-primary text-on-primary shadow-xs'
                      : 'text-secondary hover:bg-surface-container border border-transparent hover:border-outline-variant/60'
                  }`}
                >
                  {num}
                </button>
              ))}

              <button
                type="button"
                onClick={() => handlePageChange(currentPage + 1)}
                disabled={currentPage >= totalPages}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-outline-variant/70 text-on-surface hover:bg-surface-container disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1 transition-colors"
              >
                <span className="hidden sm:inline">Next</span>
                <span className="material-symbols-outlined text-[15px]">chevron_right</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
