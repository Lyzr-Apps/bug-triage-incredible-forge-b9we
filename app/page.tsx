'use client'

import React, { useState, useCallback, useMemo } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { VscBug, VscDashboard, VscListOrdered, VscGraph, VscSearch, VscChevronDown, VscChevronRight, VscCheck, VscWarning, VscError, VscInfo, VscFilter, VscRefresh, VscArrowUp, VscArrowDown, VscClock, VscTarget, VscShield, VscTools, VscCircleFilled } from 'react-icons/vsc'

// ============================================================
// TYPES
// ============================================================

interface BugReport {
  title: string
  description: string
  reproductionSteps: string
  environment: string
  affectedModule: string
  errorLogs: string
}

interface TriageResult {
  executive_summary: string
  bug_type: string
  severity: string
  affected_components: string[]
  root_cause: string
  pattern_match: string
  recommended_fixes: string[]
  prevention_measures: string[]
  urgency_score: number
  impact_score: number
  overall_priority_score: number
  queue_position: string
  resolution_timeline: string
  resource_recommendation: string
  confidence_score: number
}

interface StatusUpdate {
  previous_status: string
  new_status: string
  transition_valid: boolean
  status_summary: string
  next_steps: string[]
  estimated_time_to_next: string
  concerns: string
  timestamp: Date
}

interface TriagedBug {
  id: string
  report: BugReport
  triage: TriageResult
  status: string
  createdAt: Date
  updatedAt: Date
  statusHistory: StatusUpdate[]
}

// ============================================================
// CONSTANTS
// ============================================================

const TRIAGE_AGENT_ID = '699bfd15ba31c66d41d75196'
const STATUS_AGENT_ID = '699bfd16ba31c66d41d75198'

const INITIAL_FORM: BugReport = {
  title: '',
  description: '',
  reproductionSteps: '',
  environment: 'Production',
  affectedModule: '',
  errorLogs: '',
}

const STATUS_OPTIONS = ['Open', 'In Progress', 'Under Review', 'Resolved', 'Closed']

// ============================================================
// SAMPLE DATA
// ============================================================

const SAMPLE_BUGS: TriagedBug[] = [
  {
    id: 'samp1a',
    report: { title: 'Login page crashes on Safari 17', description: 'Users on Safari 17 experience a white screen when submitting the login form. The error appears related to a WebKit rendering bug with CSS grid.', reproductionSteps: '1. Open Safari 17\n2. Navigate to /login\n3. Enter credentials\n4. Click Submit', environment: 'Production', affectedModule: 'Authentication', errorLogs: 'TypeError: Cannot read properties of undefined (reading "animate")' },
    triage: { executive_summary: 'Critical UI rendering failure affecting Safari 17 users on the login page due to CSS grid incompatibility with WebKit engine.', bug_type: 'UI Rendering', severity: 'Critical', affected_components: ['Login Page', 'CSS Grid Layout', 'WebKit Renderer'], root_cause: 'Safari 17 introduced a breaking change in CSS Grid subgrid support that conflicts with the current layout implementation.', pattern_match: 'Browser-specific rendering regression - matches pattern of WebKit CSS Grid issues reported in Q3 2024.', recommended_fixes: ['Add Safari-specific CSS fallback using @supports', 'Replace CSS Grid with Flexbox for login form', 'Add browser detection and polyfill'], prevention_measures: ['Add Safari to CI cross-browser test matrix', 'Implement CSS feature detection', 'Subscribe to WebKit changelog'], urgency_score: 9, impact_score: 8, overall_priority_score: 88, queue_position: 'P0-Immediate', resolution_timeline: '4-8 hours', resource_recommendation: 'Senior frontend engineer with Safari/WebKit expertise', confidence_score: 92 },
    status: 'In Progress',
    createdAt: new Date(Date.now() - 3600000 * 2),
    updatedAt: new Date(Date.now() - 3600000),
    statusHistory: [{ previous_status: 'Open', new_status: 'In Progress', transition_valid: true, status_summary: 'Assigned to frontend team for immediate investigation.', next_steps: ['Reproduce in Safari 17 dev tools', 'Test CSS grid fallback'], estimated_time_to_next: '2-4 hours', concerns: 'May require regression testing across all browsers after fix.', timestamp: new Date(Date.now() - 3600000) }],
  },
  {
    id: 'samp2b',
    report: { title: 'API rate limiter not respecting per-user quotas', description: 'The rate limiter is applying global limits instead of per-user quotas, causing legitimate users to be throttled.', reproductionSteps: '1. Send 50 requests from User A\n2. Send 1 request from User B\n3. User B gets 429 Too Many Requests', environment: 'Staging', affectedModule: 'API Gateway', errorLogs: 'RateLimitError: Global quota exceeded (expected per-user check)' },
    triage: { executive_summary: 'Rate limiter misconfiguration applying global quotas instead of per-user limits, causing false positives for legitimate API consumers.', bug_type: 'Logic Error', severity: 'High', affected_components: ['API Gateway', 'Rate Limiter', 'Redis Cache'], root_cause: 'Redis key prefix missing user ID scope, causing all requests to increment a shared counter instead of per-user counters.', pattern_match: 'Cache key collision pattern - similar to incident #2847 where session keys lacked tenant prefix.', recommended_fixes: ['Fix Redis key to include user ID: rate:{userId}:{endpoint}', 'Add unit test for per-user quota isolation', 'Deploy canary to staging first'], prevention_measures: ['Code review checklist for cache key scoping', 'Integration tests for multi-tenant isolation', 'Redis key naming convention documentation'], urgency_score: 7, impact_score: 7, overall_priority_score: 72, queue_position: 'P1-High', resolution_timeline: '1-2 days', resource_recommendation: 'Backend engineer familiar with Redis and API gateway', confidence_score: 87 },
    status: 'Open',
    createdAt: new Date(Date.now() - 3600000 * 5),
    updatedAt: new Date(Date.now() - 3600000 * 5),
    statusHistory: [],
  },
  {
    id: 'samp3c',
    report: { title: 'Dashboard charts load slowly with 10k+ data points', description: 'Chart rendering takes 8+ seconds when dataset exceeds 10,000 points. Users report the page becomes unresponsive.', reproductionSteps: '1. Navigate to Analytics dashboard\n2. Select date range > 30 days\n3. Observe chart loading time', environment: 'Production', affectedModule: 'Analytics Dashboard', errorLogs: '' },
    triage: { executive_summary: 'Performance degradation in chart rendering component when handling large datasets (10k+ points) causing UI thread blocking.', bug_type: 'Performance', severity: 'Medium', affected_components: ['Chart Component', 'Data Aggregation Service', 'Canvas Renderer'], root_cause: 'Chart library renders all data points without downsampling, causing O(n) DOM operations that block the main thread.', pattern_match: 'Large dataset rendering bottleneck - common pattern with client-side visualization libraries.', recommended_fixes: ['Implement data downsampling/aggregation for large datasets', 'Use Web Worker for data processing', 'Switch to canvas-based rendering instead of SVG'], prevention_measures: ['Performance budget for chart components', 'Load testing with realistic data volumes', 'Lazy loading for heavy visualizations'], urgency_score: 5, impact_score: 6, overall_priority_score: 48, queue_position: 'P2-Medium', resolution_timeline: '3-5 days', resource_recommendation: 'Frontend engineer with data visualization experience', confidence_score: 78 },
    status: 'Under Review',
    createdAt: new Date(Date.now() - 3600000 * 24),
    updatedAt: new Date(Date.now() - 3600000 * 12),
    statusHistory: [],
  },
  {
    id: 'samp4d',
    report: { title: 'Tooltip text not localized in German locale', description: 'Several tooltips in the settings page display English text when German locale is selected.', reproductionSteps: '1. Set language to German\n2. Go to Settings\n3. Hover over info icons', environment: 'Development', affectedModule: 'Localization', errorLogs: '' },
    triage: { executive_summary: 'Missing German translations for tooltip strings in the settings module. Non-critical UI issue affecting localization completeness.', bug_type: 'Localization', severity: 'Low', affected_components: ['Settings Page', 'i18n Module'], root_cause: 'Tooltip strings were added after the last translation batch and not included in the German locale file.', pattern_match: 'Missing translation strings - recurring pattern when new UI strings bypass the localization pipeline.', recommended_fixes: ['Add missing keys to de.json locale file', 'Request translations from localization team'], prevention_measures: ['CI check for untranslated strings', 'Integrate translation pipeline into PR workflow'], urgency_score: 2, impact_score: 3, overall_priority_score: 18, queue_position: 'P3-Low', resolution_timeline: '1-2 weeks', resource_recommendation: 'Any developer + localization team', confidence_score: 95 },
    status: 'Open',
    createdAt: new Date(Date.now() - 3600000 * 48),
    updatedAt: new Date(Date.now() - 3600000 * 48),
    statusHistory: [],
  },
]

