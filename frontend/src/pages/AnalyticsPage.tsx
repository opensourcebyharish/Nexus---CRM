import React, { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Download, Printer } from 'lucide-react'
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts'
import { api } from '../services/api'
import { DashboardAnalytics } from '../types'
import { formatCurrency } from '../utils/format'

export function AnalyticsPage() {
  const [rangeKey, setRangeKey] = useState<'today' | '7d' | '30d' | '90d'>('30d')

  const { data, isLoading } = useQuery<DashboardAnalytics>({
    queryKey: ['analytics-report', rangeKey],
    queryFn: async () => (await api.get('/analytics/dashboard', { params: { range_key: rangeKey } })).data,
  })

  const handleDownloadCsv = async () => {
    const res = await api.get('/analytics/export-csv', {
      params: { range_key: rangeKey },
      responseType: 'blob',
    })
    const url = window.URL.createObjectURL(new Blob([res.data]))
    const a = document.createElement('a')
    a.href = url
    a.download = `nexus_analytics_${rangeKey}.csv`
    a.click()
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Analytics & Reports</h1>
          <p className="text-sm text-slate-400">Revenue forecasting, lead source attribution, and win/loss analysis.</p>
        </div>
        <div className="flex items-center gap-2 print:hidden">
          {(['today', '7d', '30d', '90d'] as const).map((r) => (
            <button
              key={r}
              onClick={() => setRangeKey(r)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium ${
                rangeKey === r ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-300'
              }`}
            >
              {r}
            </button>
          ))}
          <button onClick={handleDownloadCsv} className="nexus-btn-secondary">
            <Download className="w-4 h-4" /> Export CSV
          </button>
          <button onClick={() => window.print()} className="nexus-btn-primary">
            <Printer className="w-4 h-4" /> Print Report
          </button>
        </div>
      </div>

      {isLoading || !data ? (
        <div className="glass-card p-8 text-sm text-slate-400">Generating analytics report...</div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="glass-card p-5">
              <p className="text-xs text-slate-400">Total Revenue</p>
              <p className="text-2xl font-bold text-emerald-400 mt-1">{formatCurrency(data.kpis.total_revenue)}</p>
            </div>
            <div className="glass-card p-5">
              <p className="text-xs text-slate-400">Weighted Pipeline</p>
              <p className="text-2xl font-bold text-cyan-400 mt-1">{formatCurrency(data.kpis.weighted_pipeline_value)}</p>
            </div>
            <div className="glass-card p-5">
              <p className="text-xs text-slate-400">Conversion Rate</p>
              <p className="text-2xl font-bold text-violet-400 mt-1">{data.kpis.conversion_rate}%</p>
            </div>
            <div className="glass-card p-5">
              <p className="text-xs text-slate-400">Active Deals</p>
              <p className="text-2xl font-bold mt-1">{data.kpis.active_deals}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="glass-card p-5">
              <h3 className="text-sm font-semibold mb-4">Lead Source Performance</h3>
              {data.lead_sources.length === 0 ? (
                <p className="text-sm text-slate-400 py-8 text-center">No lead source data yet.</p>
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.lead_sources}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                      <XAxis dataKey="label" stroke="#94A3B8" fontSize={12} />
                      <YAxis stroke="#94A3B8" fontSize={12} />
                      <Tooltip contentStyle={{ backgroundColor: '#0F172A', borderColor: '#1E293B', borderRadius: 12 }} />
                      <Bar dataKey="value" fill="#06B6D4" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="glass-card p-5">
              <h3 className="text-sm font-semibold mb-4">Deal Win / Loss Analysis</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.win_loss}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                    <XAxis dataKey="label" stroke="#94A3B8" fontSize={12} />
                    <YAxis stroke="#94A3B8" fontSize={12} />
                    <Tooltip contentStyle={{ backgroundColor: '#0F172A', borderColor: '#1E293B', borderRadius: 12 }} />
                    <Bar dataKey="value" fill="#8B5CF6" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
