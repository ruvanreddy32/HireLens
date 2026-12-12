import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../store/authStore'
import { useUIStore } from '../../store/uiStore'
import { useJobSeekerStore } from '../../store/jobSeekerStore'
import { useRecruiterStore } from '../../store/recruiterStore'
import Card from '../../components/ui/Card'
import { api } from '../../services/api'

export default function ProfilePage() {
  const { setPageTitle } = useUIStore()
  const { user, role, logout, initializeAuth } = useAuthStore()
  const navigate = useNavigate()

  const isRecruiter = role === 'recruiter'

  const { resumes, applications, maxResumes, fetchData } = useJobSeekerStore()
  const {
    jobs,
    candidates,
    fetchData: fetchRecruiterData,
  } = useRecruiterStore()

  const [activeTab, setActiveTab] = useState(() => {
    const githubStatus = new URLSearchParams(window.location.search).get('github')
    return githubStatus === 'success' || githubStatus === 'cancelled' ? 'verification' : 'overview'
  })
  // GitHub Verification States
  const [githubNotification, setGithubNotification] = useState(() => {
    const githubStatus = new URLSearchParams(window.location.search).get('github')
    if (githubStatus === 'success') {
      return { type: 'success', message: 'GitHub account verified and linked successfully.' }
    }
    if (githubStatus === 'cancelled') {
      return { type: 'warning', message: 'GitHub authorization was cancelled.' }
    }
    return null
  })
  const [githubLoading, setGithubLoading] = useState(false)
  const [githubError, setGithubError] = useState(null)
  const [confirmUnlinkGithub, setConfirmUnlinkGithub] = useState(false)

  useEffect(() => {
    setPageTitle(isRecruiter ? 'Recruiter Profile' : 'Account & Verification')
    if (isRecruiter) {
      fetchRecruiterData()
    } else {
      fetchData()
    }
  }, [setPageTitle, isRecruiter, fetchData, fetchRecruiterData])

  // Clean up query params and refresh auth user after GitHub authorization return
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const githubStatus = params.get('github')
    if (githubStatus === 'success') {
      initializeAuth()
      window.history.replaceState({}, document.title, window.location.pathname)
    } else if (githubStatus === 'cancelled') {
      window.history.replaceState({}, document.title, window.location.pathname)
    }
  }, [initializeAuth])

  const handleConnectGithub = async () => {
    setGithubLoading(true)
    setGithubError(null)
    try {
      const res = await api.getGithubAuthUrl()
      if (res?.url) {
        window.location.href = res.url
      } else {
        throw new Error('No redirect URL returned by authorization service')
      }
    } catch (err) {
      setGithubError(err.message || 'Failed to initiate GitHub authorization')
      setGithubLoading(false)
    }
  }

  const handleSyncGithub = async () => {
    setGithubLoading(true)
    setGithubError(null)
    try {
      const res = await api.syncGithub()
      setGithubNotification({
        type: 'success',
        message: res?.message || 'GitHub profile refreshed successfully.',
      })
      initializeAuth()
    } catch (err) {
      setGithubError(err.message || 'Failed to refresh GitHub profile')
    } finally {
      setGithubLoading(false)
    }
  }

  const handleUnlinkGithub = async () => {
    setGithubLoading(true)
    setGithubError(null)
    try {
      await api.unlinkGithub()
      setConfirmUnlinkGithub(false)
      setGithubNotification({
        type: 'info',
        message: 'GitHub account disconnected successfully.',
      })
      initializeAuth()
    } catch (err) {
      setGithubError(err.message || 'Failed to disconnect GitHub account')
    } finally {
      setGithubLoading(false)
    }
  }

  const handleLogout = () => {
    const targetAuth = isRecruiter ? '/auth/recruiter' : '/auth/jobseeker'
    logout()
    navigate(targetAuth)
  }

  const displayName = user?.name || 'User'
  const displayEmail = user?.email || '—'
  const displayCompany = user?.companyName || user?.company || null
  const primaryResume = resumes.find((r) => r.isPrimary) || resumes[0]
  const isGhVerified = Boolean(user?.githubProfile?.verified)

  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2) || 'U'

  return (
    <div className="p-6 space-y-6 max-w-5xl mx-auto pb-24">
      {/* Hero Profile Header */}
      <Card className="bg-gradient-to-r from-surface-container-lowest via-surface-container-lowest to-surface-container-low border border-outline-variant/80 shadow-card">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary via-blue-600 to-indigo-700 text-on-primary font-bold text-xl flex items-center justify-center shadow-subtle shrink-0">
              {initials}
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-2xl font-bold text-on-surface tracking-tight">{displayName}</h1>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                    isRecruiter
                      ? 'bg-blue-50 text-primary border-blue-200'
                      : isGhVerified
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-surface-container text-secondary border-outline-variant'
                  }`}
                >
                  {isRecruiter ? 'Recruiter' : isGhVerified ? 'GitHub Verified' : 'Job Seeker'}
                </span>
              </div>
              <p className="text-xs text-on-surface-variant font-medium mt-1">
                {displayEmail}
                {displayCompany ? ` • ${displayCompany}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 self-start md:self-auto shrink-0">
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface-container-high hover:bg-red-50 text-on-surface hover:text-error text-xs font-semibold border border-outline-variant hover:border-red-200 transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">logout</span>
              Sign Out
            </button>
          </div>
        </div>
      </Card>

      {/* Role-Specific Account Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {isRecruiter ? (
          <>
            <Card className="border border-outline-variant/60">
              <span className="text-xs font-semibold text-secondary uppercase tracking-wider">Jobs</span>
              <div className="text-2xl font-bold text-on-surface mt-2">{jobs.length} Jobs</div>
              <Link to="/recruiter/jobs" className="text-[11px] text-primary hover:underline font-semibold mt-1 inline-block">
                Manage roles &rarr;
              </Link>
            </Card>

            <Card className="border border-outline-variant/60">
              <span className="text-xs font-semibold text-secondary uppercase tracking-wider">Applicants</span>
              <div className="text-2xl font-bold text-primary mt-2">{candidates.length} Applicants</div>
              <Link to="/recruiter/candidates" className="text-[11px] text-primary hover:underline font-semibold mt-1 inline-block">
                Review candidates &rarr;
              </Link>
            </Card>

            <Card className="border border-outline-variant/60">
              <span className="text-xs font-semibold text-secondary uppercase tracking-wider">Ranking</span>
              <div className="text-base font-bold text-on-surface mt-2">Per job</div>
              <Link to="/recruiter/candidates" className="text-xs text-primary hover:underline">Open candidate review</Link>
            </Card>
          </>
        ) : (
          <>
            <Card className="border border-outline-variant/60">
              <span className="text-xs font-semibold text-secondary uppercase tracking-wider">Primary Resume</span>
              <div className="text-base font-bold text-on-surface mt-2 truncate">
                {primaryResume?.title || primaryResume?.fileName || 'None Selected'}
              </div>
              <Link to="/resume" className="text-[11px] text-primary hover:underline font-semibold mt-1 inline-block">
                Manage resumes ({resumes.length}/{maxResumes}) &rarr;
              </Link>
            </Card>

            <Card className="border border-outline-variant/60">
              <span className="text-xs font-semibold text-secondary uppercase tracking-wider">Applications</span>
              <div className="text-2xl font-bold text-primary mt-2">{applications.length} Submitted</div>
              <Link to="/applications" className="text-[11px] text-primary hover:underline font-semibold mt-1 inline-block">
                Track applications &rarr;
              </Link>
            </Card>

            <Card className="border border-outline-variant/60">
              <span className="text-xs font-semibold text-secondary uppercase tracking-wider">GitHub Verification</span>
              <div className="text-base font-bold mt-2 flex items-center gap-1.5">
                {isGhVerified ? (
                  <span className="text-emerald-700 flex items-center gap-1">
                    <span className="material-symbols-outlined text-[18px]">verified</span>
                    Connected (@{user.githubProfile.username})
                  </span>
                ) : (
                  <span className="text-secondary">Not Connected</span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('verification')}
                className="text-[11px] text-primary hover:underline font-semibold mt-1 inline-block cursor-pointer"
              >
                {isGhVerified ? 'Manage connection' : 'Connect GitHub'} &rarr;
              </button>
            </Card>
          </>
        )}
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-outline-variant/80 pb-2 overflow-x-auto">
        <button
          onClick={() => setActiveTab('overview')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
            activeTab === 'overview'
              ? 'bg-primary text-on-primary shadow-subtle'
              : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
          }`}
        >
          <span className="material-symbols-outlined text-[16px]">account_circle</span>
          Account Overview
        </button>

        <button
          onClick={() => setActiveTab('verification')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
            activeTab === 'verification'
              ? 'bg-primary text-on-primary shadow-subtle'
              : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
          }`}
        >
          <span className="material-symbols-outlined text-[16px]">
            {isRecruiter ? 'tune' : 'code'}
          </span>
          {isRecruiter ? 'Default Scoring Weights' : 'GitHub Verification'}
        </button>
      </div>

      {/* Tab 1: Read-only Account Overview */}
      {activeTab === 'overview' && (
        <Card className="space-y-4 border border-outline-variant/70">
          <div className="border-b border-outline-variant/60 pb-3">
            <h2 className="text-base font-bold text-on-surface">Account Details</h2>
            <p className="text-xs text-on-surface-variant mt-0.5">
              Your registered account information.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-3.5 rounded-xl bg-surface-container-low/70 border border-outline-variant/60">
              <span className="text-[11px] font-semibold text-secondary block">Full Name</span>
              <span className="text-sm font-bold text-on-surface mt-1 block">{displayName}</span>
            </div>

            <div className="p-3.5 rounded-xl bg-surface-container-low/70 border border-outline-variant/60">
              <span className="text-[11px] font-semibold text-secondary block">Email Address</span>
              <span className="text-sm font-bold text-on-surface mt-1 block">{displayEmail}</span>
            </div>

            <div className="p-3.5 rounded-xl bg-surface-container-low/70 border border-outline-variant/60">
              <span className="text-[11px] font-semibold text-secondary block">Account Role</span>
              <span className="text-sm font-bold text-on-surface mt-1 block">
                {isRecruiter ? 'Recruiter' : 'Job Seeker'}
              </span>
            </div>

            {displayCompany && (
              <div className="p-3.5 rounded-xl bg-surface-container-low/70 border border-outline-variant/60">
                <span className="text-[11px] font-semibold text-secondary block">Organization</span>
                <span className="text-sm font-bold text-on-surface mt-1 block">{displayCompany}</span>
              </div>
            )}
          </div>
        </Card>
      )}

      {/* Tab 2: Recruiter Scoring Focus OR Job Seeker GitHub Verification */}
      {activeTab === 'verification' && (
        <div className="space-y-6">
          {isRecruiter ? (
            <Card className="space-y-3 border border-outline-variant/70">
              <h2 className="text-base font-bold text-on-surface">Job ranking weights</h2>
              <p className="text-xs text-on-surface-variant">Open a job in Candidate Review to apply its preset or custom weights.</p>
              <Link to="/recruiter/candidates" className="text-xs font-semibold text-primary hover:underline">Open candidate review</Link>
            </Card>
          ) : (
            <Card className="space-y-5 border border-outline-variant/70">
              <div className="border-b border-outline-variant/60 pb-3 flex items-center justify-between flex-wrap gap-2">
                <div>
                  <h2 className="text-base font-bold text-on-surface">GitHub Account Verification</h2>
                  <p className="text-xs text-on-surface-variant mt-0.5">
                    Verify ownership of your public repositories to support projects listed on your resume.
                  </p>
                </div>
                {isGhVerified ? (
                  <span className="text-[10px] text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-md font-bold border border-emerald-200 flex items-center gap-1">
                    <span className="material-symbols-outlined text-[13px]">verified</span>
                    GitHub Verified
                  </span>
                ) : (
                  <span className="text-[10px] text-secondary bg-surface-container px-2.5 py-1 rounded-md font-semibold border border-outline-variant">
                    Not Connected
                  </span>
                )}
              </div>

              {githubNotification && (
                <div
                  className={`p-3 rounded-xl border text-xs flex items-center justify-between ${
                    githubNotification.type === 'success'
                      ? 'bg-emerald-50/80 border-emerald-200 text-emerald-800'
                      : githubNotification.type === 'warning'
                      ? 'bg-amber-50/80 border-amber-200 text-amber-800'
                      : 'bg-blue-50/80 border-blue-200 text-blue-800'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-[16px]">
                      {githubNotification.type === 'success' ? 'check_circle' : 'info'}
                    </span>
                    <span>{githubNotification.message}</span>
                  </div>
                  <button
                    onClick={() => setGithubNotification(null)}
                    className="text-secondary hover:text-on-surface text-[14px] cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
              )}

              {githubError && (
                <div className="p-3 rounded-xl border border-red-200 bg-red-50/80 text-red-800 text-xs flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-[16px] text-red-600">error</span>
                    <span>{githubError}</span>
                  </div>
                  <button
                    onClick={() => setGithubError(null)}
                    className="text-red-600 hover:text-red-800 text-[14px] cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
              )}

              {isGhVerified ? (
                <div className="p-4 rounded-xl border border-emerald-200/90 bg-emerald-50/20 space-y-3">
                  <div className="flex items-start justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-3">
                      {user.githubProfile.avatarUrl && (
                        <img
                          src={user.githubProfile.avatarUrl}
                          alt={user.githubProfile.username}
                          className="w-10 h-10 rounded-xl border border-emerald-300 shadow-xs"
                        />
                      )}
                      <div>
                        <div className="flex items-center gap-2">
                          <a
                            href={user.githubProfile.htmlUrl || `https://github.com/${user.githubProfile.username}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs font-bold text-on-surface hover:text-primary flex items-center gap-1"
                          >
                            @{user.githubProfile.username}
                            <span className="material-symbols-outlined text-[13px] text-secondary">open_in_new</span>
                          </a>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 flex items-center gap-1">
                            <span className="material-symbols-outlined text-[12px]">verified</span>
                            Verified
                          </span>
                        </div>
                        <p className="text-[11px] text-secondary mt-0.5">
                          {user.githubProfile.publicRepos || 0} Original Repositories
                          {user.githubProfile.lastSyncedAt && (
                            <span> • Synced {new Date(user.githubProfile.lastSyncedAt).toLocaleDateString()}</span>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleSyncGithub}
                        disabled={githubLoading}
                        className="px-3 py-1.5 rounded-lg border border-outline-variant bg-surface-container-low text-xs font-semibold text-on-surface hover:bg-surface-container flex items-center gap-1.5 transition-colors cursor-pointer"
                        title="Refresh public repositories (once per 24 hours)"
                      >
                        <span className={`material-symbols-outlined text-[14px] ${githubLoading ? 'animate-spin' : ''}`}>
                          sync
                        </span>
                        <span>Re-sync</span>
                      </button>

                      {confirmUnlinkGithub ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={handleUnlinkGithub}
                            disabled={githubLoading}
                            className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 cursor-pointer"
                          >
                            Confirm Disconnect
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmUnlinkGithub(false)}
                            className="px-2.5 py-1.5 rounded-lg border border-outline-variant text-xs font-semibold text-secondary hover:bg-surface-container cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmUnlinkGithub(true)}
                          disabled={githubLoading}
                          className="px-3 py-1.5 rounded-lg border border-red-200/80 text-xs font-semibold text-red-600 hover:bg-red-50 flex items-center gap-1 transition-colors cursor-pointer"
                          title="Disconnect verified GitHub profile"
                        >
                          <span className="material-symbols-outlined text-[14px]">link_off</span>
                          <span>Disconnect</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {user.githubProfile.topLanguages && user.githubProfile.topLanguages.length > 0 && (
                    <div className="pt-2 border-t border-emerald-200/50 flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] text-secondary font-semibold">Primary Languages:</span>
                      {user.githubProfile.topLanguages.map((tl) => (
                        <span
                          key={tl.language}
                          className="px-2 py-0.5 rounded-md bg-white border border-emerald-200/80 text-[10px] font-semibold text-emerald-900 shadow-xs"
                        >
                          {tl.language} ({tl.repoCount})
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="p-4 rounded-xl border border-outline-variant/80 bg-surface-container-low space-y-3">
                  <p className="text-xs text-secondary">
                    Connect your GitHub account to verify your repository ownership.
                    When projects on your resume match your public GitHub repositories, recruiters see verified repository details.
                  </p>
                  <button
                    type="button"
                    onClick={handleConnectGithub}
                    disabled={githubLoading}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-on-surface text-surface text-xs font-bold hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">link</span>
                    <span>{githubLoading ? 'Connecting...' : 'Connect GitHub'}</span>
                  </button>
                </div>
              )}
            </Card>
          )}
        </div>
      )}
    </div>
  )
}
