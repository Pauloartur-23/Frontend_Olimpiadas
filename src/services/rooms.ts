import type {
  Match,
  Member,
  Page,
  Preset,
  Room,
  RoomPreview,
  ScheduleSummary,
  Sport,
  StandingRow,
  Team,
  TimeWindow,
  Venue,
} from '@/types'
import { api, query } from './api'

const r = (id: string) => `/rooms/${id}`

export const roomsApi = {
  list: () => api.get<Page<Room>>('/rooms/'),
  get: (id: string) => api.get<Room>(`${r(id)}/`),
  create: (data: Pick<Room, 'name' | 'description' | 'accent'> & { rest_minutes?: number }) =>
    api.post<Room>('/rooms/', data),
  update: (id: string, data: Partial<Room>) => api.patch<Room>(`${r(id)}/`, data),
  remove: (id: string) => api.del(`${r(id)}/`),
  preview: (code: string) => api.get<RoomPreview>(`/rooms/preview/${query({ code })}`),
  join: (code: string) => api.post<{ detail: string; room: Room }>('/rooms/join/', { code }),
  leave: (id: string) => api.post(`${r(id)}/leave/`),
  newCode: (id: string) => api.post<{ code: string }>(`${r(id)}/new-code/`),
  schedule: (id: string, sport_ids?: string[]) => api.post<ScheduleSummary>(`${r(id)}/schedule/`, sport_ids ? { sport_ids } : {}),
  catalog: () => api.get<Preset[]>('/rooms/sports/catalog/'),

  venues: (id: string) => api.get<Venue[]>(`${r(id)}/venues/`),
  addVenue: (id: string, name: string) => api.post<Venue>(`${r(id)}/venues/`, { name }),
  removeVenue: (id: string, vid: string) => api.del(`${r(id)}/venues/${vid}/`),

  teams: (id: string) => api.get<Team[]>(`${r(id)}/teams/`),
  addTeam: (id: string, data: Partial<Team>) => api.post<Team>(`${r(id)}/teams/`, data),
  updateTeam: (id: string, tid: string, data: Partial<Team>) => api.patch<Team>(`${r(id)}/teams/${tid}/`, data),
  removeTeam: (id: string, tid: string) => api.del(`${r(id)}/teams/${tid}/`),

  windows: (id: string) => api.get<TimeWindow[]>(`${r(id)}/windows/`),
  addWindow: (id: string, data: Pick<TimeWindow, 'starts_at' | 'ends_at'> & { label?: string }) =>
    api.post<TimeWindow>(`${r(id)}/windows/`, data),
  removeWindow: (id: string, wid: string) => api.del(`${r(id)}/windows/${wid}/`),

  sports: (id: string) => api.get<Sport[]>(`${r(id)}/sports/`),
  addSport: (id: string, data: Partial<Sport>) => api.post<Sport>(`${r(id)}/sports/`, data),
  updateSport: (id: string, sid: string, data: Partial<Sport>) => api.patch<Sport>(`${r(id)}/sports/${sid}/`, data),
  removeSport: (id: string, sid: string) => api.del(`${r(id)}/sports/${sid}/`),
  standings: (id: string, sid: string) => api.get<StandingRow[]>(`${r(id)}/sports/${sid}/standings/`),

  matches: (id: string, params: Record<string, string | undefined> = {}) =>
    api.get<Match[]>(`${r(id)}/matches/${query(params)}`),
  match: (id: string, mid: string) => api.get<Match>(`${r(id)}/matches/${mid}/`),
  updateMatch: (id: string, mid: string, data: Partial<Pick<Match, 'status' | 'home_score' | 'away_score' | 'starts_at'>> & { venue_id?: string | null }) =>
    api.patch<Match>(`${r(id)}/matches/${mid}/`, data),

  members: (id: string) => api.get<Member[]>(`${r(id)}/members/`),
  setRole: (id: string, mid: string, role: 'admin' | 'member') => api.post<Member>(`${r(id)}/members/${mid}/role/`, { role }),
  removeMember: (id: string, mid: string) => api.del(`${r(id)}/members/${mid}/`),
}
