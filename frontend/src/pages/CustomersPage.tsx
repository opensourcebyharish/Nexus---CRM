import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Search, Building2, Eye, Trash2 } from 'lucide-react'
import { api } from '../services/api'
import { Customer, PaginatedResponse } from '../types'
import { formatCurrency, formatDate } from '../utils/format'
import { useToast } from '../context/ToastContext'
import { Modal } from '../components/ui/Modal'
import { EmptyState } from '../components/ui/EmptyState'
import { TableSkeleton } from '../components/ui/LoadingSkeleton'

export function CustomersPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { addToast } = useToast()

  const [search, setSearch] = useState('')
  const [segmentFilter, setSegmentFilter] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [form, setForm] = useState({
    name: '',
    company: '',
    email: '',
    phone: '',
    website: '',
    industry: '',
    customer_type: 'SMB',
    segment: 'Growth',
    lifetime_value: 0,
    notes: '',
  })

  const { data, isLoading } = useQuery<PaginatedResponse<Customer>>({
    queryKey: ['customers', search, segmentFilter],
    queryFn: async () => {
      const params: Record<string, string> = {}
      if (search) params.search = search
      if (segmentFilter) params.segment = segmentFilter
      return (await api.get('/customers', { params })).data
    },
  })

  const createMut = useMutation({
    mutationFn: (payload: any) => api.post('/customers', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customers'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-analytics'] })
      addToast('Customer created successfully', 'success')
      setCreateOpen(false)
      setForm({
        name: '',
        company: '',
        email: '',
        phone: '',
        website: '',
        industry: '',
        customer_type: 'SMB',
        segment: 'Growth',
        lifetime_value: 0,
        notes: '',
      })
    },
    onError: (err: any) => addToast(err?.response?.data?.detail || 'Failed to create customer', 'error'),
  })

  const deleteMut = useMutation({
    mutationFn: (id: number) => api.delete(`/customers/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customers'] })
      addToast('Customer deleted', 'success')
    },
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Customer Directory</h1>
          <p className="text-sm text-slate-400">Manage accounts, lifetime value, and customer relationships.</p>
        </div>
        <button onClick={() => setCreateOpen(true)} className="nexus-btn-primary">
          <Plus className="w-4 h-4" /> New Customer
        </button>
      </div>

      <div className="glass-card p-4 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search customers or companies..."
            className="nexus-input pl-10"
          />
        </div>
        <select
          value={segmentFilter}
          onChange={(e) => setSegmentFilter(e.target.value)}
          className="nexus-input w-auto"
        >
          <option value="">All Segments</option>
          {['Enterprise', 'Mid-Market', 'Growth', 'Startup'].map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      {isLoading ? (
        <TableSkeleton />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No customers yet"
          description="Convert qualified leads or add a customer directly to track deals and communications."
          action={
            <button onClick={() => setCreateOpen(true)} className="nexus-btn-primary">
              <Plus className="w-4 h-4" /> Add Customer
            </button>
          }
        />
      ) : (
        <div className="glass-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-900/80 text-xs text-slate-400">
                <tr>
                  <th className="text-left px-4 py-3">Customer / Company</th>
                  <th className="text-left px-4 py-3">Segment</th>
                  <th className="text-left px-4 py-3">Type</th>
                  <th className="text-left px-4 py-3">LTV</th>
                  <th className="text-left px-4 py-3">Deals</th>
                  <th className="text-left px-4 py-3">Created</th>
                  <th className="text-right px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {data.items.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-900/40">
                    <td className="px-4 py-3">
                      <button
                        onClick={() => navigate(`/customers/${c.id}`)}
                        className="font-semibold hover:text-cyan-400 text-left"
                      >
                        {c.company}
                      </button>
                      <p className="text-xs text-slate-400">{c.name} • {c.email}</p>
                    </td>
                    <td className="px-4 py-3 text-xs">{c.segment}</td>
                    <td className="px-4 py-3 text-xs">{c.customer_type}</td>
                    <td className="px-4 py-3 font-semibold text-emerald-400">{formatCurrency(c.lifetime_value)}</td>
                    <td className="px-4 py-3">{c.deals_count}</td>
                    <td className="px-4 py-3 text-xs text-slate-400">{formatDate(c.created_at)}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-1.5">
                        <button
                          onClick={() => navigate(`/customers/${c.id}`)}
                          className="p-1.5 rounded-lg hover:bg-slate-800 text-cyan-400"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => deleteMut.mutate(c.id)}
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
        </div>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="New Customer" maxWidth="max-w-xl">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            createMut.mutate(form)
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Contact Name *</label>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="nexus-input" />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Company *</label>
              <input required value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} className="nexus-input" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Email *</label>
              <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="nexus-input" />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Phone</label>
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="nexus-input" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Type</label>
              <select value={form.customer_type} onChange={(e) => setForm({ ...form, customer_type: e.target.value })} className="nexus-input">
                {['SMB', 'Mid-Market', 'Enterprise'].map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Segment</label>
              <select value={form.segment} onChange={(e) => setForm({ ...form, segment: e.target.value })} className="nexus-input">
                {['Growth', 'Enterprise', 'Mid-Market', 'Startup'].map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">LTV ($)</label>
              <input type="number" min={0} value={form.lifetime_value} onChange={(e) => setForm({ ...form, lifetime_value: Number(e.target.value) })} className="nexus-input" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="nexus-btn-secondary">Cancel</button>
            <button type="submit" disabled={createMut.isPending} className="nexus-btn-primary">Create Customer</button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
