const paths = {
  lens: 'M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0Z',
  grid_view: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  description: 'M5 3h9l5 5v13H5zM14 3v6h5M8 13h8M8 17h6',
  work: 'M3 7h18v14H3zM8 7V4h8v3M3 12q9 4 18 0M11 13h2',
  send: 'm3 10 18-7-6 18-4-7-8-4ZM11 14 21 3',
  manage_accounts: 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-2a8 7 0 0 1 16 0v2',
  group: 'M14 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM3 20a8 7 0 0 1 16 0M16 5a3 3 0 0 1 0 6M18 14q4 1 4 6',
  bar_chart: 'M4 3v18h17M8 17v-5M13 17V6M18 17V9',
  logout: 'M10 4H4v16h6M8 12h13m-5-5 5 5-5 5',
  menu: 'M3 6h18M3 12h18M3 18h18',
  bookmark: 'M6 3h12v18l-6-4-6 4z',
  checkedBookmark: 'M6 3h12v18l-6-4-6 4zM9 9l2 2 4-4',
  calendar: 'M3 6h18v15H3zM7 3v6M17 3v6M3 11h18M7 15h3',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
}

export default function Icon({ name, size = 20, className = '' }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`}>
      <path d={paths[name]} />
    </svg>
  )
}