// ============================================================
// HELPERS
// ============================================================

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substr(2)
}

function parseAgentResponse(result: any): any {
  if (!result) return {}
  let data = result?.response?.result
  if (typeof data === 'string') {
    try { data = JSON.parse(data) } catch { /* keep as-is */ }
  }
  if (typeof result?.response === 'string') {
    try { data = JSON.parse(result.response) } catch { /* keep as-is */ }
  }
  if (data?.result && typeof data.result === 'object') {
    data = data.result
  }
  if (typeof data === 'string') {
    try { data = JSON.parse(data) } catch { return { text: data } }
  }
  return data || {}
}

function buildTriageResult(parsed: any): TriageResult {
  return {
    executive_summary: parsed?.executive_summary ?? '',
    bug_type: parsed?.bug_type ?? 'Unknown',
    severity: parsed?.severity ?? 'Medium',
    affected_components: Array.isArray(parsed?.affected_components) ? parsed.affected_components : [],
    root_cause: parsed?.root_cause ?? '',
    pattern_match: parsed?.pattern_match ?? '',
    recommended_fixes: Array.isArray(parsed?.recommended_fixes) ? parsed.recommended_fixes : [],
    prevention_measures: Array.isArray(parsed?.prevention_measures) ? parsed.prevention_measures : [],
    urgency_score: typeof parsed?.urgency_score === 'number' ? parsed.urgency_score : 0,
    impact_score: typeof parsed?.impact_score === 'number' ? parsed.impact_score : 0,
    overall_priority_score: typeof parsed?.overall_priority_score === 'number' ? parsed.overall_priority_score : 0,
    queue_position: parsed?.queue_position ?? 'P3-Low',
    resolution_timeline: parsed?.resolution_timeline ?? '',
    resource_recommendation: parsed?.resource_recommendation ?? '',
    confidence_score: typeof parsed?.confidence_score === 'number' ? parsed.confidence_score : 0,
  }
}

function buildStatusUpdate(parsed: any): StatusUpdate {
  return {
    previous_status: parsed?.previous_status ?? '',
    new_status: parsed?.new_status ?? '',
    transition_valid: typeof parsed?.transition_valid === 'boolean' ? parsed.transition_valid : true,
    status_summary: parsed?.status_summary ?? '',
    next_steps: Array.isArray(parsed?.next_steps) ? parsed.next_steps : [],
    estimated_time_to_next: parsed?.estimated_time_to_next ?? '',
    concerns: parsed?.concerns ?? '',
    timestamp: new Date(),
  }
}

function getSeverityClasses(severity: string): string {
  const s = (severity ?? '').toLowerCase()
  if (s === 'critical') return 'bg-red-600 text-white'
  if (s === 'high') return 'bg-orange-500 text-white'
  if (s === 'medium') return 'bg-yellow-500 text-gray-900'
  return 'bg-green-500 text-gray-900'
}

function getQueueClasses(queue: string): string {
  const q = (queue ?? '').toLowerCase()
  if (q.includes('p0') || q.includes('immediate')) return 'text-red-400 border-red-400'
  if (q.includes('p1') || q.includes('high')) return 'text-orange-400 border-orange-400'
  if (q.includes('p2') || q.includes('medium')) return 'text-yellow-400 border-yellow-400'
  return 'text-green-400 border-green-400'
}

function getStatusClasses(status: string): string {
  const s = (status ?? '').toLowerCase()
  if (s === 'open') return 'bg-blue-500/20 text-blue-300 border-blue-500/40'
  if (s === 'in progress') return 'bg-purple-500/20 text-purple-300 border-purple-500/40'
  if (s === 'under review') return 'bg-yellow-500/20 text-yellow-300 border-yellow-500/40'
  if (s === 'resolved') return 'bg-green-500/20 text-green-300 border-green-500/40'
  if (s === 'closed') return 'bg-gray-500/20 text-gray-400 border-gray-500/40'
  return 'bg-gray-500/20 text-gray-400 border-gray-500/40'
}

function formatTime(date: Date | undefined | null): string {
  if (!date) return ''
  try {
    const d = new Date(date)
    const now = new Date()
    const diffMs = now.getTime() - d.getTime()
    const diffMin = Math.floor(diffMs / 60000)
    if (diffMin < 1) return 'Just now'
    if (diffMin < 60) return `${diffMin}m ago`
    const diffHrs = Math.floor(diffMin / 60)
    if (diffHrs < 24) return `${diffHrs}h ago`
    const diffDays = Math.floor(diffHrs / 24)
    return `${diffDays}d ago`
  } catch {
    return ''
  }
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-1.5">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) => i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part)
}

// ============================================================
// SCORE GAUGE COMPONENT
// ============================================================

function ScoreGauge({ value, max, label, color }: { value: number; max: number; label: string; color: string }) {
  const pct = max > 0 ? Math.min((value / max) * 100, 100) : 0
  return (
    <div className="flex flex-col items-center gap-1">
      <div className="relative w-16 h-16">
        <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
          <circle cx="18" cy="18" r="15.5" fill="none" stroke="hsl(232 16% 28%)" strokeWidth="3" />
          <circle cx="18" cy="18" r="15.5" fill="none" stroke={color} strokeWidth="3" strokeDasharray={`${pct} ${100 - pct}`} strokeLinecap="round" />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-sm font-bold text-foreground">{value}</span>
      </div>
      <span className="text-xs text-muted-foreground">{label}</span>
    </div>
  )
}

// ============================================================
// SKELETON LOADER
// ============================================================

