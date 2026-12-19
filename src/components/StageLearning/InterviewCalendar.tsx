import { CalendarDays, ChevronLeft, ChevronRight, Clock3, MessageCircle } from 'lucide-react';
import { useMemo, useState } from 'react';
import { SampleSlot } from '../../services/stageLearning';

const IS_STAGE = import.meta.env.VITE_ENGLISH_STAGING === 'true';
const stageNumber = String(import.meta.env.VITE_ENGLISH_INTERVIEW_WHATSAPP_NUMBER || '').replace(/[\s()+-]/g, '');
const whatsapp = IS_STAGE && /^[1-9][0-9]{7,14}$/.test(stageNumber)
  ? 'https://wa.me/' + stageNumber + '?text=' + encodeURIComponent('Hola, quiero consultar por horarios para mi entrevista inicial en English New Path.')
  : null;

const daysOfWeek = [
  ['Lun', 'lunes'], ['Mar', 'martes'], ['Mié', 'miércoles'], ['Jue', 'jueves'], ['Vie', 'viernes'], ['Sáb', 'sábado'], ['Dom', 'domingo'],
];
const fullDay = new Intl.DateTimeFormat('es-AR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const monthLabel = new Intl.DateTimeFormat('es-AR', { month: 'long', year: 'numeric' });
const time = new Intl.DateTimeFormat('es-AR', { hour: '2-digit', minute: '2-digit' });
const dayKey = (d: Date) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].join('-');
const monthStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1);
const shift = (d: Date, amount: number) => new Date(d.getFullYear(), d.getMonth() + amount, 1);
const control = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-teal-200 bg-white px-3 py-2 text-sm font-semibold text-teal-950 hover:bg-teal-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700 disabled:opacity-50';
const callToAction = 'inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-orange-700 px-4 py-3 text-sm font-bold text-white hover:bg-orange-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-700 disabled:opacity-50 sm:w-auto';

export function interviewDate(iso: string) {
  const value = new Date(iso);
  return Number.isNaN(value.getTime()) ? 'Fecha no disponible' : fullDay.format(value);
}

export function interviewHours(startsAt: string, endsAt: string) {
  const start = new Date(startsAt);
  const end = new Date(endsAt);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 'Horario no disponible';
  return time.format(start) + ' a ' + time.format(end);
}

export const interviewTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone.replace(/_/g, ' ');

type Props = {
  slots: SampleSlot[];
  busy: boolean;
  onConfirm: (slot: SampleSlot) => void;
};

