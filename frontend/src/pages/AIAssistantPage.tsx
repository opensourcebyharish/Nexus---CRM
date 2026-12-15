import React, { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Bot, Send, Sparkles, AlertCircle, Mail } from 'lucide-react'
import { api } from '../services/api'
import { Lead } from '../types'

const SAMPLE_PROMPTS = [
  'How many new leads did we receive this month?',
  'Which deals are most likely to close?',
  'What is our total active pipeline value?',
  'Show my overdue tasks',
]

export function AIAssistantPage() {
  const [question, setQuestion] = useState('')
  const [messages, setMessages] = useState<Array<{ role: 'user' | 'assistant'; text: string; data?: any }>>([])
  const [emailEntityId, setEmailEntityId] = useState('')
  const [emailGoal, setEmailGoal] = useState('Schedule discovery call')
  const [generatedEmail, setGeneratedEmail] = useState<any>(null)

  const { data: integration } = useQuery({
    queryKey: ['integrations'],
    queryFn: async () => (await api.get('/settings/integrations')).data,
  })

  const { data: leadsData } = useQuery({
    queryKey: ['leads-for-ai'],
    queryFn: async () => (await api.get('/leads', { params: { page_size: 50 } })).data,
  })
  const leads: Lead[] = leadsData?.items || []

  const askMut = useMutation({
    mutationFn: (q: string) => api.post('/ai/assistant', { question: q }),
    onSuccess: (res, q) => {
      setMessages((prev) => [
        ...prev,
        { role: 'user', text: q },
        { role: 'assistant', text: res.data.answer, data: res.data.data_points },
      ])
    },
  })

  const emailMut = useMutation({
    mutationFn: () =>
      api.post('/ai/generate-email', {
        entity_type: 'lead',
        entity_id: Number(emailEntityId),
        tone: 'professional',
        goal: emailGoal,
      }),
    onSuccess: (res) => setGeneratedEmail(res.data),
  })

  const handleAsk = (q: string) => {
    if (!q.trim()) return
    setQuestion('')
    askMut.mutate(q)
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <Bot className="w-6 h-6 text-cyan-400" /> Nexus AI Assistant
        </h1>
        <p className="text-sm text-slate-400">
          Query your live CRM data in natural language and generate contextual sales emails.
        </p>
      </div>

      {integration && !integration.ai_configured && (
        <div className="flex items-start gap-3 p-4 rounded-2xl bg-blue-500/10 border border-blue-500/30 text-sm text-blue-200">
          <AlertCircle className="w-5 h-5 text-cyan-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">LLM API Key Not Configured</p>
            <p className="text-xs text-slate-300 mt-0.5">
              Set <code className="text-cyan-300">LLM_API_KEY</code> in your backend environment to enable generative email drafting and narrative AI answers. Deterministic CRM data queries and lead scoring remain fully operational.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Chat */}
        <div className="lg:col-span-2 glass-card p-5 flex flex-col h-[560px]">
          <div className="flex flex-wrap gap-2 mb-4">
            {SAMPLE_PROMPTS.map((p) => (
              <button
                key={p}
                onClick={() => handleAsk(p)}
                className="text-xs px-3 py-1.5 rounded-full bg-slate-800/80 hover:bg-slate-700 text-cyan-300 border border-slate-700 transition-colors"
              >
                {p}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto space-y-3 pr-1 mb-4">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-slate-400">
                <Sparkles className="w-10 h-10 text-cyan-400/50 mb-3" />
                <p className="text-sm font-medium">Ask anything about your pipeline, leads, or tasks</p>
                <p className="text-xs mt-1">All answers are grounded in your authenticated organization database.</p>
              </div>
            ) : (
              messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`p-3.5 rounded-2xl text-sm max-w-[85%] ${
                    m.role === 'user'
                      ? 'ml-auto bg-blue-600 text-white'
                      : 'bg-slate-900/80 border border-slate-800 text-slate-200'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{m.text}</p>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              handleAsk(question)
            }}
            className="flex gap-2"
          >
            <input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask Nexus AI about your CRM..."
              className="nexus-input flex-1"
            />
            <button type="submit" disabled={askMut.isPending} className="nexus-btn-primary">
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>

        {/* Email Generator */}
        <div className="glass-card p-5 space-y-4">
          <h3 className="font-semibold flex items-center gap-2">
            <Mail className="w-4 h-4 text-violet-400" /> AI Sales Email Generator
          </h3>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Select Lead</label>
            <select
              value={emailEntityId}
              onChange={(e) => setEmailEntityId(e.target.value)}
              className="nexus-input"
            >
              <option value="">Choose a lead...</option>
              {leads.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.first_name} {l.last_name} ({l.company || l.email})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Email Goal</label>
            <input
              value={emailGoal}
              onChange={(e) => setEmailGoal(e.target.value)}
              className="nexus-input"
            />
          </div>
          <button
            onClick={() => emailMut.mutate()}
            disabled={!emailEntityId || emailMut.isPending}
            className="nexus-btn-primary w-full"
          >
            <Sparkles className="w-4 h-4" /> Generate Email
          </button>

          {generatedEmail && (
            <div className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800 text-xs space-y-2">
              {!generatedEmail.configured ? (
                <p className="text-amber-300">{generatedEmail.message}</p>
              ) : (
                <>
                  <p className="font-semibold text-cyan-300">Subject: {generatedEmail.subject}</p>
                  <p className="whitespace-pre-wrap text-slate-300">{generatedEmail.body}</p>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
