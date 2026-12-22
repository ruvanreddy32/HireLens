import { useAuthStore } from '../../store/authStore'
import Icon from '../ui/Icon'
import { useSavedJobsQuery, useSetJobSavedMutation } from '../../store/seekerApi'

export default function SaveJobButton({ job }) {
  const { user } = useAuthStore()
  const bookmarks = useSavedJobsQuery(user.id)
  const [setJobSaved, mutation] = useSetJobSavedMutation()
  const saved = bookmarks.currentData?.some((item) => item.id === job.id) ?? false

  if (bookmarks.isError && !bookmarks.currentData) {
    return <button type="button" className="text-xs font-semibold text-primary underline" onClick={bookmarks.refetch}>Retry saved jobs</button>
  }

  return (
    <div>
      <button
        type="button"
        aria-label={`Bookmark ${job.title}`}
        aria-pressed={saved}
        disabled={!bookmarks.currentData || bookmarks.isFetching || mutation.isLoading}
        onClick={() => setJobSaved({ userId: user.id, jobId: job.id, saved: !saved })}
        className="focus-ring inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-primary hover:bg-surface-container-low disabled:opacity-60"
      >
        <Icon name={saved ? 'checkedBookmark' : 'bookmark'} size={18} />
        {saved ? 'Saved' : 'Save job'}
      </button>
      {mutation.isError && <p role="alert" className="text-xs text-red-700">Couldn’t update bookmark. Try again.</p>}
    </div>
  )
}