export default function InterviewCalendar({ slots, busy, onConfirm }: Props) {
  const [monthChoice, setMonthChoice] = useState<Date>();
  const [dayChoice, setDayChoice] = useState('');
  const [pendingSlotId, setPendingSlotId] = useState<SampleSlot['id']>();
  const futureSlots = useMemo(() => slots
    .filter(slot => Date.parse(slot.startsAt) > Date.now())
    .slice().sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt)), [slots]);
  const openSlots = futureSlots.some(slot => slot.available);
  const today = new Date();
  const start = monthStart(today);
  const latestSlot = futureSlots[futureSlots.length - 1];
  const limit = latestSlot ? monthStart(new Date(latestSlot.startsAt)) : start;
  const firstSlot = futureSlots.find(slot => slot.available) ?? futureSlots[0];
  const defaultMonth = firstSlot ? monthStart(new Date(firstSlot.startsAt)) : start;
  const month = monthChoice && monthChoice >= start && monthChoice <= limit ? monthChoice : defaultMonth;
  const firstDayOffset = (month.getDay() + 6) % 7;
  const numberOfDays = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const weeks = Math.ceil((firstDayOffset + numberOfDays) / 7);
  const slotsByDay = new Map<string, SampleSlot[]>();
  for (const slot of futureSlots) {
    const key = dayKey(new Date(slot.startsAt));
    slotsByDay.set(key, [...(slotsByDay.get(key) ?? []), slot]);
  }
  const belongsToMonth = (slot: SampleSlot) => monthStart(new Date(slot.startsAt)).getTime() === month.getTime();
  const monthPreferredSlot = futureSlots.find(slot => belongsToMonth(slot) && slot.available) ?? futureSlots.find(belongsToMonth);
  const monthDefaultDay = monthPreferredSlot ? dayKey(new Date(monthPreferredSlot.startsAt)) : '';
  const visibleDay = dayChoice && slotsByDay.get(dayChoice)?.some(belongsToMonth) ? dayChoice : monthDefaultDay;
  const visibleSlots = slotsByDay.get(visibleDay) ?? [];
  const review = visibleSlots.find(slot => slot.id === pendingSlotId && slot.available);
  function page(amount: number) {
    setMonthChoice(shift(month, amount));
    setDayChoice('');
    setPendingSlotId(undefined);
  }

  return <section aria-label="Agenda de entrevista" className="min-w-0 space-y-5 rounded-3xl border border-cyan-100 bg-white p-4 shadow-sm sm:p-6">
    <header className="flex gap-3">
      <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-teal-50 text-teal-800"><CalendarDays size={23} aria-hidden="true" /></div>
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-teal-800">03 · Entrevista</p>
        <h2 className="text-2xl font-bold">Agendá tu entrevista inicial</h2>
        <p className="mt-1 text-sm text-slate-600">Elegí un día y después un horario. La coordinación de las clases es por separado.</p>
        <p className="mt-2 break-words text-xs font-medium text-slate-600">Hora local: {interviewTimezone}</p>
      </div>
    </header>

    {!openSlots && <aside aria-label="Contacto con la academia" className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
      <h3 className="font-bold text-amber-950">No hay horarios libres por ahora</h3>
      <p className="mt-1 text-sm text-amber-950">Contactá a la academia para coordinar tu entrevista.</p>
      {whatsapp
        ? <a className={control + ' mt-3'} href={whatsapp} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer"><MessageCircle size={18} aria-hidden="true" /> Contactar por WhatsApp</a>
        : <a className={control + ' mt-3'} href="/presentacion#inscripcion"><MessageCircle size={18} aria-hidden="true" /> Consultar a la academia</a>}
    </aside>}

    {futureSlots.length > 0 && <div className="grid min-w-0 gap-5 lg:grid-cols-2">
      <div className="min-w-0 rounded-2xl border border-slate-200 bg-slate-50/70 p-2.5 sm:p-4">
        <div className="flex min-w-0 items-center justify-between gap-1">
          <button type="button" className={control + ' w-11 shrink-0 px-0'} aria-label="Mes anterior" disabled={month <= start || busy} onClick={() => page(-1)}>
            <ChevronLeft size={19} aria-hidden="true" />
          </button>
          <h3 className="min-w-0 text-center text-sm font-bold capitalize sm:text-lg" aria-live="polite">{monthLabel.format(month)}</h3>
          <button type="button" className={control + ' w-11 shrink-0 px-0'} aria-label="Mes siguiente" disabled={month >= limit || busy} onClick={() => page(1)}>
            <ChevronRight size={19} aria-hidden="true" />
          </button>
        </div>
        <div className="mt-3 grid grid-cols-7 gap-1 text-center text-[0.6875rem] font-semibold text-slate-600 sm:text-xs" aria-hidden="true">
          {daysOfWeek.map(([short, long]) => <abbr key={short} title={long} className="no-underline">{short}</abbr>)}
        </div>
        <div className="mt-1 grid grid-cols-7 gap-1">
          {Array.from({ length: weeks * 7 }, (_, index) => {
            const day = index - firstDayOffset + 1;
            if (day < 1 || day > numberOfDays) return <span key={index} aria-hidden="true" />;
            const date = new Date(month.getFullYear(), month.getMonth(), day);
            const key = dayKey(date);
            const offered = slotsByDay.get(key) ?? [];
            const available = offered.filter(slot => slot.available).length;
            const styles = key === visibleDay ? 'border-teal-800 bg-teal-900 text-white shadow-sm' : available
              ? 'border-teal-200 bg-teal-50 text-teal-950 hover:border-teal-700' : offered.length
                ? 'border-slate-200 bg-white text-slate-600 hover:border-slate-500' : 'border-transparent text-slate-500';
            const status = available ? available + (available === 1 ? ' horario libre' : ' horarios libres') : offered.length ? 'todos los horarios ocupados' : 'sin horarios';
            return <button key={index} type="button" disabled={!offered.length || busy} aria-pressed={key === visibleDay}
              aria-label={fullDay.format(date) + ', ' + status}
              className={'grid min-h-11 min-w-0 content-center justify-items-center gap-0.5 rounded-lg border text-xs font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700 sm:text-sm ' + styles}
              onClick={() => { setDayChoice(key); setPendingSlotId(undefined); }}>
              {day}<span className={'block size-1.5 rounded-full ' + (available ? (key === visibleDay ? 'bg-amber-300' : 'bg-teal-600') : offered.length ? (key === visibleDay ? 'bg-slate-200' : 'bg-slate-400') : 'invisible')} aria-hidden="true" />
            </button>;
          })}
        </div>
        <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5"><i className="size-2 rounded-full bg-teal-600" aria-hidden="true" /> Hay lugares</span>
          <span className="inline-flex items-center gap-1.5"><i className="size-2 rounded-full bg-slate-400" aria-hidden="true" /> Ocupado</span>
        </div>
      </div>
      <div className="min-w-0 space-y-3">
        <h3 className="font-bold capitalize">{visibleSlots.length ? interviewDate(visibleSlots[0].startsAt) : 'Elegí un día con horarios'}</h3>
        {visibleSlots.length > 0 && <ul aria-label="Horarios ofrecidos" className="grid min-w-0 gap-2 sm:grid-cols-2 lg:grid-cols-1">
          {visibleSlots.map(slot => <li key={slot.id}>
            <button type="button" disabled={!slot.available || busy}
              aria-pressed={review?.id === slot.id}
              className={'flex min-h-12 w-full min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-xl border p-3 text-left text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700 ' + (!slot.available ? 'border-slate-200 bg-slate-100 text-slate-600' : review?.id === slot.id ? 'border-teal-700 bg-teal-50 font-bold text-teal-950' : 'border-slate-200 bg-white hover:border-teal-700 text-teal-950')}
              onClick={() => setPendingSlotId(slot.id)}>
              <span className="inline-flex items-center gap-1.5 font-semibold"><Clock3 size={16} aria-hidden="true" /> {interviewHours(slot.startsAt, slot.endsAt)}</span>
              <span className="text-xs font-semibold">{slot.available ? (review?.id === slot.id ? 'Seleccionado' : 'Disponible') : 'Ocupado'}</span>
            </button>
          </li>)}
        </ul>}
      </div>
    </div>}

    {review && <div className="space-y-3 rounded-2xl border border-teal-200 bg-teal-50 p-4 sm:p-5" aria-label="Revisá tu entrevista">
      <h3 className="text-lg font-bold">Revisá tu entrevista</h3>
      <p className="text-sm text-teal-950"><span className="capitalize">{interviewDate(review.startsAt)}</span><br />{interviewHours(review.startsAt, review.endsAt)} · {interviewTimezone}</p>
      <p className="text-sm text-teal-950">La entrevista no descuenta ninguna clase del plan.</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={callToAction} disabled={busy} onClick={() => onConfirm(review)}>{busy ? 'Confirmando…' : 'Confirmar entrevista'}</button>
        <button type="button" className={control} disabled={busy} onClick={() => setPendingSlotId(undefined)}>Elegir otro horario</button>
      </div>
    </div>}
  </section>;
}
