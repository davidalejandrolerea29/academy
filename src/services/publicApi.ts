/**
 * Llamadas públicas (sin token) al backend de English New Path:
 * formularios de la landing y recuperación de contraseña.
 */
const API_URL = import.meta.env.VITE_API_URL;

export type InquiryType = 'consulta' | 'inscripcion';

export interface InquiryPayload {
  type: InquiryType;
  name: string;
  email: string;
  phone?: string;
  program?: string;
  level?: string;
  preferred_schedule?: string;
  timezone?: string;
  message?: string;
  source?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  website?: string; // honeypot, debe ir vacío
}

interface ApiResult {
  message: string;
}

type FieldErrors = Record<string, string[]>;

/** Errores de validación de Laravel (422): { error: { campo: [mensajes] } } (o { errors: ... }). */
const extractFieldErrors = (data: unknown): FieldErrors | null => {
  if (!data || typeof data !== 'object') return null;
  const d = data as Record<string, unknown>;
  // Laravel installations may report either key. If both exist, neither
  // should mask validation failures on other fields.
  const bags = [d.error, d.errors].filter((bag): bag is FieldErrors =>
    !!bag && typeof bag === 'object' && !Array.isArray(bag));
  return bags.length ? Object.assign({}, ...bags) : null;
};

export class PublicApiError extends Error {
  status: number;
  fieldErrors: FieldErrors | null;
  constructor(message: string, status: number, fieldErrors: FieldErrors | null) {
    super(message);
    this.name = 'PublicApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

const extractError = (data: unknown, fallback: string): string => {
  if (data && typeof data === 'object') {
    const d = data as Record<string, unknown>;
    if (typeof d.error === 'string') return d.error;
    if (d.error && typeof d.error === 'object') {
      return Object.values(d.error as Record<string, string[]>).flat().join(' ');
    }
    if (typeof d.message === 'string') return d.message;
  }
  return fallback;
};

const postJson = async (path: string, body: unknown, fallbackError: string): Promise<ApiResult> => {
  const response = await fetch(`${API_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new PublicApiError(extractError(data, fallbackError), response.status, extractFieldErrors(data));
  }
  return { message: (data && (data as ApiResult).message) || '' };
};

/** Lee utm_* de la URL actual para medir de dónde llegan las consultas. */
export const getTrackingParams = (): Pick<InquiryPayload, 'utm_source' | 'utm_medium' | 'utm_campaign' | 'source'> => {
  const params = new URLSearchParams(window.location.search);
  return {
    utm_source: params.get('utm_source') ?? undefined,
    utm_medium: params.get('utm_medium') ?? undefined,
    utm_campaign: params.get('utm_campaign') ?? undefined,
    source: document.referrer ? new URL(document.referrer).hostname.slice(0, 120) : 'directo',
  };
};

/** true si el 422 es solo por validación de la zona horaria (sin errores en otros campos). */
const isTimezoneOnlyValidationError = (err: unknown): boolean => {
  if (!(err instanceof PublicApiError) || err.status !== 422 || !err.fieldErrors) return false;
  const fields = Object.keys(err.fieldErrors);
  const errors = err.fieldErrors.timezone;
  return fields.length === 1 && fields[0] === 'timezone' && Array.isArray(errors) &&
    errors.some(message => typeof message === 'string' && message.trim().length > 0);
};

export const submitInquiry = async (payload: InquiryPayload) => {
  const fallback = 'No pudimos enviar tu consulta. Intenta nuevamente.';
  const body: InquiryPayload = { ...payload };
  const tz = typeof body.timezone === 'string' ? body.timezone.trim() : '';
  if (tz) body.timezone = tz;
  else delete body.timezone;

  try {
    return await postJson('/public/inquiries', body, fallback);
  } catch (err) {
    // Refuerzo: si el servidor rechaza la zona horaria (p. ej. alias como
    // America/Cordoba), reintentar una única vez sin ese campo informativo.
    if (body.timezone !== undefined && isTimezoneOnlyValidationError(err)) {
      const withoutTZ: InquiryPayload = { ...body };
      delete withoutTZ.timezone;
      return await postJson('/public/inquiries', withoutTZ, fallback);
    }
    throw err;
  }
};

export const requestPasswordReset = (email: string) =>
  postJson('/auth/forgot-password', { email }, 'No pudimos procesar la solicitud.');

export const resetPassword = (params: {
  email: string;
  token: string;
  password: string;
  password_confirmation: string;
}) => postJson('/auth/reset-password', params, 'No pudimos actualizar la contraseña.');
