import React, { createContext, useContext, useEffect, useState } from 'react'
import { api } from '../services/api'
import { User } from '../types'

interface AuthContextType {
  user: User | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  register: (payload: {
    email: string
    password: string
    first_name: string
    last_name: string
    organization_name: string
    job_title?: string
  }) => Promise<void>
  logout: () => Promise<void>
  refreshUser: () => Promise<void>
  hasPermission: (perm: string) => boolean
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  const refreshUser = async () => {
    const token = localStorage.getItem('nexus_access_token')
    if (!token) {
      setUser(null)
      setLoading(false)
      return
    }
    try {
      const res = await api.get<User>('/auth/me')
      setUser(res.data)
    } catch {
      localStorage.removeItem('nexus_access_token')
      localStorage.removeItem('nexus_refresh_token')
      setUser(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    refreshUser()
  }, [])

  const login = async (email: string, password: string) => {
    const res = await api.post('/auth/login', { email, password })
    localStorage.setItem('nexus_access_token', res.data.access_token)
    localStorage.setItem('nexus_refresh_token', res.data.refresh_token)
    setUser(res.data.user)
  }

  const register = async (payload: {
    email: string
    password: string
    first_name: string
    last_name: string
    organization_name: string
    job_title?: string
  }) => {
    const res = await api.post('/auth/register', payload)
    localStorage.setItem('nexus_access_token', res.data.access_token)
    localStorage.setItem('nexus_refresh_token', res.data.refresh_token)
    setUser(res.data.user)
  }

  const logout = async () => {
    try {
      await api.post('/auth/logout')
    } catch {
      // ignore network error on logout
    }
    localStorage.removeItem('nexus_access_token')
    localStorage.removeItem('nexus_refresh_token')
    setUser(null)
  }

  const hasPermission = (perm: string) => {
    return user?.permissions?.includes(perm) ?? false
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshUser, hasPermission }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
