import React, { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Shield, Users, Building2, Plug, User as UserIcon } from 'lucide-react'
import { api } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { useToast } from '../context/ToastContext'
import { User } from '../types'

export function SettingsPage() {
  const { user, refreshUser, hasPermission } = useAuth()
  const { theme, setTheme } = useTheme()
  const { addToast } = useToast()
  const queryClient = useQueryClient()

  const [tab, setTab] = useState<'profile' | 'org' | 'team' | 'integrations' | 'audit'>('profile')
  const [profileForm, setProfileForm] = useState({
    first_name: user?.first_name || '',
    last_name: user?.last_name || '',
    job_title: user?.job_title || '',
    phone: user?.phone || '',
  })

  const [newMember, setNewMember] = useState({
    first_name: '',
    last_name: '',
    email: '',
    password: '',
    role_name: 'Sales Representative',
  })

  const { data: org } = useQuery({
    queryKey: ['organization'],
    queryFn: async () => (await api.get('/settings/organization')).data,
  })

  const { data: team = [] } = useQuery<User[]>({
    queryKey: ['users'],
    queryFn: async () => (await api.get('/users')).data,
  })

  const { data: integrations } = useQuery({
    queryKey: ['integrations'],
    queryFn: async () => (await api.get('/settings/integrations')).data,
  })

  const { data: auditLogs = [] } = useQuery({
    queryKey: ['audit-logs'],
    queryFn: async () => (await api.get('/settings/audit-logs')).data,
    enabled: hasPermission('audit:read') && tab === 'audit',
  })

  const profileMut = useMutation({
    mutationFn: () => api.put('/users/me/profile', profileForm),
    onSuccess: async () => {
      await refreshUser()
      addToast('Profile updated', 'success')
    },
  })

  const addMemberMut = useMutation({
    mutationFn: () => api.post('/users', newMember),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] })
      addToast('Team member added', 'success')
      setNewMember({ first_name: '', last_name: '', email: '', password: '', role_name: 'Sales Representative' })
    },
    onError: (err: any) => addToast(err?.response?.data?.detail || 'Failed to add member', 'error'),
  })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings & Administration</h1>
        <p className="text-sm text-slate-400">Manage your profile, organization, team roles, and integrations.</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'profile', label: 'Profile & Theme', icon: UserIcon },
          { id: 'org', label: 'Organization', icon: Building2 },
          { id: 'team', label: 'Team & Roles', icon: Users },
          { id: 'integrations', label: 'Integrations & AI', icon: Plug },
          ...(hasPermission('audit:read') ? [{ id: 'audit', label: 'Audit Logs', icon: Shield }] : []),
        ].map((t) => {
          const Icon = t.icon
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id as any)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium transition-all ${
                tab === t.id ? 'bg-blue-600 text-white' : 'bg-slate-900 text-slate-300 border border-slate-800'
              }`}
            >
              <Icon className="w-4 h-4" /> {t.label}
            </button>
          )
        })}
      </div>

      {tab === 'profile' && (
        <div className="glass-card p-6 max-w-xl space-y-4">
          <h3 className="font-semibold">Personal Profile</h3>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">First Name</label>
              <input value={profileForm.first_name} onChange={(e) => setProfileForm({ ...profileForm, first_name: e.target.value })} className="nexus-input" />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Last Name</label>
              <input value={profileForm.last_name} onChange={(e) => setProfileForm({ ...profileForm, last_name: e.target.value })} className="nexus-input" />
            </div>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Job Title</label>
            <input value={profileForm.job_title} onChange={(e) => setProfileForm({ ...profileForm, job_title: e.target.value })} className="nexus-input" />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Theme Preference</label>
            <select value={theme} onChange={(e) => setTheme(e.target.value as any)} className="nexus-input">
              <option value="dark">Dark (Futuristic Navy)</option>
              <option value="light">Light</option>
            </select>
          </div>
          <button onClick={() => profileMut.mutate()} className="nexus-btn-primary">Save Changes</button>
        </div>
      )}

      {tab === 'org' && org && (
        <div className="glass-card p-6 max-w-xl space-y-3 text-sm">
          <h3 className="font-semibold text-base">Organization Details</h3>
          <div className="flex justify-between"><span className="text-slate-400">Name</span><span>{org.name}</span></div>
          <div className="flex justify-between"><span className="text-slate-400">Slug</span><span className="font-mono text-xs">{org.slug}</span></div>
          <div className="flex justify-between"><span className="text-slate-400">Timezone</span><span>{org.timezone}</span></div>
          <div className="flex justify-between"><span className="text-slate-400">Currency</span><span>{org.currency}</span></div>
        </div>
      )}

      {tab === 'team' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 glass-card p-5">
            <h3 className="font-semibold mb-3">Team Members</h3>
            <div className="divide-y divide-slate-800 text-sm">
              {team.map((m) => (
                <div key={m.id} className="py-3 flex items-center justify-between">
                  <div>
                    <p className="font-medium">{m.full_name}</p>
                    <p className="text-xs text-slate-400">{m.email}</p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-xs bg-blue-500/15 text-blue-300 border border-blue-500/30">
                    {m.role_name}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {hasPermission('users:manage') && (
            <div className="glass-card p-5 space-y-3">
              <h3 className="font-semibold">Invite Team Member</h3>
              <input placeholder="First Name" value={newMember.first_name} onChange={(e) => setNewMember({ ...newMember, first_name: e.target.value })} className="nexus-input" />
              <input placeholder="Last Name" value={newMember.last_name} onChange={(e) => setNewMember({ ...newMember, last_name: e.target.value })} className="nexus-input" />
              <input type="email" placeholder="Email" value={newMember.email} onChange={(e) => setNewMember({ ...newMember, email: e.target.value })} className="nexus-input" />
              <input type="password" placeholder="Temp Password (8+ chars)" value={newMember.password} onChange={(e) => setNewMember({ ...newMember, password: e.target.value })} className="nexus-input" />
              <select value={newMember.role_name} onChange={(e) => setNewMember({ ...newMember, role_name: e.target.value })} className="nexus-input">
                {['Sales Representative', 'Sales Manager', 'Admin', 'Super Admin'].map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
              <button onClick={() => addMemberMut.mutate()} className="nexus-btn-primary w-full">Add Member</button>
            </div>
          )}
        </div>
      )}

      {tab === 'integrations' && integrations && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="glass-card p-5 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold">SMTP Email Delivery</h3>
              <span className={`px-2.5 py-0.5 rounded-full text-xs ${integrations.smtp_configured ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}`}>
                {integrations.smtp_configured ? 'Configured' : 'Not Configured'}
              </span>
            </div>
            <p className="text-xs text-slate-400">
              {integrations.smtp_configured
                ? `Connected to ${integrations.smtp_host} (${integrations.smtp_from})`
                : 'Set SMTP_HOST, SMTP_USER, and SMTP_PASSWORD in backend .env to enable outbound email.'}
            </p>
          </div>
          <div className="glass-card p-5 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold">AI / LLM Integration</h3>
              <span className={`px-2.5 py-0.5 rounded-full text-xs ${integrations.ai_configured ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}`}>
                {integrations.ai_configured ? 'Configured' : 'Not Configured'}
              </span>
            </div>
            <p className="text-xs text-slate-400">
              {integrations.ai_configured
                ? `Using model ${integrations.ai_model}`
                : 'Set LLM_API_KEY in backend .env to enable generative AI email drafting and narrative insights.'}
            </p>
          </div>
        </div>
      )}

      {tab === 'audit' && (
        <div className="glass-card p-5 overflow-x-auto">
          <h3 className="font-semibold mb-3">Security & Audit Logs</h3>
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-slate-400 border-b border-slate-800">
                <th className="pb-2">Action</th>
                <th className="pb-2">Resource</th>
                <th className="pb-2">Details</th>
                <th className="pb-2">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {auditLogs.map((log: any) => (
                <tr key={log.id}>
                  <td className="py-2 font-mono text-cyan-400">{log.action}</td>
                  <td className="py-2">{log.resource_type} #{log.resource_id || '—'}</td>
                  <td className="py-2 text-slate-400">{log.details || '—'}</td>
                  <td className="py-2 text-slate-500">{new Date(log.created_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