function TriageSkeleton() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-5 h-5 rounded-full bg-muted" />
        <span className="text-sm text-muted-foreground">Analyzing bug report...</span>
      </div>
      <div className="h-24 bg-muted rounded-[0.875rem]" />
      <div className="grid grid-cols-2 gap-4">
        <div className="h-32 bg-muted rounded-[0.875rem]" />
        <div className="h-32 bg-muted rounded-[0.875rem]" />
      </div>
      <div className="h-20 bg-muted rounded-[0.875rem]" />
    </div>
  )
}

// ============================================================
// TRIAGE RESULT DISPLAY
// ============================================================

function TriageResultDisplay({ triage }: { triage: TriageResult }) {
  return (
    <div className="space-y-4">
      {/* Executive Summary */}
      <div className="bg-card border border-border rounded-[0.875rem] p-4 shadow-lg shadow-black/20">
        <div className="flex items-center gap-2 mb-2">
          <VscInfo className="w-4 h-4 text-primary" />
          <h3 className="text-sm font-semibold text-foreground">Executive Summary</h3>
        </div>
        <div className="text-sm text-muted-foreground">{renderMarkdown(triage.executive_summary)}</div>
      </div>

      {/* Classification */}
      <div className="bg-card border border-border rounded-[0.875rem] p-4 shadow-lg shadow-black/20">
        <div className="flex items-center gap-2 mb-3">
          <VscFilter className="w-4 h-4 text-primary" />
          <h3 className="text-sm font-semibold text-foreground">Classification</h3>
        </div>
        <div className="flex flex-wrap gap-2 mb-3">
          <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-primary/20 text-primary border border-primary/30">{triage.bug_type}</span>
          <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${getSeverityClasses(triage.severity)}`}>{triage.severity}</span>
        </div>
        <div className="mt-2">
          <span className="text-xs text-muted-foreground">Affected Components</span>
          <div className="flex flex-wrap gap-1.5 mt-1">
            {Array.isArray(triage.affected_components) && triage.affected_components.map((c, i) => (
              <span key={i} className="px-2 py-0.5 rounded text-xs bg-secondary text-secondary-foreground">{c}</span>
            ))}
            {(!Array.isArray(triage.affected_components) || triage.affected_components.length === 0) && (
              <span className="text-xs text-muted-foreground">None identified</span>
            )}
          </div>
        </div>
      </div>

      {/* Root Cause & Pattern */}
      <div className="bg-card border border-border rounded-[0.875rem] p-4 shadow-lg shadow-black/20">
        <div className="flex items-center gap-2 mb-3">
          <VscTarget className="w-4 h-4 text-primary" />
          <h3 className="text-sm font-semibold text-foreground">Root Cause Analysis</h3>
        </div>
        <div className="space-y-3">
          <div>
            <span className="text-xs text-muted-foreground uppercase tracking-wider">Root Cause</span>
            <div className="text-sm text-foreground mt-0.5">{renderMarkdown(triage.root_cause)}</div>
          </div>
          {triage.pattern_match && (
            <div>
              <span className="text-xs text-muted-foreground uppercase tracking-wider">Pattern Match</span>
              <div className="text-sm text-foreground mt-0.5">{renderMarkdown(triage.pattern_match)}</div>
            </div>
          )}
        </div>
      </div>

      {/* Recommended Fixes */}
      <div className="bg-card border border-border rounded-[0.875rem] p-4 shadow-lg shadow-black/20">
        <div className="flex items-center gap-2 mb-3">
          <VscTools className="w-4 h-4 text-accent" />
          <h3 className="text-sm font-semibold text-foreground">Recommended Fixes</h3>
        </div>
        <ul className="space-y-1.5">
          {Array.isArray(triage.recommended_fixes) && triage.recommended_fixes.map((fix, i) => (
            <li key={i} className="flex items-start gap-2 text-sm text-foreground">
              <VscChevronRight className="w-3.5 h-3.5 mt-0.5 text-accent flex-shrink-0" />
              <span>{fix}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Prevention Measures */}
      {Array.isArray(triage.prevention_measures) && triage.prevention_measures.length > 0 && (
        <div className="bg-card border border-border rounded-[0.875rem] p-4 shadow-lg shadow-black/20">
          <div className="flex items-center gap-2 mb-3">
            <VscShield className="w-4 h-4 text-blue-400" />
            <h3 className="text-sm font-semibold text-foreground">Prevention Measures</h3>
          </div>
          <ul className="space-y-1.5">
            {triage.prevention_measures.map((m, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                <VscCheck className="w-3.5 h-3.5 mt-0.5 text-blue-400 flex-shrink-0" />
                <span>{m}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Priority & Scores */}
      <div className="bg-card border border-border rounded-[0.875rem] p-4 shadow-lg shadow-black/20">
        <div className="flex items-center gap-2 mb-4">
          <VscArrowUp className="w-4 h-4 text-primary" />
          <h3 className="text-sm font-semibold text-foreground">Priority Assessment</h3>
        </div>
        <div className="flex items-center justify-between mb-4">
          <div className={`px-3 py-1.5 rounded-[0.875rem] border text-sm font-bold ${getQueueClasses(triage.queue_position)}`}>
            {triage.queue_position}
          </div>
          <div className="text-right">
            <div className="text-xs text-muted-foreground">Confidence</div>
            <div className="text-sm font-semibold text-foreground">{triage.confidence_score}%</div>
          </div>
        </div>
        <div className="flex justify-around">
          <ScoreGauge value={triage.urgency_score} max={10} label="Urgency" color="hsl(0 100% 62%)" />
          <ScoreGauge value={triage.impact_score} max={10} label="Impact" color="hsl(31 100% 65%)" />
          <ScoreGauge value={triage.overall_priority_score} max={100} label="Priority" color="hsl(265 89% 72%)" />
        </div>
        <div className="flex items-center gap-4 mt-4 pt-3 border-t border-border">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <VscClock className="w-3.5 h-3.5" />
            <span>Timeline: {triage.resolution_timeline || 'N/A'}</span>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <VscTools className="w-3.5 h-3.5" />
            <span>{triage.resource_recommendation || 'N/A'}</span>
          </div>
        </div>
      </div>
    </div>
  )
}

// ============================================================
// DASHBOARD SCREEN
// ============================================================

function DashboardScreen({
  bugs,
  onAddBug,
  isTriaging,
  triageResult,
  activeAgentId,
}: {
  bugs: TriagedBug[]
  onAddBug: (report: BugReport) => Promise<void>
  isTriaging: boolean
  triageResult: TriageResult | null
  activeAgentId: string | null
}) {
  const [form, setForm] = useState<BugReport>({ ...INITIAL_FORM })

  const handleSubmit = useCallback(async () => {
    if (!form.title.trim() || !form.description.trim()) return
    await onAddBug(form)
    setForm({ ...INITIAL_FORM })
  }, [form, onAddBug])

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
      {/* Bug Report Form - 60% */}
      <div className="lg:col-span-3">
        <div className="bg-card border border-border rounded-[0.875rem] shadow-lg shadow-black/20 overflow-hidden">
          <div className="px-5 py-4 border-b border-border flex items-center gap-2">
            <VscBug className="w-5 h-5 text-primary" />
            <h2 className="text-base font-semibold text-foreground">Submit Bug Report</h2>
          </div>
          <div className="p-5 space-y-4">
            {/* Title */}
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1.5">Title *</label>
              <input type="text" value={form.title} onChange={(e) => setForm(prev => ({ ...prev, title: e.target.value }))} placeholder="Brief description of the bug" className="w-full px-3 py-2 rounded-[0.875rem] bg-secondary border border-border text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary/50 transition-all" />
            </div>
            {/* Description */}
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1.5">Description *</label>
              <textarea value={form.description} onChange={(e) => setForm(prev => ({ ...prev, description: e.target.value }))} placeholder="Detailed description of the bug behavior" rows={3} className="w-full px-3 py-2 rounded-[0.875rem] bg-secondary border border-border text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary/50 transition-all resize-none" />
            </div>
            {/* Reproduction Steps */}
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1.5">Reproduction Steps</label>
              <textarea value={form.reproductionSteps} onChange={(e) => setForm(prev => ({ ...prev, reproductionSteps: e.target.value }))} placeholder="Step-by-step instructions to reproduce" rows={3} className="w-full px-3 py-2 rounded-[0.875rem] bg-secondary border border-border text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary/50 transition-all resize-none" />
            </div>
            {/* Environment + Module Row */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1.5">Environment</label>
                <div className="relative">
                  <select value={form.environment} onChange={(e) => setForm(prev => ({ ...prev, environment: e.target.value }))} className="w-full px-3 py-2 rounded-[0.875rem] bg-secondary border border-border text-foreground text-sm appearance-none focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary/50 transition-all cursor-pointer">
                    <option value="Production">Production</option>
                    <option value="Staging">Staging</option>
                    <option value="Development">Development</option>
                  </select>
                  <VscChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1.5">Affected Module</label>
                <input type="text" value={form.affectedModule} onChange={(e) => setForm(prev => ({ ...prev, affectedModule: e.target.value }))} placeholder="e.g. Authentication" className="w-full px-3 py-2 rounded-[0.875rem] bg-secondary border border-border text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary/50 transition-all" />
              </div>
            </div>
            {/* Error Logs */}
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1.5">Error Logs (optional)</label>
              <textarea value={form.errorLogs} onChange={(e) => setForm(prev => ({ ...prev, errorLogs: e.target.value }))} placeholder="Paste relevant error logs or stack traces" rows={2} className="w-full px-3 py-2 rounded-[0.875rem] bg-secondary border border-border text-foreground text-sm font-mono placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary/50 transition-all resize-none" />
            </div>
            {/* Submit Button */}
            <button onClick={handleSubmit} disabled={isTriaging || !form.title.trim() || !form.description.trim()} className="w-full py-2.5 rounded-[0.875rem] bg-primary text-primary-foreground font-medium text-sm hover:opacity-90 transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-lg shadow-primary/20">
              {isTriaging ? (
                <>
                  <svg className="w-4 h-4 animate-spin" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" className="opacity-25" /><path d="M4 12a8 8 0 018-8" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg>
                  <span>Triaging...</span>
                </>
              ) : (
                <>
                  <VscBug className="w-4 h-4" />
                  <span>Triage Bug</span>
                </>
              )}
            </button>
          </div>

          {/* Triage Result Area */}
          {(isTriaging || triageResult) && (
            <div className="px-5 pb-5">
              <div className="border-t border-border pt-5">
                <h3 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
                  <VscTarget className="w-4 h-4 text-accent" />
                  Triage Result
                </h3>
                {isTriaging ? <TriageSkeleton /> : triageResult ? <TriageResultDisplay triage={triageResult} /> : null}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Recent Triage Feed - 40% */}
      <div className="lg:col-span-2">
        <div className="bg-card border border-border rounded-[0.875rem] shadow-lg shadow-black/20 overflow-hidden">
          <div className="px-5 py-4 border-b border-border flex items-center justify-between">
            <div className="flex items-center gap-2">
              <VscClock className="w-4 h-4 text-muted-foreground" />
              <h2 className="text-base font-semibold text-foreground">Recent Triage</h2>
            </div>
            <span className="text-xs text-muted-foreground">{bugs.length} bugs</span>
          </div>
          <div className="overflow-y-auto max-h-[calc(100vh-220px)]">
            {bugs.length === 0 && (
              <div className="p-8 text-center">
                <VscBug className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">No bugs triaged yet</p>
                <p className="text-xs text-muted-foreground mt-1">Submit a bug report to get started</p>
              </div>
            )}
            {bugs.map((bug) => (
              <div key={bug.id} className="px-5 py-3.5 border-b border-border last:border-b-0 hover:bg-secondary/50 transition-colors">
                <div className="flex items-start justify-between gap-2 mb-1.5">
                  <h4 className="text-sm font-medium text-foreground truncate flex-1">{bug.report.title}</h4>
                  <span className="text-xs text-muted-foreground flex-shrink-0">{formatTime(bug.createdAt)}</span>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${getSeverityClasses(bug.triage.severity)}`}>{bug.triage.severity}</span>
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-primary/20 text-primary">{bug.triage.bug_type}</span>
                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium border ${getQueueClasses(bug.triage.queue_position)}`}>{bug.triage.queue_position}</span>
                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium border ${getStatusClasses(bug.status)}`}>{bug.status}</span>
                </div>
                <div className="flex items-center gap-3 mt-1.5">
                  <span className="text-[10px] text-muted-foreground">Score: {bug.triage.overall_priority_score}</span>
                  <span className="text-[10px] text-muted-foreground">Confidence: {bug.triage.confidence_score}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

