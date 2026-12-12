import { useUIStore } from '../../store/uiStore'
import { useAuthStore } from '../../store/authStore'
import { getInitials } from '../../utils/format'

export default function Header() {
  const { pageTitle, toggleSidebar } = useUIStore()
  const { user } = useAuthStore()
  const initials = user?.initials || getInitials(user?.name, 'U')

  return (
    <header className="h-14 px-6 flex items-center justify-between border-b border-outline-variant/80 bg-[#faf9f6]/95 shrink-0 sticky top-0 z-20">
      {/* Left — mobile hamburger + page title */}
      <div className="flex items-center gap-3">
        {/* Mobile hamburger — hidden on lg */}
        <button
          onClick={toggleSidebar}
          className="lg:hidden w-9 h-9 flex items-center justify-center rounded-xl text-on-surface-variant hover:bg-surface-container-low transition-colors"
          aria-label="Open menu"
        >
          <span className="material-symbols-outlined text-[22px]">menu</span>
        </button>

        {/* Page title */}
        <div className="flex items-center gap-2.5">
          <h1 className="text-sm font-bold text-on-surface tracking-tight font-editorial">
            {pageTitle || 'HireLens'}
          </h1>
        </div>
      </div>

      {/* Right — user avatar */}
      <div className="flex items-center gap-3">
        <div
          className="w-8 h-8 rounded-md bg-primary flex items-center justify-center shadow-subtle"
          title={user?.name || 'Account'}
        >
          <span className="text-on-primary text-xs font-bold">{initials}</span>
        </div>
      </div>
    </header>
  )
}
