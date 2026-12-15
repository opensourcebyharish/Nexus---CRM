import React, { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, DollarSign, TrendingUp } from 'lucide-react'
import { api } from '../services/api'
import { Customer, Deal, DealStage } from '../types'
import { formatCurrency } from '../utils/format'
import { useToast } from '../context/ToastContext'
import { Modal } from '../components/ui/Modal'

const STAGES: DealStage[] = ['Prospecting', 'Qualification', 'Proposal', 'Negotiation', 'Won', 'Lost']

const STAGE_ACCENT: Record<DealStage, string> = {
  Prospecting: 'border-t-blue-500',
  Qualification: 'border-t-violet-500',
  Proposal: 'border-t-cyan-500',
  Negotiation: 'border-t-amber-500',
  Won: 'border-t-emerald-500',
  Lost: 'border-t-rose-500',
}

export function PipelinePage() {
  const queryClient = useQueryClient()
  const { addToast } = useToast()
  const [draggedDealId, setDraggedDealId] = useState<number | null>(null)
  const [createOpen, setCreateOpen] = useState(false)

  const [form, setForm] = useState({
    name: '',
    customer_id: '',
    value: 15000,
    stage: 'Prospecting' as DealStage,
    probability: 20,
    expected_close_date: '',
    description: '',
  })

  const { data: deals = [], isLoading } = useQuery<Deal[]>({
    queryKey: ['deals'],
    queryFn: async () => (await api.get('/deals')).data,
  })

  const { data: customersData } = useQuery({
    queryKey: ['customers-all'],
    queryFn: async () => (await api.get('/customers', { params: { page_size: 100 } })).data,
  })
  const customers: Customer[] = customersData?.items || []

  const createMut = useMutation({
    mutationFn: (payload: any) => api.post('/deals', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['deals'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-analytics'] })
      addToast('Deal created', 'success')
      setCreateOpen(false)
      setForm({ name: '', customer_id: '', value: 15000, stage: 'Prospecting', probability: 20, expected_close_date: '', description: '' })
    },
    onError: (err: any) => addToast(err?.response?.data?.detail || 'Failed to create deal', 'error'),
  })

  const stageMut = useMutation({
    mutationFn: ({ id, stage }: { id: number; stage: DealStage }) =>
      api.patch(`/deals/${id}/stage`, { stage }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['deals'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-analytics'] })
      addToast('Deal stage updated', 'success')
    },
    onError: () => addToast('Failed to update deal stage', 'error'),
  })

  const activeDeals = deals.filter((d) => d.stage !== 'Won' && d.stage !== 'Lost')
  const totalPipeline = activeDeals.reduce((acc, d) => acc + d.value, 0)
  const weightedPipeline = activeDeals.reduce((acc, d) => acc + d.weighted_value, 0)

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Sales Pipeline</h1>
          <p className="text-sm text-slate-400">Drag and drop deals across stages to update forecasts in real time.</p>
        </div>
        <button onClick={() => setCreateOpen(true)} className="nexus-btn-primary">
          <Plus className="w-4 h-4" /> New Deal
        </button>
      </div>

      {/* Forecasting Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="glass-card p-4 flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-blue-500/15 text-blue-400">
            <DollarSign className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-400">Active Pipeline</p>
            <p className="text-lg font-bold">{formatCurrency(totalPipeline)}</p>
          </div>
        </div>
        <div className="glass-card p-4 flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-cyan-500/15 text-cyan-400">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-400">Weighted Forecast</p>
            <p className="text-lg font-bold text-cyan-400">{formatCurrency(weightedPipeline)}</p>
          </div>
        </div>
        <div className="glass-card p-4 flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-emerald-500/15 text-emerald-400">
            <DollarSign className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-400">Closed Won</p>
            <p className="text-lg font-bold text-emerald-400">
              {formatCurrency(deals.filter((d) => d.stage === 'Won').reduce((s, d) => s + d.value, 0))}
            </p>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="glass-card p-8 text-sm text-slate-400">Loading pipeline...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 items-start">
          {STAGES.map((stage) => {
            const stageDeals = deals.filter((d) => d.stage === stage)
            const stageTotal = stageDeals.reduce((s, d) => s + d.value, 0)
            return (
              <div
                key={stage}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (draggedDealId !== null) {
                    const deal = deals.find((d) => d.id === draggedDealId)
                    if (deal && deal.stage !== stage) {
                      stageMut.mutate({ id: draggedDealId, stage })
                    }
                    setDraggedDealId(null)
                  }
                }}
                className={`glass-card p-3 border-t-4 ${STAGE_ACCENT[stage]} min-h-[380px] flex flex-col gap-3`}
              >
                <div className="flex items-center justify-between px-1">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider">{stage}</h3>
                    <p className="text-[11px] text-slate-400">{formatCurrency(stageTotal)}</p>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-xs bg-slate-800 text-slate-300">
                    {stageDeals.length}
                  </span>
                </div>

                <div className="space-y-2.5 flex-1">
                  {stageDeals.map((deal) => (
                    <div
                      key={deal.id}
                      draggable
                      onDragStart={() => setDraggedDealId(deal.id)}
                      className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 hover:border-cyan-500/40 cursor-grab active:cursor-grabbing transition-all space-y-2"
                    >
                      <p className="text-sm font-semibold leading-snug">{deal.name}</p>
                      {deal.customer_name && (
                        <p className="text-xs text-slate-400 truncate">{deal.customer_name}</p>
                      )}
                      <div className="flex items-center justify-between text-xs pt-1">
                        <span className="font-bold text-emerald-400">{formatCurrency(deal.value)}</span>
                        <span className="text-slate-400">{deal.probability}%</span>
                      </div>
                      <select
                        value={deal.stage}
                        onChange={(e) => stageMut.mutate({ id: deal.id, stage: e.target.value as DealStage })}
                        className="w-full text-[11px] bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-slate-300"
                      >
                        {STAGES.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create New Deal">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            createMut.mutate({
              ...form,
              customer_id: form.customer_id ? Number(form.customer_id) : undefined,
              expected_close_date: form.expected_close_date ? new Date(form.expected_close_date).toISOString() : undefined,
            })
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs text-slate-400 mb-1">Deal Name *</label>
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="nexus-input" placeholder="Enterprise License Renewal" />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Customer</label>
            <select value={form.customer_id} onChange={(e) => setForm({ ...form, customer_id: e.target.value })} className="nexus-input">
              <option value="">Select customer...</option>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.company} ({c.name})</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Deal Value ($)</label>
              <input type="number" min={0} value={form.value} onChange={(e) => setForm({ ...form, value: Number(e.target.value) })} className="nexus-input" />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Stage</label>
              <select value={form.stage} onChange={(e) => setForm({ ...form, stage: e.target.value as DealStage })} className="nexus-input">
                {STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Probability (%)</label>
              <input type="number" min={0} max={100} value={form.probability} onChange={(e) => setForm({ ...form, probability: Number(e.target.value) })} className="nexus-input" />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Expected Close Date</label>
              <input type="date" value={form.expected_close_date} onChange={(e) => setForm({ ...form, expected_close_date: e.target.value })} className="nexus-input" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="nexus-btn-secondary">Cancel</button>
            <button type="submit" disabled={createMut.isPending} className="nexus-btn-primary">Create Deal</button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
