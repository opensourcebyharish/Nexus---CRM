import React, { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Plus,
  Search,
  Download,
  Upload,
  Trash2,
  ArrowRightCircle,
  Sparkles,
  Users,
  Eye,
} from 'lucide-react'
import { api } from '../services/api'
import { Lead, PaginatedResponse, User } from '../types'
import { formatCurrency, formatDate } from '../utils/format'
import { useToast } from '../context/ToastContext'
import { Modal } from '../components/ui/Modal'
import { EmptyState } from '../components/ui/EmptyState'
import { TableSkeleton } from '../components/ui/LoadingSkeleton'

const STATUS_BADGE: Record<string, string> = {
  New: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
  Contacted: 'bg-violet-500/15 text-violet-400 border-violet-500/30',
  Qualified: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30',
  Unqualified: 'bg-slate-500/15 text-slate-400 border-slate-500/30',
  Converted: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
}

export function LeadsPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { addToast } = useToast()

  const [search, setSearch] = useState(searchParams.get('search') || '')
  const [statusFilter, setStatusFilter] = useState('')
  const [priorityFilter, setPriorityFilter] = useState('')
  const [page, setPage] = useState(1)
  const [createOpen, setCreateOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Lead | null>(null)

  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    company: '',
    job_title: '',
    source: 'Website',
    industry: '',
    status: 'New',
    priority: 'Medium',
    estimated_value: 5000,
    owner_id: '',
    notes: '',
  })

  const { data: users = [] } = useQuery<User[]>({
    queryKey: ['users'],
    queryFn: async () => (await api.get('/users')).data,
  })

  const { data, isLoading } = useQuery<PaginatedResponse<Lead>>({
    queryKey: ['leads', search, statusFilter, priorityFilter, page],
    queryFn: async () => {
      const params: Record<string, string | number> = { page, page_size: 15 }
      if (search) params.search = search
      if (statusFilter) params.status = statusFilter
      if (priorityFilter) params.priority = priorityFilter
      return (await api.get('/leads', { params })).data
    },
  })

  const createMut = useMutation({
    mutationFn: (payload: any) => api.post('/leads', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leads'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-analytics'] })
      addToast('Lead created successfully', 'success')
      setCreateOpen(false)
      setForm({
        first_name: '',
        last_name: '',
        email: '',
        phone: '',
        company: '',
        job_title: '',
        source: 'Website',
        industry: '',
        status: 'New',
        priority: 'Medium',
        estimated_value: 5000,
        owner_id: '',
        notes: '',
      })
    },
    onError: (err: any) => addToast(err?.response?.data?.detail || 'Failed to create lead', 'error'),
  })

  const deleteMut = useMutation({
    mutationFn: (id: number) => api.delete(`/leads/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leads'] })
      addToast('Lead deleted', 'success')
      setDeleteTarget(null)
    },
    onError: (err: any) => addToast(err?.response?.data?.detail || 'Failed to delete lead', 'error'),
  })

  const convertMut = useMutation({
    mutationFn: (lead: Lead) =>
      api.post(`/leads/${lead.id}/convert`, {
        create_deal: true,
        deal_name: `${lead.company || lead.first_name} Opportunity`,
        deal_value: lead.estimated_value,
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['leads'] })
      queryClient.invalidateQueries({ queryKey: ['customers'] })
      queryClient.invalidateQueries({ queryKey: ['deals'] })
      addToast('Lead converted to Customer & Deal!', 'success')
      navigate(`/customers/${res.data.customer_id}`)
    },
    onError: (err: any) => addToast(err?.response?.data?.detail || 'Conversion failed', 'error'),
  })

  const handleExportCsv = async () => {
    const res = await api.get('/leads/export-csv', {
      params: statusFilter ? { status: statusFilter } : {},
      responseType: 'blob',
    })
    const url = window.URL.createObjectURL(new Blob([res.data]))
    const a = document.createElement('a')
    a.href = url
    a.download = 'nexus_leads_export.csv'
    a.click()
  }

  const handleImportCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const fd = new FormData()
    fd.append('file', file)
    try {
      const res = await api.post('/leads/import-csv', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      addToast(res.data.message, 'success')
      queryClient.invalidateQueries({ queryKey: ['leads'] })
    } catch (err: any) {
      addToast(err?.response?.data?.detail || 'CSV import failed', 'error')
    }
    e.target.value = ''
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Lead Management</h1>
          <p className="text-sm text-slate-400">Capture, qualify, score, and convert incoming prospects.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="nexus-btn-secondary cursor-pointer">
            <Upload className="w-4 h-4" /> Import CSV
            <input type="file" accept=".csv" onChange={handleImportCsv} className="hidden" />
          </label>
          <button onClick={handleExportCsv} className="nexus-btn-secondary">
            <Download className="w-4 h-4" /> Export CSV
          </button>
          <button onClick={() => setCreateOpen(true)} className="nexus-btn-primary">
            <Plus className="w-4 h-4" /> New Lead
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="glass-card p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            placeholder="Search name, email, company..."
            className="nexus-input pl-10"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value)
            setPage(1)
          }}
          className="nexus-input w-auto"
        >
          <option value="">All Statuses</option>
          {['New', 'Contacted', 'Qualified', 'Unqualified', 'Converted'].map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select
          value={priorityFilter}
          onChange={(e) => {
            setPriorityFilter(e.target.value)
            setPage(1)
          }}
          className="nexus-input w-auto"
        >
          <option value="">All Priorities</option>
          {['Low', 'Medium', 'High', 'Urgent'].map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      {isLoading ? (
        <TableSkeleton />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No leads found"
          description="Create your first lead or import a CSV list to start building your sales funnel."
          action={
            <button onClick={() => setCreateOpen(true)} className="nexus-btn-primary">
              <Plus className="w-4 h-4" /> Add First Lead
            </button>
          }
        />
      ) : (
        <div className="glass-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-100/80 dark:bg-slate-900/80 text-xs text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="text-left px-4 py-3">Lead</th>
                  <th className="text-left px-4 py-3">Company</th>
                  <th className="text-left px-4 py-3">Status</th>
                  <th className="text-left px-4 py-3">Priority</th>
                  <th className="text-left px-4 py-3">Est. Value</th>
                  <th className="text-left px-4 py-3">Owner</th>
                  <th className="text-left px-4 py-3">Created</th>
                  <th className="text-right px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70">
                {data.items.map((lead) => (
                  <tr
                    key={lead.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-900/40 transition-colors"
                  >
                    <td className="px-4 py-3">
                      <button
                        onClick={() => navigate(`/leads/${lead.id}`)}
                        className="font-semibold text-left hover:text-cyan-400"
                      >
                        {lead.first_name} {lead.last_name}
                      </button>
                      <p className="text-xs text-slate-400">{lead.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p>{lead.company || '—'}</p>
                      <p className="text-xs text-slate-400">{lead.job_title || ''}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2.5 py-1 rounded-full text-xs border ${STATUS_BADGE[lead.status] || ''}`}>
                        {lead.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs">{lead.priority}</td>
                    <td className="px-4 py-3 font-medium">{formatCurrency(lead.estimated_value)}</td>
                    <td className="px-4 py-3 text-xs text-slate-400">{lead.owner_name || 'Unassigned'}</td>
                    <td className="px-4 py-3 text-xs text-slate-400">{formatDate(lead.created_at)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => navigate(`/leads/${lead.id}`)}
                          title="View Lead & AI Score"
                          className="p-1.5 rounded-lg hover:bg-slate-800 text-cyan-400"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {lead.status !== 'Converted' && (
                          <button
                            onClick={() => convertMut.mutate(lead)}
                            title="Convert to Customer & Deal"
                            className="p-1.5 rounded-lg hover:bg-slate-800 text-emerald-400"
                          >
                            <ArrowRightCircle className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          onClick={() => setDeleteTarget(lead)}
                          title="Delete Lead"
                          className="p-1.5 rounded-lg hover:bg-slate-800 text-rose-400"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {data.total_pages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-slate-800 text-xs">
              <span>
                Page {data.page} of {data.total_pages} ({data.total} total)
              </span>
              <div className="flex gap-2">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="nexus-btn-secondary py-1 px-3 text-xs disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  disabled={page >= data.total_pages}
                  onClick={() => setPage((p) => p + 1)}
                  className="nexus-btn-secondary py-1 px-3 text-xs disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Create Lead Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create New Lead" maxWidth="max-w-2xl">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            createMut.mutate({
              ...form,
              owner_id: form.owner_id ? Number(form.owner_id) : undefined,
            })
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">First Name *</label>
              <input
                required
                value={form.first_name}
                onChange={(e) => setForm({ ...form, first_name: e.target.value })}
                className="nexus-input"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Last Name *</label>
              <input
                required
                value={form.last_name}
                onChange={(e) => setForm({ ...form, last_name: e.target.value })}
                className="nexus-input"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Email *</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="nexus-input"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Phone</label>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="nexus-input"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Company</label>
              <input
                value={form.company}
                onChange={(e) => setForm({ ...form, company: e.target.value })}
                className="nexus-input"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Job Title</label>
              <input
                value={form.job_title}
                onChange={(e) => setForm({ ...form, job_title: e.target.value })}
                className="nexus-input"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Source</label>
              <select
                value={form.source}
                onChange={(e) => setForm({ ...form, source: e.target.value })}
                className="nexus-input"
              >
                {['Website', 'Referral', 'LinkedIn', 'Cold Outreach', 'Event', 'Partner'].map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Priority</label>
              <select
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
                className="nexus-input"
              >
                {['Low', 'Medium', 'High', 'Urgent'].map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Est. Value ($)</label>
              <input
                type="number"
                min={0}
                value={form.estimated_value}
                onChange={(e) => setForm({ ...form, estimated_value: Number(e.target.value) })}
                className="nexus-input"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Assign Owner</label>
            <select
              value={form.owner_id}
              onChange={(e) => setForm({ ...form, owner_id: e.target.value })}
              className="nexus-input"
            >
              <option value="">Assign to me</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>{u.full_name} ({u.role_name})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Notes</label>
            <textarea
              rows={3}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="nexus-input"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="nexus-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={createMut.isPending} className="nexus-btn-primary">
              {createMut.isPending ? 'Saving...' : 'Create Lead'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation */}
      <Modal open={!!deleteTarget} onClose={() => setDeleteTarget(null)} title="Delete Lead">
        <p className="text-sm text-slate-300 mb-5">
          Are you sure you want to delete{' '}
          <strong>
            {deleteTarget?.first_name} {deleteTarget?.last_name}
          </strong>
          ? This action cannot be undone.
        </p>
        <div className="flex justify-end gap-2">
          <button onClick={() => setDeleteTarget(null)} className="nexus-btn-secondary">
            Cancel
          </button>
          <button
            onClick={() => deleteTarget && deleteMut.mutate(deleteTarget.id)}
            className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-medium"
          >
            Delete
          </button>
        </div>
      </Modal>
    </div>
  )
}
