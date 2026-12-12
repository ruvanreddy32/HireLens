import { useState, useEffect } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import { useAuthStore } from '../../store/authStore'

export default function RecruiterAuth() {
  const [searchParams] = useSearchParams()
  const initialTab = searchParams.get('mode') === 'signup' ? 'signup' : 'signin'

  const [mode, setMode] = useState(initialTab) // 'signin' | 'signup'
  const [name, setName] = useState('')
  const [companyName, setCompanyName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [localError, setLocalError] = useState(null)

  const { login, register, loading, error, clearError, isAuthenticated, role } = useAuthStore()
  const navigate = useNavigate()

  useEffect(() => {
    if (isAuthenticated && role) {
      navigate(role === 'recruiter' ? '/recruiter/dashboard' : '/dashboard', { replace: true })
    }
  }, [isAuthenticated, role, navigate])

  const handleModeChange = (newMode) => {
    setMode(newMode)
    clearError()
    setLocalError(null)
  }

  const handleOneClickDemo = async () => {
    setEmail('alex.morgan@acmecorp.com')
    setPassword('password123')
    clearError()
    setLocalError(null)
    const result = await login({ email: 'alex.morgan@acmecorp.com', password: 'password123' })
    if (result.type?.endsWith('/fulfilled')) {
      navigate('/recruiter/dashboard', { replace: true })
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    clearError()
    setLocalError(null)

    if (mode === 'signup') {
      if (!name.trim() || name.trim().length < 2) {
        setLocalError('Full name must be at least 2 characters.')
        return
      }
      if (!companyName.trim()) {
        setLocalError('Please enter your company or organization name.')
        return
      }
      if (password.length < 8) {
        setLocalError('Password must contain at least 8 characters.')
        return
      }

      const result = await register({
        name: name.trim(),
        email: email.trim(),
        password,
        role: 'recruiter',
        companyName: companyName.trim(),
      })

      if (result.type.endsWith('/fulfilled')) {
        const nextRole = result.payload?.user?.role?.toLowerCase()
        navigate(nextRole === 'recruiter' ? '/recruiter/dashboard' : '/dashboard', { replace: true })
      }
    } else {
      const result = await login({ email: email.trim(), password })
      if (result.type.endsWith('/fulfilled')) {
        const nextRole = result.payload?.user?.role?.toLowerCase()
        navigate(nextRole === 'recruiter' ? '/recruiter/dashboard' : '/dashboard', { replace: true })
      }
    }
  }

  const activeError = localError || error

  return (
    <div className="min-h-screen bg-[#070e18] flex flex-col justify-center lg:p-6 p-4">
      <div className="mx-auto w-full max-w-5xl bg-surface-container-lowest rounded-3xl shadow-2xl border border-outline-variant/60 overflow-hidden grid lg:grid-cols-12">
        
        {/* ============================================================
            LEFT SIDE: Clean, Calm & Minimalist Recruiter Brand Panel
        ============================================================ */}
        <div className="lg:col-span-5 bg-gradient-to-br from-[#091528] via-[#0d223e] to-[#003894] p-8 lg:p-12 text-white flex flex-col justify-between relative">
          <div className="space-y-6">
            {/* Logo */}
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center shadow-md shadow-primary/40">
                <span className="material-symbols-outlined text-white text-[22px]">lens</span>
              </div>
              <div>
                <span className="font-bold text-xl tracking-tight text-white">HireLens</span>
                <p className="text-xs text-blue-200/70">For Hiring Teams</p>
              </div>
            </div>

            {/* Headline */}
            <div className="pt-4">
              <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-white/10 text-blue-200 border border-white/15 mb-3">
                Recruiter Portal
              </span>
              <h1 className="text-2xl lg:text-3xl font-bold text-white tracking-tight leading-snug">
                Hire engineering talent with confidence.
              </h1>
              <p className="text-sm text-blue-100/70 mt-2 leading-relaxed">
                Structured candidate evaluation and objective ranking built for engineering teams.
              </p>
            </div>

            {/* Simple Value Points — No jargon */}
            <div className="space-y-3.5 pt-2 text-sm text-blue-100/90">
              <div className="flex items-start gap-3">
                <span className="material-symbols-outlined text-emerald-400 text-[20px] mt-0.5">check_circle</span>
                <span>Evaluate candidates on demonstrated technical capability</span>
              </div>
              <div className="flex items-start gap-3">
                <span className="material-symbols-outlined text-emerald-400 text-[20px] mt-0.5">check_circle</span>
                <span>Automated applicant ranking against your job requirements</span>
              </div>
              <div className="flex items-start gap-3">
                <span className="material-symbols-outlined text-emerald-400 text-[20px] mt-0.5">check_circle</span>
                <span>Streamlined hiring pipeline with transparent scoring</span>
              </div>
            </div>
          </div>

          {/* Simple Clean Footer Note */}
          <div className="pt-8 border-t border-white/10 text-xs text-blue-200/60">
            Trusted by modern engineering and recruiting teams.
          </div>
        </div>

        {/* ============================================================
            RIGHT SIDE: Clean Recruiter Auth Card
        ============================================================ */}
        <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center bg-surface-container-lowest">
          <div className="max-w-md w-full mx-auto space-y-6">
            
            {/* Top link to switch to Job Seeker */}
            <div className="flex items-center justify-between text-xs pb-1">
              <span className="text-on-surface-variant">Looking for a job?</span>
              <Link
                to="/auth/jobseeker"
                className="font-semibold text-primary hover:underline flex items-center gap-1"
              >
                <span>Job Seeker portal</span>
                <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
              </Link>
            </div>

            {/* Title & Toggle */}
            <div className="space-y-3">
              <div>
                <h2 className="text-2xl font-bold text-on-surface tracking-tight">
                  {mode === 'signin' ? 'Recruiter Sign In' : 'Create Recruiter Account'}
                </h2>
                <p className="text-xs text-on-surface-variant mt-0.5">
                  {mode === 'signin'
                    ? 'Access your talent pipeline and open job listings.'
                    : 'Set up your hiring workspace and start reviewing candidates.'}
                </p>
              </div>

              {/* Segmented Tab Slider */}
              <div className="p-1 bg-surface-container rounded-xl flex items-center border border-outline-variant/50">
                <button
                  type="button"
                  onClick={() => handleModeChange('signin')}
                  className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                    mode === 'signin'
                      ? 'bg-surface-container-lowest text-primary shadow-sm'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <span className="material-symbols-outlined text-[16px]">login</span>
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => handleModeChange('signup')}
                  className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                    mode === 'signup'
                      ? 'bg-surface-container-lowest text-primary shadow-sm'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <span className="material-symbols-outlined text-[16px]">person_add</span>
                  Create Account
                </button>
              </div>
            </div>

            {/* Error Banner */}
            {activeError && (
              <div className="bg-red-50 border border-red-200 text-red-700 text-xs p-3 rounded-xl flex items-start gap-2">
                <span className="material-symbols-outlined text-[18px] text-red-500 mt-0.5">error</span>
                <div className="flex-1">
                  <p className="font-semibold">{mode === 'signin' ? 'Sign in error' : 'Sign up error'}</p>
                  <p className="text-red-600 mt-0.5 leading-relaxed">{activeError}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    clearError()
                    setLocalError(null)
                  }}
                  className="text-red-400 hover:text-red-600"
                >
                  <span className="material-symbols-outlined text-[16px]">close</span>
                </button>
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Full Name (Sign Up only) */}
              {mode === 'signup' && (
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-on-surface-variant">Full Name</label>
                  <div className="relative">
                    <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[18px]">
                      badge
                    </span>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Alex Morgan"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full bg-surface-container-lowest border border-outline-variant rounded-xl py-2.5 pl-9 pr-3 text-sm text-on-surface placeholder:text-on-surface-variant/40 focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary transition-all"
                    />
                  </div>
                </div>
              )}

              {/* Company Name (Sign Up only) */}
              {mode === 'signup' && (
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-on-surface-variant">Company Name</label>
                  <div className="relative">
                    <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[18px]">
                      business
                    </span>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Acme Corp"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      className="w-full bg-surface-container-lowest border border-outline-variant rounded-xl py-2.5 pl-9 pr-3 text-sm text-on-surface placeholder:text-on-surface-variant/40 focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary transition-all"
                    />
                  </div>
                </div>
              )}

              {/* Work Email */}
              <div className="space-y-1">
                <label className="text-xs font-semibold text-on-surface-variant">Work Email</label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[18px]">
                    mail
                  </span>
                  <input
                    type="email"
                    required
                    placeholder="name@company.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-surface-container-lowest border border-outline-variant rounded-xl py-2.5 pl-9 pr-3 text-sm text-on-surface placeholder:text-on-surface-variant/40 focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary transition-all"
                  />
                </div>
              </div>

              {/* Password */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-on-surface-variant">Password</label>
                  {mode === 'signup' && (
                    <span className="text-[11px] text-on-surface-variant/70">Min 8 characters</span>
                  )}
                </div>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[18px]">
                    lock
                  </span>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-surface-container-lowest border border-outline-variant rounded-xl py-2.5 pl-9 pr-10 text-sm text-on-surface placeholder:text-on-surface-variant/40 focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant/70 hover:text-on-surface transition-colors"
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      {showPassword ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Submit */}
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 px-4 bg-primary text-on-primary font-semibold rounded-xl hover:bg-primary/90 active:scale-[0.99] transition-all flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 mt-2 cursor-pointer"
              >
                {loading ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>{mode === 'signup' ? 'Creating Account...' : 'Signing In...'}</span>
                  </>
                ) : (
                  <>
                    <span className="material-symbols-outlined text-[18px]">
                      {mode === 'signup' ? 'person_add' : 'login'}
                    </span>
                    <span>{mode === 'signup' ? 'Create Recruiter Account' : 'Sign In as Recruiter'}</span>
                  </>
                )}
              </button>

              {/* Small Quick Demo Login Button */}
              {mode === 'signin' && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleOneClickDemo}
                  className="w-full py-2 px-3 border border-outline-variant hover:border-primary/50 bg-surface-container/40 hover:bg-surface-container text-xs font-semibold text-on-surface rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <span className="material-symbols-outlined text-[15px] text-primary">bolt</span>
                  <span>Quick Demo Login</span>
                </button>
              )}
            </form>

          </div>
        </div>

      </div>
    </div>
  )
}
