import React, { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import {
  Users,
  UserPlus,
  Briefcase,
  DollarSign,
  TrendingUp,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Calendar,
  Activity,
} from 'lucide-react'
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
} from 'recharts'
import { api } from '../services/api'
import { DashboardAnalytics } from '../types'
import { formatCurrency, formatDateTime } from '../utils/format'
import { CardSkeleton } from '../components/ui/LoadingSkeleton'

const STAGE_COLORS = ['#3B82F6', '#8B5CF6', '#06B6D4', '#F59E0B', '#10B981', '#EF4444']

export function DashboardPage() {
  const [rangeKey, setRangeKey] = useState<'today' | '7d' | '30d' | '90d' | 'custom'>('30d')
  const [customStart, setCustomStart] = useState('')
  const [customEnd, setCustomEnd] = useState('')

  const { data, isLoading, error } = useQuery<DashboardAnalytics>({
    queryKey: ['dashboard-analytics', rangeKey, customStart, customEnd],
    queryFn: async () => {
      const params: Record<string, string> = { range_key: rangeKey }
      if (rangeKey === 'custom' && customStart && customEnd) {
        params.start_date = new Date(customStart).toISOString()
        params.end_date = new Date(customEnd).toISOString()
      }
      return (await api.get('/analytics/dashboard', { params })).data
    },
  })

  const kpiCards = data
    ? [
        { label: 'Total Customers', value: data.kpis.total_customers, icon: Users, color: 'text-blue-400' },
        { label: 'Total Leads', value: data.kpis.total_leads, icon: UserPlus, color: 'text-violet-400' },
        { label: 'New Leads (Month)', value: data.kpis.new_leads_this_month, icon: TrendingUp, color: 'text-cyan-400' },
        { label: 'Active Deals', value: data.kpis.active_deals, icon: Briefcase, color: 'text-amber-400' },
        { label: 'Total Revenue', value: formatCurrency(data.kpis.total_revenue), icon: DollarSign, color: 'text-emerald-400' },
        { label: 'Conversion Rate', value: `${data.kpis.conversion_rate}%`, icon: CheckCircle2, color: 'text-cyan-400' },
        { label: 'Pending Follow-ups', value: data.kpis.pending_follow_ups, icon: Clock, color: 'text-violet-400' },
        { label: 'Tasks Due Today', value: data.kpis.tasks_due_today, icon: Calendar, color: 'text-blue-400' },
      ]
    : []

  return (
    <div className="space-y-6">
      {/* Header + Date Range Filter */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Executive Dashboard</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Real-time pipeline telemetry, revenue performance, and team activity.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['today', '7d', '30d', '90d', 'custom'] as const).map((r) => (
            <button
              key={r}
              onClick={() => setRangeKey(r)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all ${
                rangeKey === r
                  ? 'bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-md shadow-blue-500/20'
                  : 'bg-slate-200/70 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-700'
              }`}
            >
              {r === 'today' ? 'Today' : r === '7d' ? 'Last 7d' : r === '30d' ? 'Last 30d' : r === '90d' ? 'Last 90d' : 'Custom'}
            </button>
          ))}
          {rangeKey === 'custom' && (
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="nexus-input py-1 px-2 text-xs w-auto"
              />
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="nexus-input py-1 px-2 text-xs w-auto"
              />
            </div>
          )}
        </div>
      </div>

      {isLoading && <CardSkeleton count={8} />}

      {error && (
        <div className="glass-card p-6 border-rose-500/30 text-rose-400 text-sm">
          Failed to load dashboard metrics. Please try refreshing.
        </div>
      )}

      {data && (
        <>
          {data.kpis.overdue_tasks > 0 && (
            <div className="flex items-center gap-3 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-sm">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <span>
                You have <strong>{data.kpis.overdue_tasks}</strong> overdue task(s) requiring attention.
              </span>
            </div>
          )}

          {/* KPI Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {kpiCards.map((kpi, idx) => {
              const Icon = kpi.icon
              return (
                <motion.div
                  key={kpi.label}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.04 }}
                  className="glass-card p-5 hover:border-cyan-500/40"
                >
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{kpi.label}</span>
                    <div className={`p-2 rounded-xl bg-slate-800/60 ${kpi.color}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="text-2xl font-bold tracking-tight">{kpi.value}</div>
                </motion.div>
              )
            })}
          </div>

          {/* Charts Row 1 */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 glass-card p-5">
              <h3 className="text-sm font-semibold mb-4">Monthly Revenue Trend</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.monthly_revenue}>
                    <defs>
                      <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#06B6D4" stopOpacity={0.4} />
                        <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                    <XAxis dataKey="label" stroke="#94A3B8" fontSize={12} />
                    <YAxis stroke="#94A3B8" fontSize={12} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#0F172A', borderColor: '#1E293B', borderRadius: 12 }}
                    />
                    <Area type="monotone" dataKey="value" stroke="#06B6D4" fillOpacity={1} fill="url(#revGrad)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="glass-card p-5">
              <h3 className="text-sm font-semibold mb-4">Deal Distribution by Stage</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.deals_by_stage.filter((d) => (d.count ?? 0) > 0)}
                      dataKey="count"
                      nameKey="label"
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={80}
                      paddingAngle={4}
                    >
                      {data.deals_by_stage.map((_, index) => (
                        <Cell key={index} fill={STAGE_COLORS[index % STAGE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{ backgroundColor: '#0F172A', borderColor: '#1E293B', borderRadius: 12 }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Charts Row 2 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="glass-card p-5">
              <h3 className="text-sm font-semibold mb-4">Lead Conversion Funnel</h3>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.lead_funnel} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                    <XAxis type="number" stroke="#94A3B8" fontSize={12} />
                    <YAxis dataKey="label" type="category" stroke="#94A3B8" fontSize={12} width={90} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#0F172A', borderColor: '#1E293B', borderRadius: 12 }}
                    />
                    <Bar dataKey="value" fill="#8B5CF6" radius={[0, 8, 8, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="glass-card p-5">
              <h3 className="text-sm font-semibold mb-4">Customer Acquisition Trend</h3>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.customer_growth}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                    <XAxis dataKey="label" stroke="#94A3B8" fontSize={12} />
                    <YAxis stroke="#94A3B8" fontSize={12} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#0F172A', borderColor: '#1E293B', borderRadius: 12 }}
                    />
                    <Bar dataKey="value" fill="#3B82F6" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Rep Performance + Recent Activity */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="glass-card p-5">
              <h3 className="text-sm font-semibold mb-4">Sales Performance by Representative</h3>
              {data.rep_performance.length === 0 ? (
                <p className="text-sm text-slate-400 py-6 text-center">No sales representatives yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-xs text-slate-400 border-b border-slate-800">
                        <th className="pb-2">Rep</th>
                        <th className="pb-2">Won</th>
                        <th className="pb-2">Active</th>
                        <th className="pb-2 text-right">Revenue</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {data.rep_performance.map((rep) => (
                        <tr key={rep.user_id}>
                          <td className="py-2.5 font-medium">{rep.name}</td>
                          <td className="py-2.5">{rep.deals_won}</td>
                          <td className="py-2.5">{rep.active_deals}</td>
                          <td className="py-2.5 text-right text-emerald-400 font-semibold">
                            {formatCurrency(rep.revenue)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="glass-card p-5">
              <h3 className="text-sm font-semibold mb-4 flex items-center gap-2">
                <Activity className="w-4 h-4 text-cyan-400" /> Recent Activity Timeline
              </h3>
              {data.recent_activities.length === 0 ? (
                <p className="text-sm text-slate-400 py-6 text-center">No recent activities recorded.</p>
              ) : (
                <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
                  {data.recent_activities.map((act) => (
                    <div key={act.id} className="flex items-start gap-3 text-sm">
                      <div className="w-2 h-2 rounded-full bg-cyan-400 mt-1.5 shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="font-medium truncate">{act.subject}</p>
                        <p className="text-xs text-slate-400">
                          {act.user_name || 'System'} • {formatDateTime(act.created_at)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
