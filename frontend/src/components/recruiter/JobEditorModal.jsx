import { useState } from 'react'
import { MACRO_PRESETS } from '../../constants/macroPresets'

/**
 * Two-step Create / Edit Job Modal extracted from JobManagement.jsx
 * Step 1: Role Basics & Compensation (INR ₹)
 * Step 2: Requirements, Skills & Evaluation Focus
 */
export default function JobEditorModal(props) {
  if (!props.isOpen) return null

  return (
    <JobEditorModalContent
      key={props.editingJob?.id || 'new-job'}
      {...props}
    />
  )
}

function JobEditorModalContent({
  editingJob,
  formData,
  setFormData,
  onClose,
  onPublish,
  onSaveDraft,
  onDeleteDraft,
}) {
  const [step, setStep] = useState(1)
  const [skillInput, setSkillInput] = useState('')
  const [prefSkillInput, setPrefSkillInput] = useState('')

  const handleAddSkill = (e) => {
    if ((e.key === 'Enter' || e.key === ',') && skillInput.trim()) {
      e.preventDefault()
      const val = skillInput.trim().replace(',', '')
      if (val && !formData.requiredSkills.includes(val)) {
        setFormData({ ...formData, requiredSkills: [...formData.requiredSkills, val] })
      }
      setSkillInput('')
    }
  }

  const handleRemoveSkill = (skillToRemove) => {
    setFormData({
      ...formData,
      requiredSkills: formData.requiredSkills.filter((s) => s !== skillToRemove),
    })
  }

  const handleAddPrefSkill = (e) => {
    if ((e.key === 'Enter' || e.key === ',') && prefSkillInput.trim()) {
      e.preventDefault()
      const val = prefSkillInput.trim().replace(',', '')
      if (val && !formData.preferredSkills.includes(val)) {
        setFormData({ ...formData, preferredSkills: [...formData.preferredSkills, val] })
      }
      setPrefSkillInput('')
    }
  }

  const handleRemovePrefSkill = (skillToRemove) => {
    setFormData({
      ...formData,
      preferredSkills: formData.preferredSkills.filter((s) => s !== skillToRemove),
    })
  }

  const handleFormSubmit = (e) => {
    e.preventDefault()
    if (!formData.title?.trim()) {
      setStep(1)
      return
    }
    onPublish(e)
  }

  const isPublishedEdit = Boolean(editingJob && editingJob.status !== 'DRAFT')

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-on-surface/40 backdrop-blur-sm overflow-y-auto">
      <div className="bg-surface-container-lowest rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-outline-variant space-y-5 my-8">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-outline-variant">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-on-surface">
                {editingJob
                  ? editingJob.status === 'DRAFT'
                    ? 'Edit Job Draft'
                    : 'Edit Job'
                  : 'Create New Job'}
              </h2>
              {editingJob?.status === 'DRAFT' && (
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                  Draft
                </span>
              )}
            </div>
            <p className="text-xs text-on-surface-variant mt-0.5">
              Save as draft anytime, or publish to start receiving applications
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-secondary hover:bg-surface-container"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {/* 2-Step Tab Switcher */}
        <div className="grid grid-cols-2 gap-2 p-1 bg-surface-container-low rounded-xl border border-outline-variant/60">
          {[
            { num: 1, label: '1. Role Basics & Pay', icon: 'badge' },
            { num: 2, label: '2. Requirements & Focus', icon: 'tune' },
          ].map((tab) => (
            <button
              key={tab.num}
              type="button"
              onClick={() => setStep(tab.num)}
              className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                step === tab.num
                  ? 'bg-surface-container-lowest text-primary shadow-subtle border border-outline-variant/60'
                  : 'text-secondary hover:text-on-surface'
              }`}
            >
              <span className="material-symbols-outlined text-[15px]">{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        <form onSubmit={handleFormSubmit} className="space-y-4 text-xs">
          {step === 1 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="font-semibold text-on-surface">Job Title *</label>
                  <input
                    type="text"
                    required
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    placeholder="e.g. Senior Distributed Systems Engineer"
                    className="w-full bg-surface-container-low border border-outline-variant rounded-lg p-2 text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-on-surface">Department</label>
                  <input
                    type="text"
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    placeholder="e.g. Core Infrastructure"
                    className="w-full bg-surface-container-low border border-outline-variant rounded-lg p-2 text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <label className="font-semibold text-on-surface">Location</label>
                  <input
                    type="text"
                    value={formData.location}
                    onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                    placeholder="e.g. Bengaluru, Karnataka or Remote"
                    className="w-full bg-surface-container-low border border-outline-variant rounded-lg p-2 text-on-surface"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-on-surface">Work Mode</label>
                  <select
                    value={formData.workMode}
                    onChange={(e) => setFormData({ ...formData, workMode: e.target.value })}
                    className="w-full bg-surface-container-low border border-outline-variant rounded-lg p-2 text-on-surface"
                  >
                    <option value="Remote">Remote</option>
                    <option value="Hybrid">Hybrid</option>
                    <option value="Onsite">Onsite</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-on-surface">Employment Type</label>
                  <select
                    value={formData.employmentType}
                    onChange={(e) => setFormData({ ...formData, employmentType: e.target.value })}
                    className="w-full bg-surface-container-low border border-outline-variant rounded-lg p-2 text-on-surface"
                  >
                    <option value="Full-time">Full-time</option>
                    <option value="Part-time">Part-time</option>
                    <option value="Contract">Contract</option>
                    <option value="Internship">Internship</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="font-semibold text-on-surface">Min Salary (₹)</label>
                  <input
                    type="number"
                    step="50000"
                    min="0"
                    value={formData.minSalary}
                    onChange={(e) => setFormData({ ...formData, minSalary: parseInt(e.target.value, 10) || 0 })}
                    className="w-full bg-surface-container-low border border-outline-variant rounded-lg p-2 text-on-surface"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-on-surface">Max Salary (₹)</label>
                  <input
                    type="number"
                    step="50000"
                    min="0"
                    value={formData.maxSalary}
                    onChange={(e) => setFormData({ ...formData, maxSalary: parseInt(e.target.value, 10) || 0 })}
                    className="w-full bg-surface-container-low border border-outline-variant rounded-lg p-2 text-on-surface"
                  />
                </div>
              </div>

              {/* Application Intake Status Toggle */}
              <div className="flex items-center justify-between p-3.5 rounded-xl bg-surface-container-low border border-outline-variant">
                <div>
                  <span className="text-xs font-bold text-on-surface block">Application Intake</span>
                  <span className="text-[11px] text-on-surface-variant">
                    {formData.isActive
                      ? 'Accepting new applicant submissions upon publishing'
                      : 'Intake paused — candidates cannot submit applications'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, isActive: !formData.isActive })}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all shadow-sm ${
                    formData.isActive
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                      : 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
                  }`}
                >
                  <span className="material-symbols-outlined text-[16px]">
                    {formData.isActive ? 'pause_circle' : 'play_circle'}
                  </span>
                  <span>{formData.isActive ? 'Pause Applications' : 'Accept Applications'}</span>
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="font-semibold text-on-surface">Min Experience (Yrs)</label>
                  <input
                    type="number"
                    min="0"
                    max="30"
                    value={formData.minExperience}
                    onChange={(e) => setFormData({ ...formData, minExperience: parseInt(e.target.value, 10) || 0 })}
                    className="w-full bg-surface-container-low border border-outline-variant rounded-lg p-2 text-on-surface"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-on-surface">Max Experience (Yrs)</label>
                  <input
                    type="number"
                    min="0"
                    max="30"
                    value={formData.maxExperience}
                    onChange={(e) => setFormData({ ...formData, maxExperience: parseInt(e.target.value, 10) || 0 })}
                    className="w-full bg-surface-container-low border border-outline-variant rounded-lg p-2 text-on-surface"
                  />
                </div>
              </div>

              {/* Scoring Preset */}
              <div className="space-y-1 bg-surface-container-low p-3 rounded-xl border border-outline-variant">
                <label className="font-bold text-on-surface flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-primary text-[16px]">tune</span>
                  Default Evaluation Focus
                </label>
                <select
                  value={formData.presetKey}
                  onChange={(e) => setFormData({ ...formData, presetKey: e.target.value })}
                  className="w-full bg-surface-container-lowest border border-outline-variant rounded-lg p-2 text-on-surface mt-1"
                >
                  {Object.values(MACRO_PRESETS).filter((preset) => preset.key !== 'custom' || formData.presetKey === 'custom').map((preset) => (
                    <option key={preset.key} value={preset.key}>
                      {preset.name} — {preset.description}
                    </option>
                  ))}
                </select>
              </div>

              {/* Required Skills Chips */}
              <div className="space-y-1.5">
                <label className="font-semibold text-on-surface">
                  Required Skills (Type &amp; press Enter)
                </label>
                <div className="flex flex-wrap items-center gap-1.5 p-2 bg-surface-container-low border border-outline-variant rounded-lg min-h-[42px]">
                  {formData.requiredSkills.map((sk) => (
                    <span
                      key={sk}
                      className="px-2 py-1 rounded bg-primary-container text-on-primary text-[11px] font-semibold flex items-center gap-1"
                    >
                      {sk}
                      <button
                        type="button"
                        onClick={() => handleRemoveSkill(sk)}
                        className="hover:text-error"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                  <input
                    type="text"
                    value={skillInput}
                    onChange={(e) => setSkillInput(e.target.value)}
                    onKeyDown={handleAddSkill}
                    placeholder={formData.requiredSkills.length === 0 ? 'Type skill and press Enter...' : ''}
                    className="flex-1 bg-transparent border-none text-xs focus:outline-none min-w-[120px]"
                  />
                </div>
              </div>

              {/* Preferred Skills Chips */}
              <div className="space-y-1.5">
                <label className="font-semibold text-on-surface">
                  Preferred / Nice-to-Have Skills
                </label>
                <div className="flex flex-wrap items-center gap-1.5 p-2 bg-surface-container-low border border-outline-variant rounded-lg min-h-[42px]">
                  {formData.preferredSkills.map((sk) => (
                    <span
                      key={sk}
                      className="px-2 py-1 rounded bg-surface-container text-secondary text-[11px] font-medium flex items-center gap-1"
                    >
                      {sk}
                      <button
                        type="button"
                        onClick={() => handleRemovePrefSkill(sk)}
                        className="hover:text-error"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                  <input
                    type="text"
                    value={prefSkillInput}
                    onChange={(e) => setPrefSkillInput(e.target.value)}
                    onKeyDown={handleAddPrefSkill}
                    placeholder="Type preferred skill and press Enter..."
                    className="flex-1 bg-transparent border-none text-xs focus:outline-none min-w-[120px]"
                  />
                </div>
              </div>

              {/* Description */}
              <div className="space-y-1">
                <label className="font-semibold text-on-surface">Job Description &amp; Responsibilities</label>
                <textarea
                  rows="3"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Outline key expectations, scope, and technical responsibilities..."
                  className="w-full bg-surface-container-low border border-outline-variant rounded-lg p-2 text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>
            </div>
          )}

          {/* Footer Navigation & Submit Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-outline-variant">
            <div className="flex items-center gap-2">
              {editingJob?.status === 'DRAFT' && (
                <button
                  type="button"
                  onClick={() => onDeleteDraft(editingJob)}
                  className="px-3 py-2 rounded-lg text-error hover:bg-error-container/30 text-xs font-semibold flex items-center gap-1"
                >
                  <span className="material-symbols-outlined text-[16px]">delete</span>
                  <span>Discard Draft</span>
                </button>
              )}
              {step === 2 && (
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-3 py-2 rounded-lg border border-outline-variant text-secondary hover:bg-surface-container font-semibold flex items-center gap-1"
                >
                  <span className="material-symbols-outlined text-[15px]">arrow_back</span>
                  <span>Role Basics</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={onClose}
                className="px-3.5 py-2 rounded-lg border border-outline-variant text-secondary hover:bg-surface-container font-semibold"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={onSaveDraft}
                className="px-3.5 py-2 rounded-lg bg-surface-container text-on-surface border border-outline-variant font-semibold hover:bg-surface-container-high transition-colors flex items-center gap-1.5 shadow-sm"
              >
                <span className="material-symbols-outlined text-[16px]">save</span>
                <span>Save as Draft</span>
              </button>

              {step === 1 ? (
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="px-4 py-2 rounded-lg bg-primary text-on-primary font-semibold hover:opacity-95 shadow-sm flex items-center gap-1.5"
                >
                  <span>Next: Requirements</span>
                  <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                </button>
              ) : (
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-primary text-on-primary font-semibold hover:opacity-95 shadow-sm flex items-center gap-1.5"
                >
                  <span className="material-symbols-outlined text-[16px]">
                    {isPublishedEdit ? 'check' : 'publish'}
                  </span>
                  <span>{isPublishedEdit ? 'Save Changes' : 'Publish Job'}</span>
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}
