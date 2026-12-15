import React from 'react'

export function CardSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="glass-card p-5 animate-pulse">
          <div className="h-3 w-24 bg-slate-700/50 rounded mb-4" />
          <div className="h-7 w-32 bg-slate-700/60 rounded mb-2" />
          <div className="h-3 w-16 bg-slate-700/40 rounded" />
        </div>
      ))}
    </div>
  )
}

export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="glass-card p-4 space-y-3 animate-pulse">
      <div className="h-9 bg-slate-800/50 rounded-lg" />
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-12 bg-slate-800/30 rounded-lg" />
      ))}
    </div>
  )
}
