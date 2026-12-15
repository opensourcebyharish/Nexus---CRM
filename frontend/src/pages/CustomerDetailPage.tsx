import React, { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Sparkles, Briefcase, CheckSquare, FileText } from 'lucide-react'
import { api } from '../services/api'
import { formatCurrency, formatDateTime } from '../utils/format'
import { useToast } from '../context/ToastContext'

export function CustomerDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { addToast } = useToast()
  const [noteText, setNoteText] = useState('')
  const [aiSummary, setAiSummary] = useState<any>(null)

  const { data, isLoading } = useQuery({
    queryKey: ['customer-detail', id],
    queryFn: async () => (await api.get(`/customers/${id}/detail`)).data,
  })

  const summaryMut = useMutation({
    mutationFn: () => api.post('/ai/customer-summary', { customer_id: Number(id) }),
    onSuccess: (res) => setAiSummary(res.data),
  })

  const addNoteMut = useMutation({
    mutationFn: (content: string) =>
      api.post('/notes', { entity_type: 'customer', entity_id: Number(id), content }),
    onSuccess: () => {
      setNoteText('')
      queryClient.invalidateQueries({ queryKey: ['customer-detail', id] })
      addToast('Note added', 'success')
    },
  })

  if (isLoading || !data) {
    return <div className="glass-card p-8 text-sm text-slate-400">Loading customer profile...</div>
  }

  const { customer, deals, tasks, activities, notes } = data

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/customers')} className="nexus-btn-secondary p-2">
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-2xl font-bold">{customer.company}</h1>
            <p className="text-sm text-slate-400">{customer.name} • {customer.email}</p>
          </div>
        </div>
        <button onClick={() => summaryMut.mutate()} className="nexus-btn-secondary">
          <Sparkles className="w-4 h-4 text-cyan-400" />
          {summaryMut.isPending ? 'Summarizing...' : 'AI Customer Summary'}
        </button>
      </div>

      {aiSummary && (
        <div className="glass-card p-5 border-cyan-500/30 space-y-2">
          <h3 className="font-semibold text-sm flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-cyan-400" /> AI Customer Summary
          </h3>
          <p className="text-sm text-slate-300">{aiSummary.summary}</p>
          <p className="text-xs text-cyan-400">Next Step: {aiSummary.recommended_next_step}</p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="glass-card p-5 space-y-3 text-sm">
          <h3 className="font-semibold text-base">Account Overview</h3>
          <div className="flex justify-between"><span className="text-slate-400">Segment</span><span>{customer.segment}</span></div>
          <div className="flex justify-between"><span className="text-slate-400">Type</span><span>{customer.customer_type}</span></div>
          <div className="flex justify-between"><span className="text-slate-400">Phone</span><span>{customer.phone || '—'}</span></div>
          <div className="flex justify-between"><span className="text-slate-400">Industry</span><span>{customer.industry || '—'}</span></div>
          <div className="flex justify-between"><span className="text-slate-400">Lifetime Value</span><span className="text-emerald-400 font-bold">{formatCurrency(customer.lifetime_value)}</span></div>
        </div>

        <div className="lg:col-span-2 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="glass-card p-5">
              <h3 className="font-semibold text-sm mb-3 flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-blue-400" /> Associated Deals ({deals.length})
              </h3>
              <div className="space-y-2">
                {deals.length === 0 ? (
                  <p className="text-xs text-slate-400">No deals yet.</p>
                ) : (
                  deals.map((d: any) => (
                    <div key={d.id} className="p-2.5 rounded-xl bg-slate-900/50 border border-slate-800 flex justify-between text-xs">
                      <span className="font-medium">{d.name}</span>
                      <span className="text-emerald-400 font-semibold">{formatCurrency(d.value)} ({d.stage})</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="glass-card p-5">
              <h3 className="font-semibold text-sm mb-3 flex items-center gap-2">
                <CheckSquare className="w-4 h-4 text-violet-400" /> Tasks ({tasks.length})
              </h3>
              <div className="space-y-2">
                {tasks.length === 0 ? (
                  <p className="text-xs text-slate-400">No tasks linked.</p>
                ) : (
                  tasks.map((t: any) => (
                    <div key={t.id} className="p-2.5 rounded-xl bg-slate-900/50 border border-slate-800 flex justify-between text-xs">
                      <span className={t.is_completed ? 'line-through text-slate-500' : ''}>{t.title}</span>
                      <span className="text-slate-400">{t.priority}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          <div className="glass-card p-5 space-y-4">
            <h3 className="font-semibold text-sm flex items-center gap-2">
              <FileText className="w-4 h-4 text-cyan-400" /> Notes & Activity History
            </h3>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (noteText.trim()) addNoteMut.mutate(noteText)
              }}
              className="flex gap-2"
            >
              <input
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="Add account note..."
                className="nexus-input flex-1"
              />
              <button type="submit" className="nexus-btn-primary">Save</button>
            </form>
            <div className="space-y-2">
              {notes.map((n: any) => (
                <div key={n.id} className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 text-sm">
                  <p>{n.content}</p>
                  <p className="text-xs text-slate-500 mt-1">{formatDateTime(n.created_at)}</p>
                </div>
              ))}
              {activities.map((a: any) => (
                <div key={a.id} className="p-2.5 rounded-xl bg-slate-900/30 border border-slate-800/50 text-xs flex justify-between">
                  <span>{a.subject}</span>
                  <span className="text-slate-500">{formatDateTime(a.created_at)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
