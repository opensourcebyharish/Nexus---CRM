export interface User {
  id: number
  email: string
  first_name: string
  last_name: string
  full_name: string
  job_title?: string
  phone?: string
  role_name: string
  organization_id: number
  organization_name?: string
  permissions: string[]
  theme_preference: string
  email_notifications: boolean
  is_active?: boolean
  created_at?: string
}

export interface Lead {
  id: number
  organization_id: number
  owner_id?: number
  owner_name?: string
  first_name: string
  last_name: string
  email: string
  phone?: string
  company?: string
  job_title?: string
  source: string
  industry?: string
  status: 'New' | 'Contacted' | 'Qualified' | 'Unqualified' | 'Converted'
  priority: 'Low' | 'Medium' | 'High' | 'Urgent'
  estimated_value: number
  notes?: string
  last_contacted_at?: string
  converted_customer_id?: number
  created_at: string
  updated_at: string
}

export interface Customer {
  id: number
  organization_id: number
  owner_id?: number
  owner_name?: string
  name: string
  company: string
  email: string
  phone?: string
  website?: string
  industry?: string
  address?: string
  customer_type: string
  segment: string
  lifetime_value: number
  notes?: string
  deals_count: number
  created_at: string
  updated_at: string
}

export type DealStage = 'Prospecting' | 'Qualification' | 'Proposal' | 'Negotiation' | 'Won' | 'Lost'

export interface Deal {
  id: number
  organization_id: number
  pipeline_id?: number
  customer_id?: number
  lead_id?: number
  owner_id?: number
  customer_name?: string
  owner_name?: string
  name: string
  value: number
  expected_close_date?: string
  stage: DealStage
  probability: number
  weighted_value: number
  description?: string
  lost_reason?: string
  closed_at?: string
  created_at: string
  updated_at: string
}

export interface TaskItem {
  id: number
  organization_id: number
  assigned_to_id?: number
  assigned_to_name?: string
  lead_id?: number
  customer_id?: number
  deal_id?: number
  title: string
  description?: string
  task_type: string
  priority: string
  due_date?: string
  is_completed: boolean
  completed_at?: string
  is_overdue: boolean
  created_at: string
  updated_at: string
}

export interface ActivityItem {
  id: number
  user_id?: number
  user_name?: string
  entity_type: string
  entity_id: number
  activity_type: string
  subject: string
  description?: string
  created_at: string
}

export interface NotificationItem {
  id: number
  title: string
  message: string
  category: string
  link?: string
  is_read: boolean
  created_at: string
}

export interface DashboardAnalytics {
  kpis: {
    total_customers: number
    total_leads: number
    new_leads_this_month: number
    active_deals: number
    total_revenue: number
    weighted_pipeline_value: number
    conversion_rate: number
    pending_follow_ups: number
    tasks_due_today: number
    overdue_tasks: number
  }
  monthly_revenue: { label: string; value: number }[]
  lead_funnel: { label: string; value: number; count?: number }[]
  deals_by_stage: { label: string; value: number; count?: number }[]
  customer_growth: { label: string; value: number; count?: number }[]
  rep_performance: {
    user_id: number
    name: string
    deals_won: number
    revenue: number
    active_deals: number
    leads_count: number
  }[]
  recent_activities: ActivityItem[]
  lead_sources: { label: string; value: number; count?: number }[]
  win_loss: { label: string; value: number; count?: number }[]
}

export interface PaginatedResponse<T> {
  items: T[]
  total: number
  page: number
  page_size: number
  total_pages: number
}
