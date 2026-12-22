import { useState, useEffect } from 'react'

export default function ApplicationPersonalNote({ applicationId, personalNote, onSave }) {
  const existingText = personalNote?.noteText || ''
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(existingText)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [savedNotice, setSavedNotice] = useState(false)

  useEffect(() => {
    if (!editing) {
      setDraft(existingText)
    }
  }, [existingText, editing])

  async function handleSave(nextText) {
    setSaving(true)
    setError('')
    try {
      await onSave({ applicationId, noteText: nextText.trim() ? nextText.trim() : null })
      setEditing(false)
      setSavedNotice(true)
      setTimeout(() => setSavedNotice(false), 2000)
    } catch (err) {
      setError(err?.message || 'Could not save note. Try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5">
          <span className="material-symbols-outlined text-[16px] text-secondary">sticky_note_2</span>
          <span className="text-xs font-bold text-on-surface">Personal Notes</span>
          <span className="text-[11px] text-secondary">· Private to you</span>
          {savedNotice && (
            <span className="text-[11px] font-semibold text-emerald-700 inline-flex items-center gap-0.5 ml-1">
              <span className="material-symbols-outlined text-[13px]">check</span>
              Saved
            </span>
          )}
        </div>
        {!editing && (
          <button
            type="button"
            onClick={() => {
              setDraft(existingText)
              setError('')
              setEditing(true)
            }}
            className="text-xs font-semibold text-primary hover:underline"
          >
            {existingText ? 'Edit note' : 'Add note'}
          </button>
        )}
      </div>

      {editing ? (
        <div className="space-y-2">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={2000}
            rows={3}
            disabled={saving}
            placeholder="Jot down referrals, interview prep, salary discussed, or next steps..."
            className="w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3 py-2 text-xs text-on-surface leading-relaxed focus:border-primary outline-hidden resize-y"
          />
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-[11px] text-secondary">{draft.length}/2000</span>
            <div className="flex items-center gap-2">
              {existingText && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSave('')}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-red-600 hover:bg-red-50 transition-colors disabled:opacity-50"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  setDraft(existingText)
                  setError('')
                  setEditing(false)
                }}
                className="px-3 py-1.5 rounded-lg border border-outline-variant text-xs font-semibold text-secondary hover:bg-surface-container transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave(draft)}
                className="px-3.5 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-semibold hover:opacity-90 transition-opacity disabled:opacity-60 inline-flex items-center gap-1"
              >
                {saving && (
                  <span className="material-symbols-outlined text-[13px] animate-spin">progress_activity</span>
                )}
                Save note
              </button>
            </div>
          </div>
          {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
        </div>
      ) : existingText ? (
        <p className="text-xs text-on-surface-variant leading-relaxed whitespace-pre-line bg-surface-container-low/50 rounded-xl px-3.5 py-2.5">
          {existingText}
        </p>
      ) : (
        <p className="text-xs text-secondary italic">
          No notes yet. Add interview details, referral names, or salary notes.
        </p>
      )}
    </div>
  )
}
