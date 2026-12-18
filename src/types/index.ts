export interface User {
  id: string
  name: string
  email: string
  bio?: string
  avatar_url?: string
  created_at: string
}

export type Role = 'owner' | 'admin' | 'member'

export interface Room {
  id: string
  name: string
  description: string
  code: string
  rest_minutes: number
  accent: string
  owner_name: string
  my_role: Role | null
  member_count: number
  team_count: number
  match_count: number
  live_count: number
  created_at: string
}

export interface RoomPreview {
  name: string
  description: string
  code: string
  accent: string
  owner_name: string
  member_count: number
  team_count: number
  sports: string[]
  is_member: boolean
}

export interface Venue { id: string; name: string }

export interface Team {
  id: string
  name: string
  short_name: string
  color: string
  sport_ids: string[]
}

export interface TimeWindow {
  id: string
  label: string
  starts_at: string
  ends_at: string
}

export type SportFormat = 'round_robin' | 'knockout'

export interface Sport {
  id: string
  name: string
  preset: string
  match_minutes: number
  changeover_minutes: number
  format: SportFormat
  double_round: boolean
  allows_draw: boolean
  team_ids: string[]
  venue_ids: string[]
  match_count: number
}

export interface Preset {
  key: string
  name: string
  group: string
  group_label: string
  match_minutes: number
  changeover_minutes: number
  allows_draw: boolean
}

export type MatchStatus = 'scheduled' | 'live' | 'finished' | 'canceled'

export interface TeamBrief { id: string; name: string; short_name: string; color: string }

export interface Match {
  id: string
  number: number
  round: number
  sport: { id: string; name: string; preset: string; format: SportFormat }
  home: TeamBrief | null
  away: TeamBrief | null
  home_from: number | null
  away_from: number | null
  venue: Venue | null
  starts_at: string | null
  ends_at: string | null
  status: MatchStatus
  home_score: number | null
  away_score: number | null
}

export interface StandingRow {
  position: number
  team_id: string
  name: string
  short_name: string
  color: string
  played: number
  wins: number
  draws: number
  losses: number
  scored: number
  conceded: number
  balance: number
  points: number
}

export interface ScheduleSummary {
  total: number
  scheduled: number
  unscheduled: string[]
  first_start: string | null
  last_end: string | null
}

export interface Member {
  id: string
  name: string
  email: string
  avatar_url: string
  role: Role
  created_at: string
}

export interface AppNotification {
  id: string
  title: string
  message: string
  data: Record<string, unknown>
  is_read: boolean
  created_at: string
}

export interface Page<T> { count: number; next: string | null; previous: string | null; results: T[] }
