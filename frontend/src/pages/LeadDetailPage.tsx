import React, { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Sparkles, Mail, ArrowRightCircle, Send } from 'lucide-react'
import { api } from '../services/api'
import { ActivityItem, Lead } from '../types'
import { formatCurrency, formatDateTime } from '../utils/format'
import { useToast } from '../context/ToastContext'

export function LeadDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { addToast } = useToast()

  const [noteText, setNoteText] = useState('')
  const [aiScore, setAiScore] = useState<any>(null)
  const [emailDraft, setEmailDraft] = useState<{ subject: string; body: string }>({ subject: '', body: '' })

  const { data: lead, isLoading } = useQuery<Lead>({
    queryKey: ['lead', id],
    queryFn: async () => (await api.get(`/leads/${id}`)).data,
  })

  const { data: activities = [] } = useQuery<ActivityItem[]>({
    queryKey: ['activities', 'lead', id],
    queryFn: async () => (await api.get('/activities', { params: { entity_type: 'lead', entity_id: id } })).data,
  })

  const scoreMut = useMutation({
    mutationFn: () => api.post('/ai/lead-score', { lead_id: Number(id) }),
    onSuccess: (res) => setAiScore(res.data),
  })

  const addNoteMut = useMutation({
    mutationFn: (content: string) =>
      api.post('/notes', { entity_type: 'lead', entity_id: Number(id), content }),
    onSuccess: () => {
      setNoteText('')
      queryClient.invalidateQueries({ queryKey: ['activities', 'lead', id] })
      addToast('Note added', 'success')
    },
  })

  const sendEmailMut = useMutation({
    mutationFn: () =>
      api.post('/email/send', {
        to_email: lead?.email,
        subject: emailDraft.subject,
        body: emailDraft.body,
        entity_type: 'lead',
        entity_id: Number(id),
      }),
    onSuccess: (res) => {
      if (res.data.sent) {
        addToast(res.data.message, 'success')
        setEmailDraft({ subject: '', body: '' })
        queryClient.invalidateQueries({ queryKey: ['activities', 'lead', id] })
      } else {
        addToast(res.data.message, 'info')
      }
    },
  })

  if (isLoading || !lead) {
    return <div className="glass-card p-8 text-sm text-slate-400">Loading lead profile...</div>
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate('/leads')} className="nexus-btn-secondary p-2">
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-2xl font-bold">
              {lead.first_name} {lead.last_name}
            </h1>
            <p className="text-sm text-slate-400">
              {lead.job_title || 'Contact'} at {lead.company || 'Unknown Company'}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <button onClick={() => scoreMut.mutate()} className="nexus-btn-secondary">
            <Sparkles className="w-4 h-4 text-cyan-400" />
            {scoreMut.isPending ? 'Scoring...' : 'AI Lead Score'}
          </button>
          {lead.status !== 'Converted' && (
            <button
              onClick={async () => {
                const res = await api.post(`/leads/${lead.id}/convert`, { create_deal: true })
                addToast('Lead converted!', 'success')
                navigate(`/customers/${res.data.customer_id}`)
              }}
              className="nexus-btn-primary"
            >
              <ArrowRightCircle className="w-4 h-4" /> Convert Lead
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Profile Info */}
        <div className="glass-card p-5 space-y-3 text-sm">
          <h3 className="font-semibold text-base mb-2">Lead Details</h3>
          <div className="flex justify-between"><span className="text-slate-400">Email</span><span>{lead.email}</span></div>
          <div className="flex justify-between"><span className="text-slate-400">Phone</span><span>{lead.phone || '—'}</span></div>
          <div className="flex justify-between"><span className="text-slate-400">Status</span><span className="text-cyan-400 font-medium">{lead.status}</span></div>
          <div className="flex justify-between"><span className="text-slate-400">Priority</span><span>{lead.priority}</span></div>
          <div className="flex justify-between"><span className="text-slate-400">Source</span><span>{lead.source}</span></div>
          <div className="flex justify-between"><span className="text-slate-400">Est. Value</span><span className="font-semibold text-emerald-400">{formatCurrency(lead.estimated_value)}</span></div>
          <div className="flex justify-between"><span className="text-slate-400">Owner</span><span>{lead.owner_name || 'Unassigned'}</span></div>
        </div>

        {/* AI Lead Score Panel */}
        <div className="lg:col-span-2 space-y-6">
          {aiScore && (
            <div className="glass-card p-5 border-cyan-500/30 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-cyan-400" /> AI Lead Score & Insights
                </h3>
                <span className="px-3 py-1 rounded-full text-sm font-bold bg-cyan-500/20 text-cyan-300">
                  {aiScore.score} / 100 ({aiScore.tier})
                </span>
              </div>
              <p className="text-sm text-slate-300">{aiScore.summary}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {aiScore.factors.map((f: any, i: number) => (
                  <div key={i} className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800 text-xs">
                    <div className="flex justify-between font-semibold">
                      <span>{f.factor}</span>
                      <span className="text-emerald-400">+{f.points} pts</span>
                    </div>
                    <p className="text-slate-400 mt-0.5">{f.reason}</p>
                  </div>
                ))}
              </div>
              {aiScore.suggested_actions?.length > 0 && (
                <div className="text-xs text-slate-300">
                  <strong className="text-cyan-400">Recommended Next Steps:</strong>{' '}
                  {aiScore.suggested_actions.join(' ')}
                </div>
              )}
            </div>
          )}

          {/* Email Composer */}
          <div className="glass-card p-5 space-y-3">
            <h3 className="font-semibold flex items-center gap-2">
              <Mail className="w-4 h-4 text-blue-400" /> Send Email
            </h3>
            <input
              placeholder="Email subject..."
              value={emailDraft.subject}
              onChange={(e) => setEmailDraft({ ...emailDraft, subject: e.target.value })}
              className="nexus-input"
            />
            <textarea
              rows={3}
              placeholder="Write your message..."
              value={emailDraft.body}
              onChange={(e) => setEmailDraft({ ...emailDraft, body: e.target.value })}
              className="nexus-input"
            />
            <div className="flex justify-end">
              <button
                onClick={() => sendEmailMut.mutate()}
                disabled={!emailDraft.subject || !emailDraft.body || sendEmailMut.isPending}
                className="nexus-btn-primary"
              >
                <Send className="w-4 h-4" /> Send Email
              </button>
            </div>
          </div>

          {/* Notes & Activity Timeline */}
          <div className="glass-card p-5 space-y-4">
            <h3 className="font-semibold">Activity & Notes Timeline</h3>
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
                placeholder="Add an internal note..."
                className="nexus-input flex-1"
              />
              <button type="submit" className="nexus-btn-primary">Add Note</button>
            </form>

            <div className="space-y-3">
              {activities.length === 0 ? (
                <p className="text-sm text-slate-400">No activities recorded yet.</p>
              ) : (
                activities.map((a) => (
                  <div key={a.id} className="p-3 rounded-xl bg-slate-900/50 border border-slate-800/80 text-sm">
                    <div className="flex justify-between">
                      <span className="font-medium">{a.subject}</span>
                      <span className="text-xs text-slate-500">{formatDateTime(a.created_at)}</span>
                    </div>
                    {a.description && <p className="text-xs text-slate-400 mt-1">{a.description}</p>}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
