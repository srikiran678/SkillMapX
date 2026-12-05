export function SkillNetworkBg() {
  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden"
      aria-hidden="true"
    >
      <div className="bg-grid-midnight absolute inset-0 opacity-60" />
      <div
        className="absolute left-1/2 top-0 h-[440px] w-[780px] -translate-x-1/2 rounded-full opacity-25 blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(124,58,237,0.45) 0%, rgba(59,130,246,0.28) 45%, rgba(6,11,24,0) 75%)',
        }}
      />
      <svg
        className="absolute inset-0 h-full w-full opacity-35"
        viewBox="0 0 1200 640"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <linearGradient id="net-edge" x1="0" y1="0" x2="1200" y2="640" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#7C3AED" stopOpacity="0.5" />
            <stop offset="50%" stopColor="#3B82F6" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#06B6D4" stopOpacity="0.45" />
          </linearGradient>
        </defs>
        <g stroke="url(#net-edge)" strokeWidth="1.2">
          <path d="M90 140L260 95L430 190L620 110L840 165L1040 90L1140 210" />
          <path d="M140 380L290 280L430 190L550 340L760 285L940 370L1110 310" />
          <path d="M260 95L290 280" strokeDasharray="4 4" />
          <path d="M620 110L550 340" strokeDasharray="4 4" />
          <path d="M840 165L760 285" />
          <path d="M940 370L1040 90" strokeDasharray="3 5" />
        </g>
        <g>
          {[
            { cx: 90, cy: 140, r: 4, fill: '#7C3AED' },
            { cx: 260, cy: 95, r: 5, fill: '#3B82F6' },
            { cx: 430, cy: 190, r: 6, fill: '#06B6D4' },
            { cx: 620, cy: 110, r: 4.5, fill: '#8B5CF6' },
            { cx: 840, cy: 165, r: 5.5, fill: '#3B82F6' },
            { cx: 1040, cy: 90, r: 4.5, fill: '#22D3EE' },
            { cx: 290, cy: 280, r: 4, fill: '#7C3AED' },
            { cx: 550, cy: 340, r: 5, fill: '#3B82F6' },
            { cx: 760, cy: 285, r: 5.5, fill: '#06B6D4' },
            { cx: 940, cy: 370, r: 4.5, fill: '#8B5CF6' },
          ].map((node, idx) => (
            <circle
              key={idx}
              cx={node.cx}
              cy={node.cy}
              r={node.r}
              fill={node.fill}
              className={idx % 2 === 0 ? 'motion-safe:animate-pulse' : ''}
            />
          ))}
        </g>
      </svg>
    </div>
  )
}
