import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ThemeProvider } from '../context/ThemeContext'
import { ToastProvider } from '../context/ToastContext'
import { AuthProvider } from '../context/AuthContext'
import { LoginPage } from '../pages/LoginPage'
import { EmptyState } from '../components/ui/EmptyState'
import { Users } from 'lucide-react'

describe('Nexus CRM Frontend', () => {
  it('renders LoginPage with email and password inputs', () => {
    const qc = new QueryClient()
    render(
      <QueryClientProvider client={qc}>
        <ThemeProvider>
          <ToastProvider>
            <AuthProvider>
              <MemoryRouter>
                <LoginPage />
              </MemoryRouter>
            </AuthProvider>
          </ToastProvider>
        </ThemeProvider>
      </QueryClientProvider>
    )
    expect(screen.getByText(/Sign in to your workspace/i)).toBeInTheDocument()
    expect(screen.getByPlaceholderText(/you@company.com/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Sign In/i })).toBeInTheDocument()
  })

  it('renders EmptyState component cleanly', () => {
    render(<EmptyState icon={Users} title="No records" description="Add your first item." />)
    expect(screen.getByText('No records')).toBeInTheDocument()
    expect(screen.getByText('Add your first item.')).toBeInTheDocument()
  })
})
