import type { UserRole } from '../types';

const API = '/api/v1/stage-admin';
export async function adminRequest<T>(token: string, path: string, options: { signal?: AbortSignal; method?: string; body?: object } = {}): Promise<T> {
  const response = await fetch(API + path, {
    headers: { Accept: 'application/json', Authorization: 'Bearer ' + token, ...(options.body ? { 'Content-Type': 'application/json' } : {}) },
    credentials: 'same-origin', cache: 'no-store', redirect: 'error', signal: options.signal,
    method: options.method ?? 'GET', ...(options.body ? { body: JSON.stringify(options.body) } : {}),
  });
  const data = await response.json().catch(() => null);
  if (response.ok && data) return data;
  if (response.status === 401) throw new Error('Tu sesión venció. Volvé a iniciar sesión.');
  if (response.status === 403) throw new Error('No tenés permiso para ver esta sección.');
  if (response.status === 429) throw new Error('Hay demasiadas solicitudes. Esperá un momento y volvé a intentar.');
  if (response.status === 409 || response.status === 422) throw new Error(typeof data?.message === 'string' ? data.message.slice(0, 250) : 'Revisá los datos antes de continuar.');
  throw new Error('No pudimos cargar o guardar estos datos. Volvé a intentar.');
}
export const stagePaymentLabels = {
  active: 'Activo',
  pending: 'Pendiente de pago',
  overdue: 'Moroso',
} as const;
export type StagePaymentStatus = keyof typeof stagePaymentLabels;
export type StageAdminUser = {id: number; name: string; email: string; role_id: number; role: {description: UserRole} | null; paymentStatus: StagePaymentStatus | null};
export type TeacherMetrics = { id: number; name: string; students: number | null; scheduledCalls: number | null; recordedCalls: number | null; recordedMinutes: number | null };
export type Insights = {
  period: { month: string; timezone: string; daysInMonth: number };
  finances: {
    realRevenue: null | { amountCents: number; currency: string }; monthlyPayers: number | null; debtors: number | null;
    studentStatuses?: Record<StagePaymentStatus, number>;
    sandbox: null | { currency: string; totalCents: number; captures: number; daily: { date: string; amountCents: number; captures: number }[] };
  };
  courses: Omit<TeacherMetrics, 'id' | 'name'> & { teachers: number | null; upcomingCalls: { id: number; title: string; teacherName: string | null; startsAt: string; endsAt: string | null }[] };
  teachers: TeacherMetrics[];
};

export const adminZone = 'America/Argentina/Buenos_Aires';
export function adminDate(iso: string, mode: 'date' | 'time' | 'both' = 'both') {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return 'Fecha no disponible';
  return new Intl.DateTimeFormat('es-AR', {
    timeZone: adminZone,
    ...(mode !== 'time' ? { dateStyle: 'medium' as const } : {}),
    ...(mode !== 'date' ? { timeStyle: 'short' as const } : {}),
  }).format(date);
}
export function adminDay(iso: string) {
  const date = new Date(iso);
  return Number.isFinite(date.getTime())
    ? new Intl.DateTimeFormat('en-CA', { timeZone: adminZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date)
    : '';
}

export type AcademyEvent = {
  id: string; type: 'interview' | 'teacher_call'; status: 'scheduled' | 'elapsed';
  startsAt: string; endsAt: string | null;
  student: { id: number; name: string } | null; teacher: { id: number; name: string } | null;
  joinPath: string | null;
};
export type AcademyCalendar = { events: AcademyEvent[]; timezone: string; teacherCalendarAvailable?: boolean; truncated?: boolean };

const adminDestinations = new Set(['/admin/entrevistas', '/admin/calendario', '/admin/finanzas', '/admin/cursadas', '/admin/profesores']);
export function stageAdminDestination(input: unknown): string | undefined {
  return typeof input === 'string' && adminDestinations.has(input) ? input : undefined;
}
export function stageInterviewDestination(id: unknown): string | undefined {
  return typeof id === 'string' && /^[1-9][0-9]{0,17}$/.test(id) ? '/entrevista/' + id : undefined;
}
export function stageStudentDestination(search: unknown, pathname: unknown = '/plan-de-prueba'): string | undefined {
  if (typeof pathname !== 'string') return undefined;
  const canonical = /^\/entrevista\/([1-9][0-9]{0,17})$/.exec(pathname);
  if (canonical) return stageInterviewDestination(canonical[1]);
  if (pathname !== '/plan-de-prueba') return undefined;
  const query = typeof search === 'string' ? new URLSearchParams(search) : null;
  return stageInterviewDestination(query?.get('entrevista')) ?? '/plan-de-prueba';
}
