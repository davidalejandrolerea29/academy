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
    throw new Error(extractError(data, fallbackError));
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

export const submitInquiry = (payload: InquiryPayload) =>
  postJson('/public/inquiries', payload, 'No pudimos enviar tu consulta. Intenta nuevamente.');

export const requestPasswordReset = (email: string) =>
  postJson('/auth/forgot-password', { email }, 'No pudimos procesar la solicitud.');

export const resetPassword = (params: {
  email: string;
  token: string;
  password: string;
  password_confirmation: string;
}) => postJson('/auth/reset-password', params, 'No pudimos actualizar la contraseña.');
