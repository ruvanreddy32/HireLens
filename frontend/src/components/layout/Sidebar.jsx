import { NavLink, useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../store/authStore'
import { getInitials } from '../../utils/format'

const jobSeekerNav = [
  { path: '/dashboard',    label: 'Dashboard',          icon: 'grid_view' },
  { path: '/resume',       label: 'Resume Management',  icon: 'description' },
  { path: '/jobs',         label: 'Explore Jobs',       icon: 'work' },
  { path: '/applications', label: 'Applications',       icon: 'send' },
  { path: '/profile',      label: 'Profile',            icon: 'manage_accounts' },
]

const recruiterNav = [
  { path: '/recruiter/dashboard',  label: 'Dashboard',        icon: 'grid_view' },
  { path: '/recruiter/jobs',       label: 'Job Management',   icon: 'work' },
  { path: '/recruiter/candidates', label: 'Candidates',       icon: 'group' },
  { path: '/recruiter/analytics',  label: 'Analytics',        icon: 'bar_chart' },
  { path: '/profile',              label: 'Profile',          icon: 'manage_accounts' },
]

export default function Sidebar({ onClose }) {
  const { user, role, logout } = useAuthStore()
  const navigate = useNavigate()

  const navItems = role === 'recruiter' ? recruiterNav : jobSeekerNav

  const handleLogout = () => {
    const targetAuth = role === 'recruiter' ? '/auth/recruiter' : '/auth/jobseeker'
    logout()
    navigate(targetAuth)
  }

  return (
    <div className="w-60 flex flex-col h-full bg-[#1a2531] border-r border-[#263745] text-[#f7f4ed]">
      {/* Logo */}
      <div className="h-16 px-5 flex items-center gap-3 border-b border-white/10 shrink-0">
        <div className="w-9 h-9 rounded-lg bg-[#e85d3f] shadow-sm flex items-center justify-center">
          <span className="material-symbols-outlined text-on-primary text-[20px]">lens</span>
        </div>
        <div className="flex flex-col">
          <span className="font-bold tracking-tight leading-tight text-sm">HireLens</span>
          <span className="text-[10px] text-[#b8cde8] font-semibold uppercase tracking-wider">
            {role === 'recruiter' ? 'Recruiter Portal' : 'Candidate Portal'}
          </span>
        </div>
      </div>

      {/* Nav items */}
      <nav className="flex-1 overflow-y-auto py-3 px-3 space-y-1">
        {navItems.map(({ path, label, icon }) => (
          <NavLink
            key={path}
            to={path}
            onClick={onClose}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-medium transition-all duration-150 ${
                isActive
                  ? 'bg-white/10 text-white font-bold border-l-2 border-[#e85d3f] rounded-l-md rounded-r-lg'
                  : 'text-slate-300 hover:bg-white/5 hover:text-white'
              }`
            }
          >
            <span className="material-symbols-outlined text-[19px] shrink-0">{icon}</span>
            <span className="truncate">{label}</span>
          </NavLink>
        ))}
      </nav>

      {/* User snippet */}
      <div className="p-3 border-t border-white/10 shrink-0">
        <div className="flex items-center gap-2.5 p-2 rounded-lg bg-white/5 border border-white/10">
          <div className="w-8 h-8 rounded-md bg-[#205295] flex items-center justify-center shrink-0 shadow-subtle">
            <span className="text-on-primary text-xs font-bold">{user?.initials || getInitials(user?.name, 'U')}</span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold text-white truncate leading-tight">{user?.name}</p>
            <p className="text-[10px] text-slate-400 truncate">{user?.title ?? user?.companyName ?? user?.company}</p>
          </div>
          <button
            onClick={handleLogout}
            title="Sign out"
            className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <span className="material-symbols-outlined text-[16px]">logout</span>
          </button>
        </div>
      </div>
    </div>
  )
}
