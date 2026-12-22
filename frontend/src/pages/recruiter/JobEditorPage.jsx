import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useUIStore } from '../../store/uiStore'
import { useRecruiterStore } from '../../store/recruiterStore'
import { api } from '../../services/api'
import { MACRO_PRESETS } from '../../constants/macroPresets'

const EMPTY_FORM = {
  title: '',
  department: '',
  location: '',
  workMode: 'HYBRID',
  employmentType: 'FULL_TIME',
  minExperience: '',
  maxExperience: '',
  minSalary: '',
  maxSalary: '',
  education: '',
  requiredSkills: [],
  preferredSkills: [],
  description: '',
  presetKey: 'balanced',
  isActive: true,
}

function normalizeWorkModeValue(value) {
  const upper = String(value || 'HYBRID').toUpperCase()
  return ['REMOTE', 'HYBRID', 'ONSITE'].includes(upper) ? upper : 'HYBRID'
}

function normalizeEmploymentTypeValue(value) {
  const upper = String(value || 'FULL_TIME').toUpperCase().replace('-', '_')
  return ['FULL_TIME', 'PART_TIME', 'INTERNSHIP'].includes(upper) ? upper : 'FULL_TIME'
}

function jobToForm(job) {
  const currentStatus = job.status || (job.isActive ? 'ACTIVE' : 'PAUSED')
  return {
    title: job.title || '',
    department: job.department || '',
    location: job.location || '',
    workMode: normalizeWorkModeValue(job.workMode),
    employmentType: normalizeEmploymentTypeValue(job.employmentType),
    minExperience: job.minExperience ?? '',
    maxExperience: job.maxExperience ?? '',
    minSalary: job.minSalary ?? '',
    maxSalary: job.maxSalary ?? '',
    education: job.education || '',
    requiredSkills: Array.isArray(job.requiredSkills) ? job.requiredSkills : [],
    preferredSkills: Array.isArray(job.preferredSkills) ? job.preferredSkills : [],
    description: job.description || '',
    presetKey: job.presetKey || job.rankingConfig?.preset || 'balanced',
    isActive: currentStatus === 'ACTIVE',
  }
}

function mergeSkills(existing, rawInput) {
  const additions = rawInput
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  if (additions.length === 0) return existing
  const seen = new Set(existing.map((s) => s.toLowerCase()))
  const next = [...existing]
  for (const skill of additions) {
    const key = skill.toLowerCase()
    if (!seen.has(key)) {
      seen.add(key)
      next.push(skill)
    }
  }
  return next
}