// ============================================================
// ISSUE QUEUE SCREEN
// ============================================================

function IssueQueueScreen({
  bugs,
  onUpdateStatus,
}: {
  bugs: TriagedBug[]
  onUpdateStatus: (bugId: string, newStatus: string) => Promise<void>
}) {
  const [filters, setFilters] = useState({ severity: '', type: '', status: '', search: '' })
  const [expandedBugId, setExpandedBugId] = useState<string | null>(null)
  const [updatingBugId, setUpdatingBugId] = useState<string | null>(null)
  const [newStatusMap, setNewStatusMap] = useState<Record<string, string>>({})
  const [statusResults, setStatusResults] = useState<Record<string, StatusUpdate>>({})

  const filteredBugs = useMemo(() => {
    let result = [...bugs]
    if (filters.severity) result = result.filter(b => (b.triage.severity ?? '').toLowerCase() === filters.severity.toLowerCase())
    if (filters.type) result = result.filter(b => (b.triage.bug_type ?? '').toLowerCase().includes(filters.type.toLowerCase()))
    if (filters.status) result = result.filter(b => (b.status ?? '').toLowerCase() === filters.status.toLowerCase())
    if (filters.search) result = result.filter(b => (b.report.title ?? '').toLowerCase().includes(filters.search.toLowerCase()) || (b.report.description ?? '').toLowerCase().includes(filters.search.toLowerCase()))
    result.sort((a, b) => (b.triage.overall_priority_score ?? 0) - (a.triage.overall_priority_score ?? 0))
    return result
  }, [bugs, filters])

  const handleStatusUpdate = useCallback(async (bug: TriagedBug) => {
    const ns = newStatusMap[bug.id]
    if (!ns || ns === bug.status) return
    setUpdatingBugId(bug.id)
    try {
      const message = `Bug: ${bug.report.title}\nCurrent Status: ${bug.status}\nNew Status: ${ns}\nBug Type: ${bug.triage.bug_type}\nSeverity: ${bug.triage.severity}\nPriority: ${bug.triage.queue_position}`
      const result = await callAIAgent(message, STATUS_AGENT_ID)
      if (result?.success) {
        const parsed = parseAgentResponse(result)
        const statusUpdate = buildStatusUpdate(parsed)
        setStatusResults(prev => ({ ...prev, [bug.id]: statusUpdate }))
      }
      await onUpdateStatus(bug.id, ns)
    } catch {
      // Error handled silently
    } finally {
      setUpdatingBugId(null)
    }
  }, [newStatusMap, onUpdateStatus])

  const uniqueSeverities = useMemo(() => [...new Set(bugs.map(b => b.triage.severity).filter(Boolean))], [bugs])
  const uniqueTypes = useMemo(() => [...new Set(bugs.map(b => b.triage.bug_type).filter(Boolean))], [bugs])

  return (
    <div className="space-y-4">
      {/* Filter Bar */}
      <div className="bg-card border border-border rounded-[0.875rem] shadow-lg shadow-black/20 p-4">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2 text-muted-foreground">
            <VscFilter className="w-4 h-4" />
            <span className="text-xs font-medium">Filters</span>
          </div>
          <div className="relative flex-1 min-w-[200px]">
            <VscSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
            <input type="text" value={filters.search} onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value }))} placeholder="Search bugs..." className="w-full pl-9 pr-3 py-1.5 rounded-[0.875rem] bg-secondary border border-border text-foreground text-xs placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50" />
          </div>
          <div className="relative">
            <select value={filters.severity} onChange={(e) => setFilters(prev => ({ ...prev, severity: e.target.value }))} className="px-3 py-1.5 rounded-[0.875rem] bg-secondary border border-border text-foreground text-xs appearance-none pr-7 focus:outline-none focus:ring-2 focus:ring-primary/50 cursor-pointer">
              <option value="">All Severity</option>
              {uniqueSeverities.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
            <VscChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 text-muted-foreground pointer-events-none" />
          </div>
          <div className="relative">
            <select value={filters.type} onChange={(e) => setFilters(prev => ({ ...prev, type: e.target.value }))} className="px-3 py-1.5 rounded-[0.875rem] bg-secondary border border-border text-foreground text-xs appearance-none pr-7 focus:outline-none focus:ring-2 focus:ring-primary/50 cursor-pointer">
              <option value="">All Types</option>
              {uniqueTypes.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
            <VscChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 text-muted-foreground pointer-events-none" />
          </div>
          <div className="relative">
            <select value={filters.status} onChange={(e) => setFilters(prev => ({ ...prev, status: e.target.value }))} className="px-3 py-1.5 rounded-[0.875rem] bg-secondary border border-border text-foreground text-xs appearance-none pr-7 focus:outline-none focus:ring-2 focus:ring-primary/50 cursor-pointer">
              <option value="">All Status</option>
              {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
            <VscChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 text-muted-foreground pointer-events-none" />
          </div>
          {(filters.severity || filters.type || filters.status || filters.search) && (
            <button onClick={() => setFilters({ severity: '', type: '', status: '', search: '' })} className="px-2 py-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors">
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Issues Table */}
      <div className="bg-card border border-border rounded-[0.875rem] shadow-lg shadow-black/20 overflow-hidden">
        {/* Header */}
        <div className="grid grid-cols-12 gap-2 px-5 py-3 border-b border-border bg-secondary/50 text-xs font-medium text-muted-foreground uppercase tracking-wider">
          <div className="col-span-1 text-center">#</div>
          <div className="col-span-3">Title</div>
          <div className="col-span-1 text-center">Type</div>
          <div className="col-span-1 text-center">Severity</div>
          <div className="col-span-1 text-center">Status</div>
          <div className="col-span-1 text-center">Priority</div>
          <div className="col-span-2">Timeline</div>
          <div className="col-span-2 text-right">Updated</div>
        </div>

        {/* Rows */}
        {filteredBugs.length === 0 && (
          <div className="p-10 text-center">
            <VscListOrdered className="w-10 h-10 text-muted-foreground/30 mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">No bugs match your filters</p>
          </div>
        )}

        {filteredBugs.map((bug, idx) => (
          <div key={bug.id}>
            <div className="grid grid-cols-12 gap-2 px-5 py-3 border-b border-border hover:bg-secondary/30 transition-colors cursor-pointer items-center" onClick={() => setExpandedBugId(expandedBugId === bug.id ? null : bug.id)}>
              <div className="col-span-1 text-center">
                <span className="text-xs font-mono text-muted-foreground">{idx + 1}</span>
              </div>
              <div className="col-span-3 flex items-center gap-2">
                {expandedBugId === bug.id ? <VscChevronDown className="w-3 h-3 text-muted-foreground flex-shrink-0" /> : <VscChevronRight className="w-3 h-3 text-muted-foreground flex-shrink-0" />}
                <span className="text-sm text-foreground truncate">{bug.report.title}</span>
              </div>
              <div className="col-span-1 text-center">
                <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-primary/20 text-primary">{bug.triage.bug_type}</span>
              </div>
              <div className="col-span-1 text-center">
                <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${getSeverityClasses(bug.triage.severity)}`}>{bug.triage.severity}</span>
              </div>
              <div className="col-span-1 text-center">
                <span className={`px-1.5 py-0.5 rounded text-[10px] font-medium border ${getStatusClasses(bug.status)}`}>{bug.status}</span>
              </div>
              <div className="col-span-1 text-center">
                <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${getQueueClasses(bug.triage.queue_position)}`}>{bug.triage.queue_position}</span>
              </div>
              <div className="col-span-2">
                <span className="text-xs text-muted-foreground flex items-center gap-1"><VscClock className="w-3 h-3" />{bug.triage.resolution_timeline || 'N/A'}</span>
              </div>
              <div className="col-span-2 text-right">
                <span className="text-xs text-muted-foreground">{formatTime(bug.updatedAt)}</span>
              </div>
            </div>

            {/* Expanded Detail */}
            {expandedBugId === bug.id && (
              <div className="px-5 py-4 border-b border-border bg-secondary/20">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {/* Left: Full Triage Report */}
                  <div className="space-y-3">
                    <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
                      <VscInfo className="w-4 h-4 text-primary" />
                      Full Triage Report
                    </h4>
                    <TriageResultDisplay triage={bug.triage} />
                  </div>

                  {/* Right: Bug Details & Status Update */}
                  <div className="space-y-4">
                    {/* Bug Info */}
                    <div className="bg-card border border-border rounded-[0.875rem] p-4 shadow-lg shadow-black/20">
                      <h4 className="text-sm font-semibold text-foreground mb-3">Bug Details</h4>
                      <div className="space-y-2 text-sm">
                        <div><span className="text-xs text-muted-foreground">Environment:</span><span className="ml-2 text-foreground">{bug.report.environment}</span></div>
                        <div><span className="text-xs text-muted-foreground">Module:</span><span className="ml-2 text-foreground">{bug.report.affectedModule || 'N/A'}</span></div>
                        <div>
                          <span className="text-xs text-muted-foreground">Description:</span>
                          <p className="text-foreground text-sm mt-1">{bug.report.description}</p>
                        </div>
                        {bug.report.reproductionSteps && (
                          <div>
                            <span className="text-xs text-muted-foreground">Reproduction Steps:</span>
                            <div className="mt-1">{renderMarkdown(bug.report.reproductionSteps)}</div>
                          </div>
                        )}
                        {bug.report.errorLogs && (
                          <div>
                            <span className="text-xs text-muted-foreground">Error Logs:</span>
                            <pre className="mt-1 text-xs font-mono bg-background p-2 rounded-lg overflow-x-auto text-red-400">{bug.report.errorLogs}</pre>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Status Update */}
                    <div className="bg-card border border-border rounded-[0.875rem] p-4 shadow-lg shadow-black/20">
                      <h4 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                        <VscRefresh className="w-4 h-4 text-accent" />
                        Update Status
                      </h4>
                      <div className="flex items-center gap-2">
                        <div className="relative flex-1">
                          <select value={newStatusMap[bug.id] ?? bug.status} onChange={(e) => setNewStatusMap(prev => ({ ...prev, [bug.id]: e.target.value }))} className="w-full px-3 py-2 rounded-[0.875rem] bg-secondary border border-border text-foreground text-sm appearance-none pr-8 focus:outline-none focus:ring-2 focus:ring-primary/50 cursor-pointer">
                            {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
                          </select>
                          <VscChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
                        </div>
                        <button onClick={() => handleStatusUpdate(bug)} disabled={updatingBugId === bug.id || (newStatusMap[bug.id] ?? bug.status) === bug.status} className="px-4 py-2 rounded-[0.875rem] bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5">
                          {updatingBugId === bug.id ? (
                            <svg className="w-3.5 h-3.5 animate-spin" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" className="opacity-25" /><path d="M4 12a8 8 0 018-8" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg>
                          ) : (
                            <VscCheck className="w-3.5 h-3.5" />
                          )}
                          <span>Update</span>
                        </button>
                      </div>

                      {/* Status Update Result */}
                      {statusResults[bug.id] && (
                        <div className="mt-3 p-3 bg-secondary/50 rounded-[0.875rem] border border-border space-y-2">
                          <div className="flex items-center gap-2 text-xs">
                            {statusResults[bug.id].transition_valid ? (
                              <VscCheck className="w-3.5 h-3.5 text-accent" />
                            ) : (
                              <VscWarning className="w-3.5 h-3.5 text-yellow-400" />
                            )}
                            <span className="font-medium text-foreground">
                              {statusResults[bug.id].previous_status} <VscArrowRight className="inline w-3 h-3" /> {statusResults[bug.id].new_status}
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground">{statusResults[bug.id].status_summary}</p>
                          {Array.isArray(statusResults[bug.id]?.next_steps) && statusResults[bug.id].next_steps.length > 0 && (
                            <div>
                              <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Next Steps</span>
                              <ul className="mt-1 space-y-1">
                                {statusResults[bug.id].next_steps.map((step, i) => (
                                  <li key={i} className="text-xs text-muted-foreground flex items-start gap-1.5">
                                    <VscChevronRight className="w-3 h-3 mt-0.5 text-accent flex-shrink-0" />
                                    <span>{step}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                          {statusResults[bug.id]?.estimated_time_to_next && (
                            <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                              <VscClock className="w-3 h-3" />
                              <span>Est. time to next: {statusResults[bug.id].estimated_time_to_next}</span>
                            </div>
                          )}
                          {statusResults[bug.id]?.concerns && (
                            <div className="flex items-start gap-1.5 text-[10px] text-yellow-400">
                              <VscWarning className="w-3 h-3 mt-0.5 flex-shrink-0" />
                              <span>{statusResults[bug.id].concerns}</span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Status History */}
                    {Array.isArray(bug.statusHistory) && bug.statusHistory.length > 0 && (
                      <div className="bg-card border border-border rounded-[0.875rem] p-4 shadow-lg shadow-black/20">
                        <h4 className="text-sm font-semibold text-foreground mb-3">Status History</h4>
                        <div className="space-y-2">
                          {bug.statusHistory.map((h, i) => (
                            <div key={i} className="flex items-center gap-2 text-xs text-muted-foreground">
                              <VscCircleFilled className="w-2 h-2 text-primary flex-shrink-0" />
                              <span>{h.previous_status}</span>
                              <VscArrowRight className="w-3 h-3" />
                              <span>{h.new_status}</span>
                              <span className="ml-auto text-[10px]">{formatTime(h.timestamp)}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

// ============================================================
// ANALYTICS SCREEN
// ============================================================

function AnalyticsScreen({ bugs }: { bugs: TriagedBug[] }) {
  const stats = useMemo(() => {
    const total = bugs.length
    const open = bugs.filter(b => b.status === 'Open').length
    const inProgress = bugs.filter(b => b.status === 'In Progress').length
    const resolved = bugs.filter(b => b.status === 'Resolved' || b.status === 'Closed').length
    const avgPriority = total > 0 ? Math.round(bugs.reduce((sum, b) => sum + (b.triage.overall_priority_score ?? 0), 0) / total) : 0

    // Bug type counts
    const typeCounts: Record<string, number> = {}
    bugs.forEach(b => {
      const t = b.triage.bug_type ?? 'Unknown'
      typeCounts[t] = (typeCounts[t] ?? 0) + 1
    })
    const typeEntries = Object.entries(typeCounts).sort((a, b) => b[1] - a[1])
    const mostCommonType = typeEntries[0]?.[0] ?? 'N/A'

    // Severity counts
    const sevCounts: Record<string, number> = { Critical: 0, High: 0, Medium: 0, Low: 0 }
    bugs.forEach(b => {
      const s = b.triage.severity ?? 'Medium'
      sevCounts[s] = (sevCounts[s] ?? 0) + 1
    })

    // Root causes
    const rootCauses: Record<string, number> = {}
    bugs.forEach(b => {
      const rc = b.triage.root_cause
      if (rc) {
        const key = rc.length > 80 ? rc.substring(0, 80) + '...' : rc
        rootCauses[key] = (rootCauses[key] ?? 0) + 1
      }
    })
    const rootCauseEntries = Object.entries(rootCauses).sort((a, b) => b[1] - a[1])

    // Module summary
    const moduleCounts: Record<string, number> = {}
    bugs.forEach(b => {
      const m = b.report.affectedModule
      if (m) moduleCounts[m] = (moduleCounts[m] ?? 0) + 1
    })
    const moduleEntries = Object.entries(moduleCounts).sort((a, b) => b[1] - a[1])

    // Queue distribution
    const queueCounts: Record<string, number> = { 'P0-Immediate': 0, 'P1-High': 0, 'P2-Medium': 0, 'P3-Low': 0 }
    bugs.forEach(b => {
      const q = b.triage.queue_position ?? 'P3-Low'
      queueCounts[q] = (queueCounts[q] ?? 0) + 1
    })

    return { total, open, inProgress, resolved, avgPriority, typeCounts, typeEntries, mostCommonType, sevCounts, rootCauseEntries, moduleEntries, queueCounts }
  }, [bugs])

  const maxTypeCount = Math.max(...Object.values(stats.typeCounts), 1)
  const maxSevCount = Math.max(...Object.values(stats.sevCounts), 1)

  const typeColors: Record<string, string> = {
    'UI Rendering': 'bg-purple-500',
    'Logic Error': 'bg-blue-500',
    'Performance': 'bg-yellow-500',
    'Security': 'bg-red-500',
    'Data': 'bg-cyan-500',
    'Integration': 'bg-orange-500',
    'Localization': 'bg-green-500',
  }

  const sevColors: Record<string, string> = {
    Critical: 'bg-red-500',
    High: 'bg-orange-500',
    Medium: 'bg-yellow-500',
    Low: 'bg-green-500',
  }

  if (bugs.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <VscGraph className="w-16 h-16 text-muted-foreground/20 mb-4" />
        <h3 className="text-lg font-semibold text-foreground mb-2">No Analytics Data</h3>
        <p className="text-sm text-muted-foreground">Triage some bugs to see patterns and analytics here.</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-card border border-border rounded-[0.875rem] p-4 shadow-lg shadow-black/20">
          <div className="flex items-center gap-2 mb-2">
            <VscBug className="w-4 h-4 text-primary" />
            <span className="text-xs text-muted-foreground">Total Bugs</span>
          </div>
          <div className="text-2xl font-bold text-foreground">{stats.total}</div>
        </div>
        <div className="bg-card border border-border rounded-[0.875rem] p-4 shadow-lg shadow-black/20">
          <div className="flex items-center gap-2 mb-2">
            <VscCircleFilled className="w-4 h-4 text-blue-400" />
            <span className="text-xs text-muted-foreground">Open</span>
          </div>
          <div className="text-2xl font-bold text-foreground">{stats.open}</div>
          <div className="text-xs text-muted-foreground mt-1">{stats.inProgress} in progress</div>
        </div>
        <div className="bg-card border border-border rounded-[0.875rem] p-4 shadow-lg shadow-black/20">
          <div className="flex items-center gap-2 mb-2">
            <VscArrowUp className="w-4 h-4 text-accent" />
            <span className="text-xs text-muted-foreground">Avg Priority</span>
          </div>
          <div className="text-2xl font-bold text-foreground">{stats.avgPriority}</div>
          <div className="text-xs text-muted-foreground mt-1">out of 100</div>
        </div>
        <div className="bg-card border border-border rounded-[0.875rem] p-4 shadow-lg shadow-black/20">
          <div className="flex items-center gap-2 mb-2">
            <VscTarget className="w-4 h-4 text-yellow-400" />
            <span className="text-xs text-muted-foreground">Top Type</span>
          </div>
          <div className="text-lg font-bold text-foreground truncate">{stats.mostCommonType}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Bug Type Distribution */}
        <div className="bg-card border border-border rounded-[0.875rem] p-5 shadow-lg shadow-black/20">
          <h3 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
            <VscFilter className="w-4 h-4 text-primary" />
            Bug Type Distribution
          </h3>
          <div className="space-y-3">
            {stats.typeEntries.map(([type, count]) => (
              <div key={type}>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs text-foreground">{type}</span>
                  <span className="text-xs text-muted-foreground">{count}</span>
                </div>
                <div className="h-2 bg-secondary rounded-full overflow-hidden">
                  <div className={`h-full rounded-full transition-all ${typeColors[type] ?? 'bg-primary'}`} style={{ width: `${(count / maxTypeCount) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Severity Distribution */}
        <div className="bg-card border border-border rounded-[0.875rem] p-5 shadow-lg shadow-black/20">
          <h3 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
            <VscWarning className="w-4 h-4 text-destructive" />
            Severity Distribution
          </h3>
          <div className="space-y-3">
            {Object.entries(stats.sevCounts).map(([sev, count]) => (
              <div key={sev}>
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full ${sevColors[sev] ?? 'bg-gray-500'}`} />
                    <span className="text-xs text-foreground">{sev}</span>
                  </div>
                  <span className="text-xs text-muted-foreground">{count}</span>
                </div>
                <div className="h-2 bg-secondary rounded-full overflow-hidden">
                  <div className={`h-full rounded-full transition-all ${sevColors[sev] ?? 'bg-gray-500'}`} style={{ width: `${maxSevCount > 0 ? (count / maxSevCount) * 100 : 0}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Queue Position Distribution */}
        <div className="bg-card border border-border rounded-[0.875rem] p-5 shadow-lg shadow-black/20">
          <h3 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
            <VscListOrdered className="w-4 h-4 text-primary" />
            Queue Distribution
          </h3>
          <div className="grid grid-cols-2 gap-3">
            {Object.entries(stats.queueCounts).map(([q, count]) => (
              <div key={q} className={`p-3 rounded-[0.875rem] border ${getQueueClasses(q)} bg-secondary/30`}>
                <div className="text-xl font-bold">{count}</div>
                <div className="text-[10px] uppercase tracking-wider opacity-80">{q}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Affected Modules */}
        <div className="bg-card border border-border rounded-[0.875rem] p-5 shadow-lg shadow-black/20">
          <h3 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
            <VscTools className="w-4 h-4 text-accent" />
            Affected Modules
          </h3>
          {stats.moduleEntries.length === 0 ? (
            <p className="text-xs text-muted-foreground">No module data available</p>
          ) : (
            <div className="space-y-2">
              {stats.moduleEntries.map(([mod, count]) => (
                <div key={mod} className="flex items-center justify-between p-2 rounded-lg bg-secondary/30 border border-border">
                  <span className="text-sm text-foreground">{mod}</span>
                  <span className="text-xs font-medium text-primary bg-primary/10 px-2 py-0.5 rounded-full">{count} bug{count > 1 ? 's' : ''}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recurring Patterns */}
      <div className="bg-card border border-border rounded-[0.875rem] p-5 shadow-lg shadow-black/20">
        <h3 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
          <VscShield className="w-4 h-4 text-cyan-400" />
          Recurring Root Cause Patterns
        </h3>
        {stats.rootCauseEntries.length === 0 ? (
          <p className="text-xs text-muted-foreground">No patterns identified yet</p>
        ) : (
          <div className="space-y-2">
            {stats.rootCauseEntries.map(([cause, count], i) => (
              <div key={i} className="flex items-start gap-3 p-3 rounded-[0.875rem] bg-secondary/30 border border-border">
                <span className="text-xs font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-full flex-shrink-0">{count}x</span>
                <span className="text-xs text-muted-foreground">{cause}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// ============================================================
// INLINE VscArrowRight (used in status transitions)
// ============================================================

function VscArrowRight({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="currentColor">
      <path fillRule="evenodd" clipRule="evenodd" d="M9 2L8.3 2.7 12.1 6.5H1v1h11.1L8.3 11.3 9 12l5-5-5-5z" />
    </svg>
  )
}

// ============================================================
// ERROR BOUNDARY
// ============================================================

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm">
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ============================================================
// MAIN PAGE
// ============================================================

export default function Page() {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'queue' | 'analytics'>('dashboard')
  const [bugs, setBugs] = useState<TriagedBug[]>([])
  const [isTriaging, setIsTriaging] = useState(false)
  const [triageResult, setTriageResult] = useState<TriageResult | null>(null)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [sampleData, setSampleData] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [triageError, setTriageError] = useState<string | null>(null)

  const displayBugs = sampleData ? [...SAMPLE_BUGS, ...bugs] : bugs

  const handleAddBug = useCallback(async (report: BugReport) => {
    setIsTriaging(true)
    setTriageResult(null)
    setTriageError(null)
    setActiveAgentId(TRIAGE_AGENT_ID)

    const message = `Bug Report:\nTitle: ${report.title}\nDescription: ${report.description}\nReproduction Steps: ${report.reproductionSteps || 'Not provided'}\nEnvironment: ${report.environment}\nAffected Module: ${report.affectedModule || 'Not specified'}\nError Logs: ${report.errorLogs || 'None provided'}`

    try {
      const result = await callAIAgent(message, TRIAGE_AGENT_ID)
      if (result?.success) {
        const parsed = parseAgentResponse(result)
        const triage = buildTriageResult(parsed)
        setTriageResult(triage)

        const newBug: TriagedBug = {
          id: generateId(),
          report,
          triage,
          status: 'Open',
          createdAt: new Date(),
          updatedAt: new Date(),
          statusHistory: [],
        }
        setBugs(prev => [newBug, ...prev])
      } else {
        setTriageError(result?.error ?? 'Failed to triage bug. Please try again.')
      }
    } catch (err) {
      setTriageError('Network error. Please check your connection and try again.')
    } finally {
      setIsTriaging(false)
      setActiveAgentId(null)
    }
  }, [])

  const handleUpdateStatus = useCallback(async (bugId: string, newStatus: string) => {
    setBugs(prev => prev.map(b => {
      if (b.id === bugId) {
        return {
          ...b,
          status: newStatus,
          updatedAt: new Date(),
          statusHistory: [...b.statusHistory, {
            previous_status: b.status,
            new_status: newStatus,
            transition_valid: true,
            status_summary: '',
            next_steps: [],
            estimated_time_to_next: '',
            concerns: '',
            timestamp: new Date(),
          }],
        }
      }
      return b
    }))
  }, [])

  const navItems = [
    { key: 'dashboard' as const, label: 'Dashboard', icon: VscDashboard },
    { key: 'queue' as const, label: 'Issue Queue', icon: VscListOrdered },
    { key: 'analytics' as const, label: 'Analytics', icon: VscGraph },
  ]

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-background text-foreground flex">
        {/* Sidebar */}
        <aside className="w-56 flex-shrink-0 border-r border-border bg-card flex flex-col">
          <div className="p-5 border-b border-border">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-[0.875rem] bg-primary/20 flex items-center justify-center">
                <VscBug className="w-4.5 h-4.5 text-primary" />
              </div>
              <div>
                <h1 className="text-sm font-bold text-foreground tracking-tight">Bug Triage</h1>
                <p className="text-[10px] text-muted-foreground">AI-Powered Analysis</p>
              </div>
            </div>
          </div>

          <nav className="flex-1 p-3 space-y-1">
            {navItems.map(item => {
              const Icon = item.icon
              const isActive = activeTab === item.key
              return (
                <button key={item.key} onClick={() => setActiveTab(item.key)} className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-[0.875rem] text-sm transition-all ${isActive ? 'bg-primary/15 text-primary font-medium shadow-sm shadow-primary/10' : 'text-muted-foreground hover:text-foreground hover:bg-secondary/50'}`}>
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                  {item.key === 'queue' && displayBugs.length > 0 && (
                    <span className="ml-auto text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-primary/20 text-primary">{displayBugs.length}</span>
                  )}
                </button>
              )
            })}
          </nav>

          {/* Agent Status */}
          <div className="p-3 border-t border-border">
            <div className="p-3 rounded-[0.875rem] bg-secondary/50 space-y-2">
              <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">Agents</span>
              <div className="flex items-center gap-2">
                <VscCircleFilled className={`w-2 h-2 flex-shrink-0 ${activeAgentId === TRIAGE_AGENT_ID ? 'text-accent animate-pulse' : 'text-muted-foreground/40'}`} />
                <span className="text-[11px] text-muted-foreground truncate">Bug Triage Manager</span>
              </div>
              <div className="flex items-center gap-2">
                <VscCircleFilled className={`w-2 h-2 flex-shrink-0 ${activeAgentId === STATUS_AGENT_ID ? 'text-accent animate-pulse' : 'text-muted-foreground/40'}`} />
                <span className="text-[11px] text-muted-foreground truncate">Status Update Agent</span>
              </div>
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 flex flex-col min-h-screen overflow-hidden">
          {/* Top Header */}
          <header className="h-14 flex-shrink-0 border-b border-border bg-card px-6 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <h2 className="text-sm font-semibold text-foreground">{navItems.find(n => n.key === activeTab)?.label ?? 'Dashboard'}</h2>
              {activeAgentId && (
                <span className="text-[10px] text-accent font-medium flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-accent/10 border border-accent/20">
                  <svg className="w-3 h-3 animate-spin" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" className="opacity-25" /><path d="M4 12a8 8 0 018-8" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg>
                  Agent processing
                </span>
              )}
            </div>
            <div className="flex items-center gap-4">
              {/* Search */}
              <div className="relative">
                <VscSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search..." className="pl-9 pr-3 py-1.5 w-48 rounded-[0.875rem] bg-secondary border border-border text-foreground text-xs placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:w-64 transition-all" />
              </div>
              {/* Sample Data Toggle */}
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">Sample Data</span>
                <button onClick={() => setSampleData(prev => !prev)} className={`relative w-9 h-5 rounded-full transition-colors ${sampleData ? 'bg-primary' : 'bg-muted'}`} aria-label="Toggle sample data">
                  <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-sm transition-transform ${sampleData ? 'left-[18px]' : 'left-0.5'}`} />
                </button>
              </div>
            </div>
          </header>

          {/* Content Area */}
          <div className="flex-1 overflow-y-auto p-6">
            {/* Error Display */}
            {triageError && (
              <div className="mb-4 p-3 rounded-[0.875rem] bg-destructive/10 border border-destructive/30 flex items-center gap-2">
                <VscError className="w-4 h-4 text-destructive flex-shrink-0" />
                <span className="text-sm text-destructive">{triageError}</span>
                <button onClick={() => setTriageError(null)} className="ml-auto text-destructive hover:text-destructive/80 text-xs">Dismiss</button>
              </div>
            )}

            {activeTab === 'dashboard' && (
              <DashboardScreen
                bugs={displayBugs}
                onAddBug={handleAddBug}
                isTriaging={isTriaging}
                triageResult={triageResult}
                activeAgentId={activeAgentId}
              />
            )}
            {activeTab === 'queue' && (
              <IssueQueueScreen
                bugs={displayBugs}
                onUpdateStatus={handleUpdateStatus}
              />
            )}
            {activeTab === 'analytics' && (
              <AnalyticsScreen bugs={displayBugs} />
            )}
          </div>
        </main>
      </div>
    </ErrorBoundary>
  )
}
