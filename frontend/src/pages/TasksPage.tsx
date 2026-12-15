import React, { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, CheckCircle2, Circle, AlertTriangle, Calendar, List, Trash2 } from 'lucide-react'
import { api } from '../services/api'
import { TaskItem, User } from '../types'
import { formatDateTime } from '../utils/format'
import { useToast } from '../context/ToastContext'
import { Modal } from '../components/ui/Modal'
import { EmptyState } from '../components/ui/EmptyState'

export function TasksPage() {
  const queryClient = useQueryClient()
  const { addToast } = useToast()

  const [view, setView] = useState<'list' | 'calendar'>('list')
  const [overdueOnly, setOverdueOnly] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)
  const [form, setForm] = useState({
    title: '',
    description: '',
    task_type: 'Follow-up',
    priority: 'Medium',
    due_date: '',
    assigned_to_id: '',
  })

  const { data: users = [] } = useQuery<User[]>({
    queryKey: ['users'],
    queryFn: async () => (await api.get('/users')).data,
  })

  const { data: tasks = [], isLoading } = useQuery<TaskItem[]>({
    queryKey: ['tasks', overdueOnly],
    queryFn: async () => (await api.get('/tasks', { params: { overdue_only: overdueOnly } })).data,
  })

  const createMut = useMutation({
    mutationFn: (payload: any) => api.post('/tasks', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-analytics'] })
      addToast('Task created', 'success')
      setCreateOpen(false)
      setForm({ title: '', description: '', task_type: 'Follow-up', priority: 'Medium', due_date: '', assigned_to_id: '' })
    },
  })

  const toggleMut = useMutation({
    mutationFn: (id: number) => api.patch(`/tasks/${id}/complete`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard-analytics'] })
    },
  })

  const deleteMut = useMutation({
    mutationFn: (id: number) => api.delete(`/tasks/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] })
      addToast('Task deleted', 'success')
    },
  })

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Tasks & Follow-ups</h1>
          <p className="text-sm text-slate-400">Stay on top of calls, emails, meetings, and overdue follow-ups.</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setOverdueOnly((o) => !o)}
            className={`px-3 py-2 rounded-xl text-xs font-medium border transition-all ${
              overdueOnly
                ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                : 'bg-slate-900 border-slate-800 text-slate-300'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5 inline mr-1" /> Overdue Only
          </button>
          <button
            onClick={() => setView(view === 'list' ? 'calendar' : 'list')}
            className="nexus-btn-secondary"
          >
            {view === 'list' ? <Calendar className="w-4 h-4" /> : <List className="w-4 h-4" />}
            {view === 'list' ? 'Calendar' : 'List'}
          </button>
          <button onClick={() => setCreateOpen(true)} className="nexus-btn-primary">
            <Plus className="w-4 h-4" /> New Task
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="glass-card p-8 text-sm text-slate-400">Loading tasks...</div>
      ) : tasks.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title="All caught up!"
          description="No tasks match your current filter. Create a follow-up task to keep deals moving."
          action={
            <button onClick={() => setCreateOpen(true)} className="nexus-btn-primary">
              <Plus className="w-4 h-4" /> Create Task
            </button>
          }
        />
      ) : view === 'list' ? (
        <div className="space-y-2.5">
          {tasks.map((t) => (
            <div
              key={t.id}
              className={`glass-card p-4 flex items-center justify-between gap-4 ${
                t.is_overdue ? 'border-amber-500/40' : ''
              }`}
            >
              <div className="flex items-start gap-3">
                <button
                  onClick={() => toggleMut.mutate(t.id)}
                  className="mt-0.5 text-cyan-400 hover:text-cyan-300"
                  aria-label="Toggle task complete"
                >
                  {t.is_completed ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                  ) : (
                    <Circle className="w-5 h-5" />
                  )}
                </button>
                <div>
                  <p className={`font-medium text-sm ${t.is_completed ? 'line-through text-slate-500' : ''}`}>
                    {t.title}
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {t.task_type} • Priority: {t.priority} • Assigned: {t.assigned_to_name || 'Unassigned'} • Due:{' '}
                    <span className={t.is_overdue ? 'text-amber-400 font-semibold' : ''}>
                      {formatDateTime(t.due_date)}
                    </span>
                  </p>
                </div>
              </div>
              <button
                onClick={() => deleteMut.mutate(t.id)}
                className="p-1.5 rounded-lg hover:bg-slate-800 text-rose-400"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {tasks.map((t) => (
            <div key={t.id} className="glass-card p-4 space-y-2">
              <div className="flex justify-between items-center text-xs">
                <span className="px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-400">{t.task_type}</span>
                <span className={t.is_overdue ? 'text-amber-400' : 'text-slate-400'}>
                  {formatDateTime(t.due_date)}
                </span>
              </div>
              <p className="font-semibold text-sm">{t.title}</p>
              <p className="text-xs text-slate-400">{t.description || 'No description'}</p>
            </div>
          ))}
        </div>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Task">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            createMut.mutate({
              ...form,
              assigned_to_id: form.assigned_to_id ? Number(form.assigned_to_id) : undefined,
              due_date: form.due_date ? new Date(form.due_date).toISOString() : undefined,
            })
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs text-slate-400 mb-1">Title *</label>
            <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="nexus-input" placeholder="Follow up with decision maker" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Type</label>
              <select value={form.task_type} onChange={(e) => setForm({ ...form, task_type: e.target.value })} className="nexus-input">
                {['Phone call', 'Email', 'Meeting', 'Follow-up', 'General task'].map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Priority</label>
              <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className="nexus-input">
                {['Low', 'Medium', 'High', 'Urgent'].map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Due Date & Time</label>
              <input type="datetime-local" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} className="nexus-input" />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Assign To</label>
              <select value={form.assigned_to_id} onChange={(e) => setForm({ ...form, assigned_to_id: e.target.value })} className="nexus-input">
                <option value="">Assign to me</option>
                {users.map((u) => <option key={u.id} value={u.id}>{u.full_name}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Description</label>
            <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="nexus-input" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className="nexus-btn-secondary">Cancel</button>
            <button type="submit" className="nexus-btn-primary">Create Task</button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
