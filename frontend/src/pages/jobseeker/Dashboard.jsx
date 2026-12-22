import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuthStore } from '../../store/authStore'
import { useUIStore } from '../../store/uiStore'
import { useApplicationActivityQuery, useApplicationsQuery, useResumesQuery, useSavedJobsQuery } from '../../store/seekerApi'
import Icon from '../../components/ui/Icon'
import './Dashboard.css'
import FollowUpReminder from '../../components/jobseeker/FollowUpReminder'
import SaveJobButton from '../../components/jobseeker/SaveJobButton'
import ResumePdfButton from '../../components/ui/ResumePdfButton'
import StatusBadge from '../../components/ui/StatusBadge'
import { submittedResumeName, toUIStatus } from '../../utils/applicationStatus'
import { formatWorkMode } from '../../utils/format'

const panel = 'min-w-0 rounded-2xl border border-outline-variant/70 bg-surface-container-lowest p-5 sm:p-6'
const heading = 'font-editorial text-[1.55rem] font-semibold leading-tight tracking-tight text-on-surface'
const textLink = 'focus-ring rounded text-sm font-semibold text-primary hover:underline'
const dateFormat = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' })

function QueryNotice({ query, label }) {
  if (query.isError) {
    return (
      <p role="alert" className="py-3 text-sm text-secondary">
        Couldn’t load {label}. <button type="button" onClick={query.refetch} className={textLink}>Try again</button>
      </p>
    )
  }
  if (!query.currentData) return <p role="status" className="py-3 text-sm text-secondary">Loading {label}…</p>
  return null
}

