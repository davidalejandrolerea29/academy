const API_ROOT = '/api/v1/stage-learning';

export type SamplePlan = { code: string; classes: number; days: number; amount: number | string; currency: string };
export type ActivePlan = { code: string; remaining: number; expiresAt: string };
export type SampleSlot = { id: number | string; startsAt: string; endsAt: string; available: boolean };
export type Reservation = { id: number | string; slotId: number | string; startsAt: string; endsAt: string; joinPath?: string | null; videoStatus?: 'unavailable' };
export type Dashboard = {
  plans: SamplePlan[];
  activePlan: ActivePlan | null;
  slots: SampleSlot[];
  reservations: Reservation[];
  sandboxEnabled: boolean;
  bookingKind?: 'interview';
  hasAvailableInterviewSlots?: boolean;
  interview?: Reservation | null;
};
export type SandboxOrder = { orderId: string; approvalUrl: string };

export class StageLearningError extends Error {
  constructor(message: string, public readonly status: number, public readonly code?: string) {
    super(message);
    this.name = 'StageLearningError';
  }
}

export async function stageLearningRequest<T>(
  path: string,
  options: { token?: string; body?: object; signal?: AbortSignal; post?: boolean } = {},
): Promise<T> {
  const { token, body, signal, post } = options;
  const response = await fetch(API_ROOT + path, {
    method: body || post ? 'POST' : 'GET',
    credentials: 'same-origin',
    cache: 'no-store',
    redirect: 'error',
    headers: {
      Accept: 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal,
  });

  const data = await response.json().catch(() => null);
  if (response.ok && data) return data as T;
  const fields = data?.errors && typeof data.errors === 'object' ? Object.values(data.errors).flat() : [];
  const detail = fields.filter((x): x is string => typeof x === 'string').join(' ').slice(0, 400);
  if (response.status === 401) throw new Error('Tu sesión venció. Volvé a iniciar sesión.');
  if (response.status === 429) throw new Error('Hiciste varias solicitudes. Esperá un momento y reintentá.');
  if (response.status < 500 && (detail || typeof data?.message === 'string')) {
    throw new StageLearningError(detail || data.message.slice(0, 400), response.status, typeof data?.code === 'string' ? data.code : undefined);
  }
  throw new StageLearningError('No pudimos completar la solicitud. Intentá de nuevo.', response.status);
}

export function safeSandboxOrder(value: unknown): SandboxOrder | null {
  if (!value || typeof value !== 'object') return null;
  const { orderId, approvalUrl } = value as Partial<SandboxOrder>;
  if (typeof orderId !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(orderId) ||
      typeof approvalUrl !== 'string') return null;
  try {
    const url = new URL(approvalUrl);
    if (url.protocol !== 'https:' || url.hostname !== 'www.sandbox.paypal.com' ||
        url.port || url.username || url.password ||
        !['/checkoutnow', '/webscr', '/cgi-bin/webscr'].includes(url.pathname)) return null;
    return { orderId, approvalUrl: url.href };
  } catch {
    return null;
  }
}

export const recurringStageUi = import.meta.env.VITE_ENGLISH_STAGING === 'true' &&
  import.meta.env.VITE_ENGLISH_RECURRING_STAGE === 'true';
export const stageRenewalPath = '/plan-de-prueba';
export type StageAccess = { status: 'active' | 'pending' | 'overdue' | null; needsPayment: boolean; renewalPath: string };
export function isStageAccess(value: unknown): value is StageAccess {
  if (!value || typeof value !== 'object') return false;
  const a = value as Partial<StageAccess>;
  return a.renewalPath === stageRenewalPath && typeof a.needsPayment === 'boolean' &&
    (a.status === null || a.status === 'active' || a.status === 'pending' || a.status === 'overdue') &&
    (a.status !== 'active' || a.needsPayment === false) &&
    (!(a.status === 'pending' || a.status === 'overdue') || a.needsPayment === true);
}
export type StageSubscription = {
  subscriptionId: string;
  providerStatus: string;
  nextBillingAt: string | null;
  approvalUrl: string | null;
  checkoutPending: boolean;
};
export type StageSubscriptionStatus = { enabled: boolean; subscription: StageSubscription | null };
export function safeSandboxSubscriptionLink(value: unknown) {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    if (url.origin !== 'https://www.sandbox.paypal.com' || url.username || url.password || url.hash ||
      !['/webapps/billing/subscriptions', '/checkoutnow', '/webscr', '/cgi-bin/webscr'].includes(url.pathname)) return null;
    return url.href;
  } catch { return null; }
}
