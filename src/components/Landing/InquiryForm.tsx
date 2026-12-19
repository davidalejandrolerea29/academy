import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Check, CheckCircle2, Clock, Globe, Send } from 'lucide-react';
import { ENP_SELECT_PROGRAM_EVENT, landingContent } from '../../content/landing';
import { getTrackingParams, InquiryType, submitInquiry } from '../../services/publicApi';

const inputClass =
  'block w-full rounded-md border border-gray-300 px-3 py-2.5 text-gray-900 placeholder-gray-400 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500 sm:text-sm';

const UNSURE_PROGRAM = 'No lo sé todavía';

const WEEK_DAYS = [
  { short: 'Lun', full: 'lunes' },
  { short: 'Mar', full: 'martes' },
  { short: 'Mié', full: 'miércoles' },
  { short: 'Jue', full: 'jueves' },
  { short: 'Vie', full: 'viernes' },
  { short: 'Sáb', full: 'sábado' },
  { short: 'Dom', full: 'domingo' },
];

const TIME_SLOTS = [
  { id: 'manana', label: 'Mañana', hours: '8–12 h' },
  { id: 'mediodia', label: 'Mediodía', hours: '12–15 h' },
  { id: 'tarde', label: 'Tarde', hours: '15–19 h' },
  { id: 'noche', label: 'Noche', hours: '19–22 h' },
];

const PREFERRED_SCHEDULE_MAX = 191;

/**
 * Arma un texto legible y conciso para preferred_schedule (<= 191 caracteres).
 * Ej.: "Días: lun, mié. Franjas: tarde (15–19 h), noche (19–22 h)".
 */
const serializePreferredSchedule = (days: string[], slots: string[]): string => {
  const parts: string[] = [];
  const dayList = WEEK_DAYS.filter((d) => days.includes(d.short)).map((d) => d.short.toLowerCase());
  const slotList = TIME_SLOTS.filter((s) => slots.includes(s.id)).map((s) =>
    s.label.toLowerCase() + ' (' + s.hours.replace(/\s/g, '') + ')',
  );
  if (dayList.length) parts.push('Días: ' + (dayList.length === 7 ? 'todos' : dayList.join(', ')) + '.');
  if (slotList.length) parts.push('Franjas: ' + (slotList.length === TIME_SLOTS.length ? 'cualquiera' : slotList.join(', ')) + '.');
  return parts.join(' ').slice(0, PREFERRED_SCHEDULE_MAX);
};

const emptyForm = {
  name: '',
  email: '',
  phone: '',
  program: '',
  level: '',
  preferred_schedule: '',
  message: '',
  website: '', // honeypot
};

const toggle = (list: string[], value: string) =>
  list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