export default function Dashboard() {
  const { user } = useAuthStore()
  const { setPageTitle } = useUIStore()
  const apps = useApplicationsQuery(user.id, { pollingInterval: 60000 })
  const files = useResumesQuery(user.id)
  const saved = useSavedJobsQuery(user.id)
  const activity = useApplicationActivityQuery(user.id, { pollingInterval: 60000 })
  const now = new Date()
  const today = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-')
  const due = activity.currentData?.reminders.filter((reminder) => reminder.dueOn <= today)
  const updates = activity.currentData?.updates
  const [showMoreUpdates, setShowMoreUpdates] = useState(false)
  const applications = apps.currentData
  const resumes = files.currentData
  const defaultResume = resumes?.find((resume) => resume.isPrimary)
  const processing = applications?.some((application) => application.status === 'PROCESSING')
  const { refetch } = apps

  useEffect(() => { setPageTitle('Dashboard') }, [setPageTitle])
  useEffect(() => {
    if (!processing) return
    const timer = setInterval(refetch, 4000)
    return () => clearInterval(timer)
  }, [processing, refetch])

  const firstVisit = applications?.length === 0

  return (
    <div className="mx-auto max-w-[1240px] space-y-5 p-4 pb-20 sm:p-7 xl:p-9">
      {activity.isError && <div className="lg:col-span-2"><QueryNotice query={activity} label="application updates and reminders" /></div>}
      {due?.length > 0 && (
        <section aria-labelledby="follow-up-heading" className={"rounded-xl border border-[#e7cb9e] border-l-4 border-l-[#aa612a] bg-[#fff4de] px-5 py-4 sm:px-6"}>
          <h2 id="follow-up-heading" className="flex items-center gap-2 font-semibold text-[#70431b]"><Icon name="calendar" size={20} />Follow-ups due</h2>
          <ul className="mt-1 divide-y divide-[#e7cb9e]">
            {due.map((reminder) => (
              <li key={reminder.applicationId} className="flex flex-wrap items-center justify-between gap-3 py-2">
                <Link to={`/applications#application-${reminder.applicationId}`} className={textLink}>{reminder.jobTitle}</Link>
                <FollowUpReminder userId={user.id} applicationId={reminder.applicationId} jobTitle={reminder.jobTitle} dueOn={reminder.dueOn} overdue={reminder.dueOn < today} />
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className={`grid items-start gap-5 ${firstVisit ? '' : 'xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]'}`}>
        <section aria-labelledby="applications-heading" className="min-w-0 overflow-hidden rounded-2xl border border-outline-variant/70 bg-surface-container-lowest shadow-card">
          <div className={`search-cover ${firstVisit ? 'search-cover-welcome' : ''}`}>
            <div aria-hidden="true" className="search-lens" />
            <div className="relative z-[1] max-w-[34rem]">
              <time className="font-mono text-xs font-medium tracking-wide text-[#ceddf5]" dateTime={today}>
                {now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
              </time>
              <h2 id="applications-heading" className="mt-3 font-editorial text-[clamp(2.3rem,5vw,4rem)] font-semibold leading-none tracking-tight">
                {firstVisit ? 'Find your first role' : 'My applications'}
              </h2>
              {firstVisit && (
                <p className="mt-4 max-w-sm text-sm leading-6 text-[#e2eaf5]">
                  Browse openings and follow your applications here.
                  {resumes?.length === 0 && ' Add a resume to see which requirements you meet.'}
                </p>
              )}
              {applications && (
                <Link to={firstVisit ? '/jobs' : '/applications'} className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#fffaf0] px-4 py-2.5 text-sm font-bold text-[#173b63] hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
                  {firstVisit ? 'Browse jobs' : 'View all applications'} <Icon name="arrow" size={16} />
                </Link>
              )}
            </div>
          </div>
          {(!apps.currentData || apps.isError) && <div className="px-5"><QueryNotice query={apps} label="applications" /></div>}
          {applications?.length > 0 && (
            <ul className="divide-y divide-outline-variant/60 px-5 sm:px-7">
              {applications.slice(0, 5).map((app) => (
                <li key={app.id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 py-5">
                  <div className="min-w-0 flex-1 basis-44">
                    <Link to={`/applications#application-${app.id}`} className="focus-ring break-words text-lg font-bold text-on-surface hover:text-primary hover:underline">{app.job?.title || 'View application'}</Link>
                    <p className="mt-1 text-xs text-secondary">Applied <time dateTime={app.createdAt}>{dateFormat.format(new Date(app.createdAt))}</time></p>
                    <p className="mt-2 flex items-center gap-1.5 break-all text-xs text-secondary"><Icon name="description" size={14} />{submittedResumeName(app, resumes)}</p>
                    {activity.currentData && !due.some((r) => r.applicationId === app.id) && (
                      <div className="mt-2">
                        <FollowUpReminder userId={user.id} applicationId={app.id} jobTitle={app.job?.title}
                          dueOn={activity.currentData.reminders.find((r) => r.applicationId === app.id)?.dueOn} />
                      </div>
                    )}
                  </div>
                  <StatusBadge status={toUIStatus(app.status)} />
                </li>
              ))}
            </ul>
          )}
        </section>
        <div className={`grid min-w-0 gap-5 ${firstVisit ? 'md:grid-cols-2' : 'md:grid-cols-2 xl:grid-cols-1'}`}>
          {updates?.length > 0 && (
            <section aria-labelledby="updates-heading" className={panel}>
              <h2 id="updates-heading" className={heading}>Application updates</h2>
              <ul className="activity-timeline mt-5">
                {(showMoreUpdates ? updates : updates.slice(0, 3)).map((update) => (
                  <li key={update.id} className="relative space-y-1 pb-4 pl-5 last:pb-0">
                    <div className="min-w-0">
                      <Link to={`/applications#application-${update.applicationId}`} className={textLink}>{update.jobTitle}</Link>
                      <p className="mt-1 text-sm text-secondary">{toUIStatus(update.previousStage)} → <strong className="text-on-surface">{toUIStatus(update.newStage)}</strong></p>
                    </div>
                    <time dateTime={update.changedAt} className="block text-xs text-secondary">{new Date(update.changedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</time>
                  </li>
                ))}
              </ul>
              {updates.length > 3 && (
                <button type="button" aria-expanded={showMoreUpdates} className={textLink} onClick={() => setShowMoreUpdates(!showMoreUpdates)}>
                  {showMoreUpdates ? 'Show fewer updates' : `Show all ${updates.length} recent updates`}
                </button>
              )}
            </section>
          )}
          <section aria-labelledby="resume-heading" className={`${panel} border-[#c4d8d2] bg-[#eaf3ed]`}>
            <span className="mb-4 inline-flex rounded-lg bg-[#cfe4d7] p-2.5 text-[#275b4d]"><Icon name="description" /></span>
            <h2 id="resume-heading" className={heading}>My default resume</h2>
            <QueryNotice query={files} label="resumes" />
            {defaultResume ? (
              <div className="mt-4">
                <p className="break-all text-sm font-bold text-on-surface">{defaultResume.fileName}</p>
                <p className="mt-1 text-xs text-secondary">Uploaded <time dateTime={defaultResume.createdAt}>{dateFormat.format(new Date(defaultResume.createdAt))}</time></p>
                <div className="mt-4 flex flex-wrap items-center gap-4">
                  <ResumePdfButton resumeId={defaultResume.id} fileName={defaultResume.fileName} />
                  <Link to="/resume" className={textLink}>Manage resumes</Link>
                </div>
              </div>
            ) : resumes && (
              <div className="mt-3 text-sm text-secondary">
                <p>{resumes.length ? 'Choose a default from your uploaded resumes.' : 'You haven’t uploaded a resume yet.'}</p>
                <Link to="/resume" className={`mt-3 inline-block ${textLink}`}>{resumes.length ? 'Manage resumes' : 'Upload a resume'}</Link>
              </div>
            )}
          </section>

          <section aria-labelledby="saved-heading" className={panel}>
            <span className="mb-4 inline-flex rounded-lg bg-[#f5e5d3] p-2.5 text-[#8c4e28]"><Icon name="bookmark" /></span>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="saved-heading" className={heading}>Saved jobs</h2>
              {applications?.length > 0 && <Link to="/jobs" className={textLink}>Browse jobs</Link>}
            </div>
            <QueryNotice query={saved} label="saved jobs" />
            {saved.currentData?.length === 0 && <p className="mt-3 text-sm text-secondary">Save a job while browsing to come back to it here.</p>}
            {saved.currentData?.length > 0 && (
              <ul className="mt-3 divide-y divide-outline-variant/60">
                {saved.currentData.map((job) => (
                  <li key={job.id} className="flex items-center justify-between gap-4 py-3 last:pb-0">
                    <div className="min-w-0">
                      <Link to={`/jobs/${job.id}`} className="focus-ring break-words font-bold text-on-surface hover:underline">{job.title}</Link>
                      <p className="mt-1 text-xs text-secondary">{[job.location, formatWorkMode(job.workMode), job.status === 'PAUSED' && 'Applications paused', job.status === 'CLOSED' && 'Closed'].filter(Boolean).join(' · ')}</p>
                    </div>
                    <SaveJobButton job={job} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
