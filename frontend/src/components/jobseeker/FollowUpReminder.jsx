import { useState } from 'react'
import { useSetFollowUpMutation } from '../../store/seekerApi'

const linkStyle = 'focus-ring rounded text-xs font-semibold text-primary hover:underline disabled:opacity-60'
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' })

export default function FollowUpReminder({ userId, applicationId, dueOn, jobTitle, overdue = false }) {
  const [draftDate, setDraftDate] = useState(null)
  const [setFollowUp, { isLoading, error, reset }] = useSetFollowUpMutation()

  async function save(date) {
    const result = await setFollowUp({ userId, applicationId, dueOn: date })
    if (!result.error) setDraftDate(null)
  }

  return (
    <div className="space-y-2">
      {draftDate !== null ? (
        <form className="flex flex-wrap items-end gap-3" onSubmit={(event) => { event.preventDefault(); save(draftDate) }}>
          <label className="grid gap-1 text-xs font-semibold text-secondary">
            Follow-up date <span className="sr-only">for {jobTitle}</span>
            <input type="date" required value={draftDate} disabled={isLoading} onChange={(e) => setDraftDate(e.target.value)}
              className="focus-ring rounded-lg border border-outline-variant bg-surface px-2 py-1.5 text-sm text-on-surface" />
          </label>
          <button className={linkStyle} disabled={isLoading} type="submit">Save reminder</button>
          <button className={linkStyle} disabled={isLoading} type="button" onClick={() => { reset(); setDraftDate(null) }}>Cancel</button>
        </form>
      ) : (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {dueOn && (
            <span className="text-sm text-secondary">
              {overdue ? 'Overdue since ' : 'Follow up on '}
              <time dateTime={dueOn}>{dateFormat.format(new Date(`${dueOn}T00:00:00Z`))}</time>
            </span>
          )}
          <button type="button" className={linkStyle} disabled={isLoading} onClick={() => { reset(); setDraftDate(dueOn || '') }}>
            {dueOn ? 'Reschedule' : 'Set follow-up reminder'}<span className="sr-only"> for {jobTitle}</span>
          </button>
          {dueOn && <button type="button" className={linkStyle} disabled={isLoading} onClick={() => save(null)}>Mark done<span className="sr-only"> for {jobTitle}</span></button>}
        </div>
      )}
      {error && <p role="alert" className="text-xs text-red-700">{error.message || 'Couldn’t save the reminder. Try again.'}</p>}
    </div>
  )
}