const InquiryForm: React.FC = () => {
  const [type, setType] = useState<InquiryType>('inscripcion');
  const [form, setForm] = useState(emptyForm);
  const [sending, setSending] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Programa elegido desde «Consultar» en la landing: se muestra destacado hasta tocar «Cambiar programa».
  const [programFromLanding, setProgramFromLanding] = useState(false);
  const [days, setDays] = useState<string[]>([]);
  const [slots, setSlots] = useState<string[]>([]);

  const timezone = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone, []);

  useEffect(() => {
    const onSelectProgram = (event: Event) => {
      const title = (event as CustomEvent<string>).detail;
      if (!title || !landingContent.programs.some((p) => p.title === title)) return;
      setType('inscripcion');
      setForm((prev) => ({ ...prev, program: title }));
      setProgramFromLanding(true);
    };
    window.addEventListener(ENP_SELECT_PROGRAM_EVENT, onSelectProgram);
    return () => window.removeEventListener(ENP_SELECT_PROGRAM_EVENT, onSelectProgram);
  }, []);

  const resetExtras = () => {
    setProgramFromLanding(false);
    setDays([]);
    setSlots([]);
  };

  const update = (field: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const chooseProgram = (program: string) => setForm((prev) => ({ ...prev, program }));

  const preferredSchedule = serializePreferredSchedule(days, slots);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setError(null);
    setSuccess(null);
    // DEMO (solo visual): no se llama a la API; se simula la respuesta.
    if (import.meta.env.VITE_LANDING_DEMO === 'true') {
      await new Promise((resolve) => setTimeout(resolve, 600));
      setSuccess('Demo: envío deshabilitado. En esta versión de muestra el formulario no envía datos.');
      setForm(emptyForm);
      resetExtras();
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
        preferred_schedule: type === 'inscripcion' ? preferredSchedule || undefined : form.preferred_schedule || undefined,
        message: form.message || undefined,
        timezone,
        ...getTrackingParams(),
      });
      setSuccess(result.message || '¡Gracias! Te contactaremos pronto.');
      setForm(emptyForm);
      resetExtras();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos enviar tu consulta.');
    } finally {
      setSending(false);
    }
  };

  const selectedProgram = landingContent.programs.find((p) => p.title === form.program);
  const showHighlightedProgram = type === 'inscripcion' && programFromLanding && Boolean(form.program);

  const programCards = (
    <div role="radiogroup" aria-labelledby="inq-program-label" className="grid gap-2 sm:grid-cols-2">
      {landingContent.programs.map((p) => {
        const active = form.program === p.title;
        return (
          <button
            key={p.title}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => chooseProgram(p.title)}
            className={
              'relative flex flex-col rounded-xl border p-3 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-1 ' +
              (active ? 'border-orange-500 bg-orange-50 ring-1 ring-orange-500' : 'border-gray-200 bg-white hover:border-orange-300')
            }
          >
            <span className="flex items-start justify-between gap-2">
              <span className="text-sm font-semibold text-[#0a4654]">{p.title}</span>
              <span
                aria-hidden="true"
                className={
                  'flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full border ' +
                  (active ? 'border-orange-600 bg-orange-600 text-white' : 'border-gray-300 bg-white')
                }
              >
                {active && <Check className="h-3.5 w-3.5" />}
              </span>
            </span>
            <span className="mt-1 text-xs leading-snug text-gray-600">{p.description}</span>
            <span className="mt-2 flex flex-wrap gap-1">
              {p.details.map((d) => (
                <span key={d} className="rounded-full bg-cyan-50 px-2 py-0.5 text-[11px] text-cyan-800">{d}</span>
              ))}
            </span>
            {active && <span className="mt-2 text-xs font-semibold text-orange-700">Seleccionado</span>}
          </button>
        );
      })}
      <button
        type="button"
        role="radio"
        aria-checked={form.program === UNSURE_PROGRAM}
        onClick={() => chooseProgram(UNSURE_PROGRAM)}
        className={
          'flex items-center justify-between gap-2 rounded-xl border border-dashed p-3 text-left text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-1 sm:col-span-2 ' +
          (form.program === UNSURE_PROGRAM
            ? 'border-orange-500 bg-orange-50 font-semibold text-orange-800 ring-1 ring-orange-500'
            : 'border-gray-300 bg-white text-gray-700 hover:border-orange-300')
        }
      >
        <span>{UNSURE_PROGRAM}{form.program === UNSURE_PROGRAM ? ' · Seleccionado' : ''}</span>
        {form.program === UNSURE_PROGRAM && <Check className="h-4 w-4 text-orange-600" aria-hidden="true" />}
      </button>
    </div>
  );

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl bg-white p-6 shadow-lg sm:p-8">
      {import.meta.env.VITE_ENGLISH_STAGING === 'true' && (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          Entorno Sandbox. No ingreses datos reales de clientes.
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
            className={'rounded-md py-2 text-sm font-medium transition-colors ' + (
              type === option ? 'bg-white text-orange-700 shadow' : 'text-gray-600 hover:text-gray-900'
            )}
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

        {type === 'inscripcion' ? (
          <div className="sm:col-span-2">
            <div className="mb-1 flex items-center justify-between gap-2">
              <span id="inq-program-label" className="block text-sm font-medium text-gray-700">Programa</span>
              {showHighlightedProgram && (
                <button
                  type="button"
                  onClick={() => setProgramFromLanding(false)}
                  className="text-sm font-semibold text-orange-600 underline-offset-2 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
                >
                  Cambiar programa
                </button>
              )}
            </div>
            {showHighlightedProgram ? (
              <div className="flex items-start gap-3 rounded-xl border border-orange-500 bg-orange-50 p-3 ring-1 ring-orange-500" aria-live="polite">
                <span className="mt-0.5 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-orange-600 text-white" aria-hidden="true">
                  <Check className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wide text-orange-700">Programa seleccionado</p>
                  <p className="text-sm font-semibold text-[#0a4654]">{form.program}</p>
                  {selectedProgram && <p className="mt-0.5 text-xs text-gray-600">{selectedProgram.description}</p>}
                </div>
              </div>
            ) : (
              programCards
            )}
          </div>
        ) : (
          <div>
            <label htmlFor="inq-program" className="mb-1 block text-sm font-medium text-gray-700">Programa</label>
            <select id="inq-program" value={form.program} onChange={update('program')} className={inputClass}>
              <option value="">Elegir…</option>
              {landingContent.programOptions.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </div>
        )}

        <div className={type === 'inscripcion' ? 'sm:col-span-2' : ''}>
          <label htmlFor="inq-level" className="mb-1 block text-sm font-medium text-gray-700">Nivel actual</label>
          <select id="inq-level" value={form.level} onChange={update('level')} className={inputClass}>
            <option value="">Elegir…</option>
            {landingContent.levelOptions.map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
        </div>

        {type === 'inscripcion' && (
          <fieldset className="min-w-0 rounded-xl border border-gray-200 bg-gray-50/60 p-3 sm:col-span-2 sm:p-4">
            <legend className="px-1 text-sm font-medium text-gray-700">Días y horarios preferidos</legend>
            <p className="mb-3 flex flex-wrap items-center gap-1.5 text-xs text-gray-600">
              <Globe className="h-3.5 w-3.5 text-cyan-700" aria-hidden="true" />
              Tu zona horaria: <span className="rounded bg-white px-1.5 py-0.5 font-semibold text-[#0a4654] ring-1 ring-gray-200">{timezone}</span>
            </p>

            <p id="inq-days-label" className="mb-1.5 text-xs font-semibold text-gray-700">Días (podés elegir varios)</p>
            <div className="grid grid-cols-7 gap-1 sm:flex sm:flex-wrap sm:gap-1.5" role="group" aria-labelledby="inq-days-label">
              {WEEK_DAYS.map((d) => {
                const active = days.includes(d.short);
                return (
                  <button
                    key={d.short}
                    type="button"
                    aria-pressed={active}
                    aria-label={d.full}
                    onClick={() => setDays((prev) => toggle(prev, d.short))}
                    className={
                      'rounded-lg border py-2 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-1 sm:min-w-[3.25rem] sm:px-3 sm:text-sm ' +
                      (active ? 'border-orange-600 bg-orange-600 text-white shadow-sm' : 'border-gray-300 bg-white text-gray-700 hover:border-orange-400')
                    }
                  >
                    {d.short}
                  </button>
                );
              })}
            </div>

            <p id="inq-slots-label" className="mb-1.5 mt-3 flex items-center gap-1 text-xs font-semibold text-gray-700">
              <Clock className="h-3.5 w-3.5 text-cyan-700" aria-hidden="true" /> Franjas horarias (podés elegir varias)
            </p>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4" role="group" aria-labelledby="inq-slots-label">
              {TIME_SLOTS.map((s) => {
                const active = slots.includes(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSlots((prev) => toggle(prev, s.id))}
                    className={
                      'flex flex-col items-center rounded-lg border px-2 py-2 text-xs transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-1 sm:text-sm ' +
                      (active ? 'border-orange-600 bg-orange-600 text-white shadow-sm' : 'border-gray-300 bg-white text-gray-700 hover:border-orange-400')
                    }
                  >
                    <span className="font-semibold">{s.label}</span>
                    <span className={active ? 'text-orange-50' : 'text-gray-500'}>{s.hours}</span>
                  </button>
                );
              })}
            </div>

            {preferredSchedule && (
              <p className="mt-3 text-xs text-gray-700" aria-live="polite">
                <span className="font-semibold">Tu preferencia:</span> {preferredSchedule}
              </p>
            )}
            <p className="mt-2 text-xs text-gray-500">
              Son preferencias para tu solicitud, no una reserva confirmada. Después de activar un plan podés agendar tu entrevista inicial.
            </p>
          </fieldset>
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
