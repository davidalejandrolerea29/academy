import React, { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Send } from 'lucide-react';
import { landingContent } from '../../content/landing';
import { getTrackingParams, InquiryType, submitInquiry } from '../../services/publicApi';

const inputClass =
  'block w-full rounded-md border border-gray-300 px-3 py-2.5 text-gray-900 placeholder-gray-400 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500 sm:text-sm';

const InquiryForm: React.FC = () => {
  const [type, setType] = useState<InquiryType>('inscripcion');
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    program: '',
    level: '',
    preferred_schedule: '',
    message: '',
    website: '', // honeypot
  });
  const [sending, setSending] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const timezone = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone, []);

  const update = (field: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setError(null);
    setSuccess(null);
    // DEMO (solo visual): no se llama a la API; se simula la respuesta.
    if (import.meta.env.VITE_LANDING_DEMO === 'true') {
      await new Promise((resolve) => setTimeout(resolve, 600));
      setSuccess('Demo: envío deshabilitado. En esta versión de muestra el formulario no envía datos.');
      setForm({ name: '', email: '', phone: '', program: '', level: '', preferred_schedule: '', message: '', website: '' });
      setSending(false);
      return;
    }
    try {
      const result = await submitInquiry({
        type,
        ...form,
        phone: form.phone || undefined,
        program: form.program || undefined,
        level: form.level || undefined,
        preferred_schedule: form.preferred_schedule || undefined,
        message: form.message || undefined,
        timezone,
        ...getTrackingParams(),
      });
      setSuccess(result.message || '¡Gracias! Te contactaremos pronto.');
      setForm({ name: '', email: '', phone: '', program: '', level: '', preferred_schedule: '', message: '', website: '' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos enviar tu consulta.');
    } finally {
      setSending(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl bg-white p-6 shadow-lg sm:p-8">
      {import.meta.env.VITE_ENGLISH_STAGING === 'true' && (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          Formulario de prueba. Usá datos ficticios: no se envía correo ni se contacta a nadie.
        </p>
      )}
      <div className="grid grid-cols-2 gap-2 rounded-lg bg-gray-100 p-1" role="tablist" aria-label="Tipo de formulario">
        {(['inscripcion', 'consulta'] as InquiryType[]).map((option) => (
          <button
            key={option}
            type="button"
            role="tab"
            aria-selected={type === option}
            onClick={() => setType(option)}
            className={`rounded-md py-2 text-sm font-medium transition-colors ${
              type === option ? 'bg-white text-orange-700 shadow' : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            {option === 'inscripcion' ? 'Quiero inscribirme' : 'Tengo una consulta'}
          </button>
        ))}
      </div>

      {success && (
        <div className="flex items-start gap-2 rounded-md bg-green-50 p-3 text-sm text-green-800">
          <CheckCircle2 className="mt-0.5 h-5 w-5 flex-shrink-0" /> {success}
        </div>
      )}
      {error && (
        <div className="flex items-start gap-2 rounded-md bg-red-50 p-3 text-sm text-red-800">
          <AlertCircle className="mt-0.5 h-5 w-5 flex-shrink-0" /> {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="inq-name" className="mb-1 block text-sm font-medium text-gray-700">Nombre y apellido *</label>
          <input id="inq-name" required value={form.name} onChange={update('name')} className={inputClass} autoComplete="name" />
        </div>
        <div>
          <label htmlFor="inq-email" className="mb-1 block text-sm font-medium text-gray-700">Correo electrónico *</label>
          <input id="inq-email" type="email" required value={form.email} onChange={update('email')} className={inputClass} autoComplete="email" />
        </div>
        <div>
          <label htmlFor="inq-phone" className="mb-1 block text-sm font-medium text-gray-700">WhatsApp / teléfono</label>
          <input id="inq-phone" type="tel" value={form.phone} onChange={update('phone')} className={inputClass} autoComplete="tel" />
        </div>
        <div>
          <label htmlFor="inq-program" className="mb-1 block text-sm font-medium text-gray-700">Programa</label>
          <select id="inq-program" value={form.program} onChange={update('program')} className={inputClass}>
            <option value="">Elegir…</option>
            {landingContent.programOptions.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="inq-level" className="mb-1 block text-sm font-medium text-gray-700">Nivel actual</label>
          <select id="inq-level" value={form.level} onChange={update('level')} className={inputClass}>
            <option value="">Elegir…</option>
            {landingContent.levelOptions.map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
        </div>
        {type === 'inscripcion' && (
          <div className="sm:col-span-2">
            <label htmlFor="inq-schedule" className="mb-1 block text-sm font-medium text-gray-700">
              Días y horarios preferidos <span className="font-normal text-gray-500">(tu zona: {timezone})</span>
            </label>
            <input id="inq-schedule" value={form.preferred_schedule} onChange={update('preferred_schedule')} className={inputClass} placeholder="Ej.: lunes y miércoles después de las 18 h" />
          </div>
        )}
        <div className="sm:col-span-2">
          <label htmlFor="inq-message" className="mb-1 block text-sm font-medium text-gray-700">Mensaje</label>
          <textarea id="inq-message" rows={3} value={form.message} onChange={update('message')} className={inputClass} />
        </div>
        {/* Honeypot anti-spam: invisible para personas */}
        <div className="hidden" aria-hidden="true">
          <label htmlFor="inq-website">Sitio web</label>
          <input id="inq-website" tabIndex={-1} autoComplete="off" value={form.website} onChange={update('website')} />
        </div>
      </div>

      <button
        type="submit"
        disabled={sending}
        className="flex w-full items-center justify-center gap-2 rounded-md bg-orange-600 px-4 py-3 font-medium text-white transition-colors hover:bg-orange-700 disabled:bg-orange-300"
      >
        <Send className="h-4 w-4" />
        {sending ? 'Enviando…' : type === 'inscripcion' ? 'Enviar solicitud de inscripción' : 'Enviar consulta'}
      </button>
      <p className="text-center text-xs text-gray-500">Usamos tus datos solo para responderte.</p>
    </form>
  );
};

export default InquiryForm;