function SkillListInput({
  id,
  label,
  helper,
  skills,
  inputValue,
  onInputChange,
  onChangeSkills,
  placeholder,
  variant = 'required',
}) {
  const commit = () => {
    if (!inputValue.trim()) return
    onChangeSkills(mergeSkills(skills, inputValue))
    onInputChange('')
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault()
      commit()
    }
  }

  const handleRemove = (skillToRemove) => {
    onChangeSkills(skills.filter((s) => s !== skillToRemove))
  }

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2 flex-wrap">
        <label htmlFor={id} className="text-xs font-semibold text-on-surface">
          {label}
        </label>
        {helper && <span className="text-[11px] text-secondary">{helper}</span>}
      </div>

      <div className="flex items-center gap-2">
        <input
          id={id}
          type="text"
          value={inputValue}
          onChange={(e) => onInputChange(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={commit}
          placeholder={placeholder}
          className="flex-1 bg-surface-container-low border border-outline-variant/80 rounded-xl px-3 py-2 text-xs text-on-surface focus:bg-surface-container-lowest focus:border-primary outline-hidden transition-colors"
        />
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={commit}
          disabled={!inputValue.trim()}
          className="px-3.5 py-2 rounded-xl border border-outline-variant/80 text-xs font-semibold text-on-surface hover:bg-surface-container disabled:opacity-40 disabled:cursor-not-allowed transition-colors shrink-0"
        >
          Add
        </button>
      </div>

      {skills.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {skills.map((skill) => (
            <span
              key={skill}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 border ${
                variant === 'required'
                  ? 'bg-blue-50 text-primary border-blue-200/80'
                  : 'bg-surface-container text-secondary border-outline-variant/60'
              }`}
            >
              <span>{skill}</span>
              <button
                type="button"
                onClick={() => handleRemove(skill)}
                aria-label={`Remove ${skill}`}
                className="text-current opacity-60 hover:opacity-100 leading-none"
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

export default function JobEditorPage() {
  const { id } = useParams()
  const isEditMode = Boolean(id)
  const navigate = useNavigate()
  const { setPageTitle } = useUIStore()
  const { jobs, createJob, updateJob, deleteJob, fetchRecruiterData } = useRecruiterStore()

  const [formData, setFormData] = useState(EMPTY_FORM)
  const [editingJob, setEditingJob] = useState(null)
  const [loadingJob, setLoadingJob] = useState(isEditMode)
  const [loadError, setLoadError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [reqSkillInput, setReqSkillInput] = useState('')
  const [prefSkillInput, setPrefSkillInput] = useState('')

  useEffect(() => {
    setPageTitle(isEditMode ? 'Edit Job Posting' : 'Create New Job')
    fetchRecruiterData()
  }, [isEditMode, setPageTitle, fetchRecruiterData])

  useEffect(() => {
    if (!isEditMode) {
      setEditingJob(null)
      setFormData(EMPTY_FORM)
      setLoadingJob(false)
      setLoadError('')
      return
    }

    const cached = jobs.find((j) => j.id === id)
    if (cached) {
      setEditingJob(cached)
      setFormData(jobToForm(cached))
      setLoadingJob(false)
      setLoadError('')
      return
    }

    let cancelled = false
    async function loadJob() {
      setLoadingJob(true)
      setLoadError('')
      try {
        const fetched = await api.getJobById(id)
        if (!cancelled) {
          setEditingJob(fetched)
          setFormData(jobToForm(fetched))
        }
      } catch (err) {
        if (!cancelled) {
          setLoadError(err.message || 'Unable to load job posting')
        }
      } finally {
        if (!cancelled) setLoadingJob(false)
      }
    }

    loadJob()
    return () => {
      cancelled = true
    }
  }, [id, isEditMode]) // eslint-disable-line react-hooks/exhaustive-deps

  const updateField = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
    setFieldErrors((prev) => {
      if (!prev[field]) return prev
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  const buildNormalizedPayload = (status) => {
    const requiredSkills = mergeSkills(formData.requiredSkills, reqSkillInput)
    const preferredSkills = mergeSkills(formData.preferredSkills, prefSkillInput)

    const minExp = formData.minExperience === '' ? 0 : Number(formData.minExperience)
    const maxExp = formData.maxExperience === '' ? undefined : Number(formData.maxExperience)
    const minSal = formData.minSalary === '' ? undefined : Number(formData.minSalary)
    const maxSal = formData.maxSalary === '' ? undefined : Number(formData.maxSalary)

    return {
      title: formData.title.trim(),
      department: formData.department.trim(),
      location: formData.location.trim(),
      workMode: normalizeWorkModeValue(formData.workMode),
      employmentType: normalizeEmploymentTypeValue(formData.employmentType),
      minExperience: minExp,
      maxExperience: maxExp,
      minSalary: minSal,
      maxSalary: maxSal,
      education: formData.education.trim(),
      requiredSkills,
      preferredSkills,
      description: formData.description.trim(),
      presetKey: formData.presetKey || 'balanced',
      status,
      isActive: status === 'ACTIVE',
    }
  }

  const validatePayload = (payload) => {
    const errors = {}
    if (!payload.title) {
      errors.title = 'Job title is required.'
    }
    if (
      payload.maxExperience !== undefined &&
      !Number.isNaN(payload.minExperience) &&
      !Number.isNaN(payload.maxExperience) &&
      payload.maxExperience < payload.minExperience
    ) {
      errors.maxExperience = 'Max experience cannot be less than min experience.'
    }
    if (
      payload.minSalary !== undefined &&
      payload.maxSalary !== undefined &&
      !Number.isNaN(payload.minSalary) &&
      !Number.isNaN(payload.maxSalary) &&
      payload.maxSalary < payload.minSalary
    ) {
      errors.maxSalary = 'Max salary cannot be less than min salary.'
    }
    return errors
  }

  const submitWithStatus = async (status) => {
    setErrorMsg('')
    const payload = buildNormalizedPayload(status)
    const errors = validatePayload(payload)
    setFieldErrors(errors)

    if (Object.keys(errors).length > 0) {
      setErrorMsg('Please fix the highlighted fields before continuing.')
      return
    }

    // Sync any auto-committed trailing skill inputs into form state
    setFormData((prev) => ({
      ...prev,
      requiredSkills: payload.requiredSkills,
      preferredSkills: payload.preferredSkills,
    }))
    setReqSkillInput('')
    setPrefSkillInput('')

    setSubmitting(true)
    try {
      if (isEditMode) {
        await updateJob(id, payload)
      } else {
        await createJob(payload)
      }
      navigate('/recruiter/jobs')
    } catch (err) {
      setErrorMsg(err.message || 'Failed to save job posting.')
    } finally {
      setSubmitting(false)
    }
  }

  const handlePublish = (e) => {
    e.preventDefault()
    const targetStatus = formData.isActive ? 'ACTIVE' : 'PAUSED'
    submitWithStatus(targetStatus)
  }

  const handleSaveDraft = () => {
    submitWithStatus('DRAFT')
  }

  const handleDiscardDraft = async () => {
    if (!editingJob) return
    if (!window.confirm(`Discard draft "${editingJob.title || 'Untitled Job'}"? This cannot be undone.`)) {
      return
    }
    setSubmitting(true)
    try {
      await deleteJob(editingJob.id)
      navigate('/recruiter/jobs')
    } catch (err) {
      setErrorMsg(err.message || 'Failed to discard draft.')
      setSubmitting(false)
    }
  }

  if (loadingJob) {
    return (
      <div className="p-8 max-w-5xl mx-auto py-24 text-center space-y-3">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-xs font-semibold text-secondary">Loading job posting...</p>
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="p-8 max-w-xl mx-auto my-12 text-center space-y-4">
        <p className="text-sm font-bold text-on-surface">Could not load job posting</p>
        <p className="text-xs text-secondary">{loadError}</p>
        <Link
          to="/recruiter/jobs"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-semibold"
        >
          <span className="material-symbols-outlined text-[16px]">arrow_back</span>
          Back to Job Postings
        </Link>
      </div>
    )
  }

  const isDraftEdit = editingJob?.status === 'DRAFT'
  const isPublishedEdit = Boolean(editingJob && !isDraftEdit)

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-5xl mx-auto pb-24 space-y-5">
      {/* Top Breadcrumb */}
      <div className="flex items-center justify-between gap-4">
        <Link
          to="/recruiter/jobs"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-secondary hover:text-primary transition-colors"
        >
          <span className="material-symbols-outlined text-[16px]">arrow_back</span>
          <span>Back to Job Postings</span>
        </Link>
      </div>

      {/* Unified Form Sheet */}
      <form
        onSubmit={handlePublish}
        noValidate
        className="bg-surface-container-lowest rounded-2xl border border-outline-variant/80 shadow-card overflow-hidden"
      >
        {/* Header */}
        <header className="p-6 sm:p-8 border-b border-outline-variant/60 bg-gradient-to-r from-surface-container-lowest via-surface-container-lowest to-surface-container-low/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-bold text-on-surface tracking-tight">
                {isEditMode
                  ? isDraftEdit
                    ? 'Edit Job Draft'
                    : 'Edit Job Posting'
                  : 'Create New Job'}
              </h1>
              {isDraftEdit && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-surface-container text-secondary">
                  Draft
                </span>
              )}
            </div>
            <p className="text-xs text-secondary">
              Save as a private draft anytime, or publish to start receiving applications.
            </p>
          </div>
        </header>

        {errorMsg && (
          <div className="mx-6 sm:mx-8 mt-6 bg-red-50 border border-red-200 text-red-700 text-xs p-3.5 rounded-xl flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px]">error</span>
            <span className="font-medium">{errorMsg}</span>
          </div>
        )}

        {/* Section 1: Role Basics */}
        <section className="p-6 sm:p-8 border-b border-outline-variant/60 grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-8">
          <div className="md:col-span-3">
            <h2 className="text-sm font-bold text-on-surface">Role Basics</h2>
          </div>

          <div className="md:col-span-9 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="job-title" className="text-xs font-semibold text-on-surface block">
                  Job Title <span className="text-red-500">*</span>
                </label>
                <input
                  id="job-title"
                  type="text"
                  value={formData.title}
                  onChange={(e) => updateField('title', e.target.value)}
                  placeholder="e.g. Senior Backend Engineer"
                  className={`w-full bg-surface-container-low border rounded-xl px-3 py-2 text-xs text-on-surface focus:bg-surface-container-lowest outline-hidden transition-colors ${
                    fieldErrors.title
                      ? 'border-red-400 focus:border-red-500'
                      : 'border-outline-variant/80 focus:border-primary'
                  }`}
                />
                {fieldErrors.title && (
                  <p className="text-[11px] text-red-600">{fieldErrors.title}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="job-dept" className="text-xs font-semibold text-on-surface block">
                  Department
                </label>
                <input
                  id="job-dept"
                  type="text"
                  value={formData.department}
                  onChange={(e) => updateField('department', e.target.value)}
                  placeholder="e.g. Platform Engineering"
                  className="w-full bg-surface-container-low border border-outline-variant/80 rounded-xl px-3 py-2 text-xs text-on-surface focus:bg-surface-container-lowest focus:border-primary outline-hidden transition-colors"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="job-location" className="text-xs font-semibold text-on-surface block">
                  Location
                </label>
                <input
                  id="job-location"
                  type="text"
                  value={formData.location}
                  onChange={(e) => updateField('location', e.target.value)}
                  placeholder="e.g. Bengaluru or Remote"
                  className="w-full bg-surface-container-low border border-outline-variant/80 rounded-xl px-3 py-2 text-xs text-on-surface focus:bg-surface-container-lowest focus:border-primary outline-hidden transition-colors"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="job-work-mode" className="text-xs font-semibold text-on-surface block">
                  Work Mode
                </label>
                <select
                  id="job-work-mode"
                  value={formData.workMode}
                  onChange={(e) => updateField('workMode', e.target.value)}
                  className="w-full bg-surface-container-low border border-outline-variant/80 rounded-xl px-3 py-2 text-xs text-on-surface focus:bg-surface-container-lowest focus:border-primary outline-hidden transition-colors"
                >
                  <option value="REMOTE">Remote</option>
                  <option value="HYBRID">Hybrid</option>
                  <option value="ONSITE">Onsite</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="job-employment-type" className="text-xs font-semibold text-on-surface block">
                  Employment Type
                </label>
                <select
                  id="job-employment-type"
                  value={formData.employmentType}
                  onChange={(e) => updateField('employmentType', e.target.value)}
                  className="w-full bg-surface-container-low border border-outline-variant/80 rounded-xl px-3 py-2 text-xs text-on-surface focus:bg-surface-container-lowest focus:border-primary outline-hidden transition-colors"
                >
                  <option value="FULL_TIME">Full-time</option>
                  <option value="PART_TIME">Part-time</option>
                  <option value="INTERNSHIP">Internship</option>
                </select>
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: Compensation & Experience */}
        <section className="p-6 sm:p-8 border-b border-outline-variant/60 grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-8">
          <div className="md:col-span-3">
            <h2 className="text-sm font-bold text-on-surface">Compensation &amp; Experience</h2>
          </div>

          <div className="md:col-span-9 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="job-min-salary" className="text-xs font-semibold text-on-surface block">
                  Min Salary (₹ / year)
                </label>
                <input
                  id="job-min-salary"
                  type="number"
                  min="0"
                  step="50000"
                  value={formData.minSalary}
                  onChange={(e) => updateField('minSalary', e.target.value)}
                  placeholder="e.g. 1200000"
                  className="w-full bg-surface-container-low border border-outline-variant/80 rounded-xl px-3 py-2 text-xs text-on-surface focus:bg-surface-container-lowest focus:border-primary outline-hidden transition-colors"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="job-max-salary" className="text-xs font-semibold text-on-surface block">
                  Max Salary (₹ / year)
                </label>
                <input
                  id="job-max-salary"
                  type="number"
                  min="0"
                  step="50000"
                  value={formData.maxSalary}
                  onChange={(e) => updateField('maxSalary', e.target.value)}
                  placeholder="e.g. 1800000"
                  className={`w-full bg-surface-container-low border rounded-xl px-3 py-2 text-xs text-on-surface focus:bg-surface-container-lowest outline-hidden transition-colors ${
                    fieldErrors.maxSalary
                      ? 'border-red-400 focus:border-red-500'
                      : 'border-outline-variant/80 focus:border-primary'
                  }`}
                />
                {fieldErrors.maxSalary && (
                  <p className="text-[11px] text-red-600">{fieldErrors.maxSalary}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="job-min-exp" className="text-xs font-semibold text-on-surface block">
                  Min Experience (Years)
                </label>
                <input
                  id="job-min-exp"
                  type="number"
                  min="0"
                  max="30"
                  value={formData.minExperience}
                  onChange={(e) => updateField('minExperience', e.target.value)}
                  placeholder="e.g. 2"
                  className="w-full bg-surface-container-low border border-outline-variant/80 rounded-xl px-3 py-2 text-xs text-on-surface focus:bg-surface-container-lowest focus:border-primary outline-hidden transition-colors"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="job-max-exp" className="text-xs font-semibold text-on-surface block">
                  Max Experience (Years)
                </label>
                <input
                  id="job-max-exp"
                  type="number"
                  min="0"
                  max="30"
                  value={formData.maxExperience}
                  onChange={(e) => updateField('maxExperience', e.target.value)}
                  placeholder="e.g. 5"
                  className={`w-full bg-surface-container-low border rounded-xl px-3 py-2 text-xs text-on-surface focus:bg-surface-container-lowest outline-hidden transition-colors ${
                    fieldErrors.maxExperience
                      ? 'border-red-400 focus:border-red-500'
                      : 'border-outline-variant/80 focus:border-primary'
                  }`}
                />
                {fieldErrors.maxExperience && (
                  <p className="text-[11px] text-red-600">{fieldErrors.maxExperience}</p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="job-education" className="text-xs font-semibold text-on-surface block">
                Education
              </label>
              <input
                id="job-education"
                type="text"
                value={formData.education}
                onChange={(e) => updateField('education', e.target.value)}
                placeholder="e.g. Bachelor's in Computer Science or equivalent experience"
                className="w-full bg-surface-container-low border border-outline-variant/80 rounded-xl px-3 py-2 text-xs text-on-surface focus:bg-surface-container-lowest focus:border-primary outline-hidden transition-colors"
              />
            </div>
          </div>
        </section>

        {/* Section 3: Skills & Description */}
        <section className="p-6 sm:p-8 border-b border-outline-variant/60 grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-8">
          <div className="md:col-span-3">
            <h2 className="text-sm font-bold text-on-surface">Skills &amp; Description</h2>
          </div>

          <div className="md:col-span-9 space-y-5">
            <SkillListInput
              id="job-required-skills"
              label="Required Skills"
              helper="Used for candidate scoring"
              skills={formData.requiredSkills}
              inputValue={reqSkillInput}
              onInputChange={setReqSkillInput}
              onChangeSkills={(next) => updateField('requiredSkills', next)}
              placeholder="Type a skill (or comma-separated list) and press Enter"
              variant="required"
            />

            <SkillListInput
              id="job-preferred-skills"
              label="Preferred / Nice-to-Have Skills"
              skills={formData.preferredSkills}
              inputValue={prefSkillInput}
              onInputChange={setPrefSkillInput}
              onChangeSkills={(next) => updateField('preferredSkills', next)}
              placeholder="e.g. GraphQL, Kubernetes"
              variant="preferred"
            />

            <div className="space-y-1.5">
              <label htmlFor="job-description" className="text-xs font-semibold text-on-surface block">
                Job Description &amp; Responsibilities
              </label>
              <textarea
                id="job-description"
                rows={7}
                value={formData.description}
                onChange={(e) => updateField('description', e.target.value)}
                placeholder="Outline key responsibilities, technical scope, team context, and what success looks like in this role..."
                className="w-full bg-surface-container-low border border-outline-variant/80 rounded-xl px-3 py-2.5 text-xs leading-relaxed text-on-surface focus:bg-surface-container-lowest focus:border-primary outline-hidden transition-colors resize-y"
              />
            </div>
          </div>
        </section>

        {/* Section 4: Evaluation Focus & Intake */}
        <section className="p-6 sm:p-8 border-b border-outline-variant/60 grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-8">
          <div className="md:col-span-3">
            <h2 className="text-sm font-bold text-on-surface">Evaluation &amp; Intake</h2>
          </div>

          <div className="md:col-span-9 space-y-5">
            <div className="space-y-1.5">
              <label htmlFor="job-preset" className="text-xs font-semibold text-on-surface block">
                Default Evaluation Focus
              </label>
              <select
                id="job-preset"
                value={formData.presetKey}
                onChange={(e) => updateField('presetKey', e.target.value)}
                className="w-full bg-surface-container-low border border-outline-variant/80 rounded-xl px-3 py-2 text-xs text-on-surface focus:bg-surface-container-lowest focus:border-primary outline-hidden transition-colors"
              >
                {Object.values(MACRO_PRESETS)
                  .filter((preset) => preset.key !== 'custom' || formData.presetKey === 'custom')
                  .map((preset) => (
                    <option key={preset.key} value={preset.key}>
                      {preset.name} — {preset.description}
                    </option>
                  ))}
              </select>
            </div>

            <label className="flex items-start gap-3 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={formData.isActive}
                onChange={(e) => updateField('isActive', e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded border-outline-variant accent-primary cursor-pointer"
              />
              <span className="space-y-0.5">
                <span className="text-xs font-semibold text-on-surface block">
                  Open for applications immediately
                </span>
                <span className="text-[11px] text-secondary block">
                  Uncheck to publish this role in a paused state until you are ready to accept submissions.
                </span>
              </span>
            </label>
          </div>
        </section>

        {/* Action Footer */}
        <footer className="px-6 sm:px-8 py-4 bg-surface-container-low/40 flex flex-wrap items-center justify-between gap-3">
          <div>
            {isDraftEdit ? (
              <button
                type="button"
                disabled={submitting}
                onClick={handleDiscardDraft}
                className="px-3 py-2 rounded-xl text-xs font-semibold text-red-600 hover:bg-red-50 transition-colors inline-flex items-center gap-1 disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-[16px]">delete</span>
                Discard Draft
              </button>
            ) : (
              <Link
                to="/recruiter/jobs"
                className="px-3.5 py-2 rounded-xl border border-outline-variant/80 text-xs font-semibold text-secondary hover:bg-surface-container transition-colors inline-block"
              >
                Cancel
              </Link>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            {!isPublishedEdit && (
              <button
                type="button"
                disabled={submitting}
                onClick={handleSaveDraft}
                className="px-4 py-2 rounded-xl border border-outline-variant/80 bg-surface-container-lowest text-xs font-semibold text-on-surface hover:bg-surface-container transition-colors disabled:opacity-50"
              >
                Save as Draft
              </button>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:opacity-90 transition-opacity inline-flex items-center gap-1.5 disabled:opacity-60 shadow-xs"
            >
              {submitting && (
                <span className="material-symbols-outlined text-[14px] animate-spin">
                  progress_activity
                </span>
              )}
              <span>
                {isPublishedEdit
                  ? 'Save Changes'
                  : formData.isActive
                  ? 'Publish Job'
                  : 'Save as Paused'}
              </span>
            </button>
          </div>
        </footer>
      </form>
    </div>
  )
}
