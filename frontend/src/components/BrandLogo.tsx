import { clsx } from 'clsx'

export function BrandLogo({
  size = 'md',
  showWordmark = true,
  className,
}: {
  size?: 'sm' | 'md' | 'lg'
  showWordmark?: boolean
  className?: string
}) {
  const iconSize = size === 'sm' ? 'h-7 w-7' : size === 'lg' ? 'h-10 w-10' : 'h-8 w-8'
  const textSize = size === 'sm' ? 'text-sm' : size === 'lg' ? 'text-xl' : 'text-base'

  return (
    <span className={clsx('inline-flex items-center gap-2.5 select-none', className)}>
      <svg
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={clsx(iconSize, 'shrink-0')}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="skillmapx-grad" x1="2" y1="34" x2="34" y2="2" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#7C3AED" />
            <stop offset="55%" stopColor="#3B82F6" />
            <stop offset="100%" stopColor="#06B6D4" />
          </linearGradient>
        </defs>
        <rect x="1.5" y="1.5" width="33" height="33" rx="9" fill="#0B1224" stroke="#24345A" strokeWidth="1.5" />
        {/* Career pathway edges */}
        <path
          d="M10 25L16.5 18L22.5 20.5L26.5 10.5"
          stroke="url(#skillmapx-grad)"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M10 12.5L16.5 18"
          stroke="#4F6B9E"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        {/* Skill nodes */}
        <circle cx="10" cy="25" r="2.5" fill="#7C3AED" />
        <circle cx="10" cy="12.5" r="2.2" fill="#3B82F6" />
        <circle cx="16.5" cy="18" r="2.7" fill="#60A5FA" stroke="#0B1224" strokeWidth="1" />
        <circle cx="22.5" cy="20.5" r="2.2" fill="#3B82F6" />
        <circle cx="26.5" cy="10.5" r="3" fill="#22D3EE" />
      </svg>
      {showWordmark && (
        <span className={clsx('font-semibold tracking-tight text-white', textSize)}>
          SKILLMAP <span className="text-cyan-400">X</span>
        </span>
      )}
    </span>
  )
}
