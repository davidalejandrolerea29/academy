import { ArrowLeft, ArrowUpRight, CalendarDays, CheckCircle2, Clock3, CreditCard, Layers3, RefreshCw, ShieldCheck } from 'lucide-react';
import '../Landing/landing.css';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { Dashboard, safeSandboxOrder, SandboxOrder, stageLearningRequest } from '../../services/stageLearning';

const buttonStyle = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-teal-700 px-3 py-2 text-sm font-semibold text-teal-900 hover:bg-teal-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-50';
const primaryStyle = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-orange-700 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-orange-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-700 disabled:cursor-not-allowed disabled:opacity-50';
const cardStyle = 'min-w-0 space-y-5 rounded-3xl border border-cyan-100 bg-white p-4 shadow-sm sm:p-6';
const iconStyle = 'grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-teal-50 text-teal-800';
const formatDate = (iso: string) => {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? 'Fecha no disponible' :
    new Intl.DateTimeFormat('es-AR', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
};

function readOrder(key: string) {
  try {
    return safeSandboxOrder(JSON.parse(sessionStorage.getItem(key) ?? 'null'));
  } catch {
    return null;
  }
}

export default function StageLearning() {
  const { currentUser } = useAuth();
  const token = currentUser?.token;
  const accountKey = 'enp:sandbox-order:' + (currentUser?.id ?? '');
  const [dashboard, setDashboard] = useState<Dashboard>();
  const [accepted, setAccepted] = useState(false);
  const [planCode, setPlanCode] = useState('');
  const [day, setDay] = useState('');
  const [pendingOrder, setPendingOrder] = useState<SandboxOrder | null>(() => readOrder(accountKey));
  const [pending, setPending] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const inFlight = useRef(false);
  const refresh = useRef<AbortController>();
  const session = useRef(token);
  session.current = token;

  async function load(accessToken: string) {
    refresh.current?.abort();
    const controller = new AbortController();
    refresh.current = controller;
    setLoading(true);
    try {
      const data = await stageLearningRequest<Dashboard>('/dashboard', { token: accessToken, signal: controller.signal });
      if (controller.signal.aborted || session.current !== accessToken) return true;
      if (!Array.isArray(data.plans) || !Array.isArray(data.slots) || !Array.isArray(data.reservations)) {
        throw new Error('No pudimos leer los datos de tu plan.');
      }
      setDashboard(data);
      setPlanCode(previous => data.plans.some(item => item.code === previous) ? previous : data.plans[0]?.code ?? '');
      return true;
    } catch (e) {
      if (controller.signal.aborted || session.current !== accessToken) return true;
      setError(e instanceof Error ? e.message : 'No pudimos cargar tu plan.');
      return false;
    } finally {
      if (!controller.signal.aborted && session.current === accessToken) setLoading(false);
    }
  }

  useEffect(() => {
    if (!token) return;
    setDashboard(undefined);
    setAccepted(false);
    setPendingOrder(readOrder(accountKey));
    void load(token);
    return () => refresh.current?.abort();
  }, [token, accountKey]);

  function rememberOrder(order: SandboxOrder | null) {
    setPendingOrder(order);
    try {
      if (order) sessionStorage.setItem(accountKey, JSON.stringify(order));
      else sessionStorage.removeItem(accountKey);
    } catch { /* still usable while this tab is open */ }
  }

  async function mutate(action: string, work: (accessToken: string) => Promise<string>, reload = true) {
    if (!token || inFlight.current || loading) return;
    inFlight.current = true;
    setPending(action);
    setError('');
    setNotice('');
    try {
      const result = await work(token);
      if (session.current !== token) return;
      if (!reload || await load(token)) setNotice(result);
      else setNotice('La solicitud se completó, pero no pudimos actualizar el estado. Usá Actualizar para comprobarlo.');
    } catch (e) {
      if (session.current !== token) return;
      if (reload) await load(token);
      setError(e instanceof Error ? e.message : 'No pudimos completar la solicitud.');
    } finally {
      inFlight.current = false;
      setPending('');
    }
  }

  const active = dashboard?.activePlan;
  const working = loading || Boolean(pending);
  const selection = dashboard?.plans.find(item => item.code === planCode);
  const hasSlot = Boolean(active && active.remaining > 0);
  const sandboxOrder = dashboard?.sandboxEnabled ? pendingOrder : null;


  const dayKey = (iso: string) => new Date(iso).toDateString();
  const dayLabel = (iso: string) => new Intl.DateTimeFormat('es-AR', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(iso));
  const timeLabel = (iso: string) => new Intl.DateTimeFormat('es-AR', { timeStyle: 'short' }).format(new Date(iso));
  const days = Array.from(new Set(dashboard?.slots.map(slot => dayKey(slot.startsAt)) ?? []));
  const selectedDay = days.includes(day) ? day : days[0];
  const slotsForDay = dashboard?.slots.filter(slot => dayKey(slot.startsAt) === selectedDay) ?? [];

  return <main className="enp min-h-screen bg-[#f3f8f9] text-[#041f27]">
    <header className="enp-hero-bg relative overflow-hidden text-white">
      <div aria-hidden="true" className="enp-grid absolute inset-0" />
      <div className="relative mx-auto max-w-6xl px-4 pb-14 pt-8 sm:px-8 sm:pb-20">
        <Link className="inline-flex items-center gap-2 text-sm font-semibold text-cyan-100 hover:underline" to="/presentacion">
          <ArrowLeft size={17} aria-hidden="true" /> Volver a la presentación
        </Link>
        <div className="mt-8 max-w-2xl">
          <p className="font-semibold uppercase tracking-widest text-cyan-100">English New Path</p>
          <h1 className="mt-3 text-4xl font-extrabold tracking-tight sm:text-6xl">Tu plan <span className="text-amber-300">y tus clases</span></h1>
          <p className="mt-4 max-w-lg text-base leading-relaxed text-cyan-50">Elegí tu plan, confirmá el pago y reservá tus horarios desde el mismo lugar.</p>
          <p className="mt-5 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm font-semibold text-cyan-50">
            <ShieldCheck size={17} aria-hidden="true" /> Sandbox · Sin cobros ni clases reales
          </p>
        </div>
      </div>
    </header>

    <div className="relative mx-auto -mt-6 max-w-6xl space-y-5 px-4 pb-12 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-cyan-100 bg-white p-4 shadow-sm">
        <p role="status" className="text-sm text-slate-700">{pending || (loading ? 'Consultando el estado del plan…' : notice || 'Área del alumno')}</p>
        <button className={buttonStyle} type="button" disabled={working || !token}
          onClick={() => { setError(''); if (token) void load(token); }}><RefreshCw size={15} aria-hidden="true" /> Actualizar</button>
      </div>
      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">{error}</p>}
      {dashboard && <>
        <section aria-label="Tu plan" className={cardStyle}>
          <div className="flex items-start gap-3">
            <div className={iconStyle}><Layers3 size={22} aria-hidden="true" /></div>
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-teal-800">01 · Plan</p>
              <h2 className="text-2xl font-bold">{active ? 'Tu plan está activo' : 'Elegí tu plan'}</h2>
              <p className="mt-1 text-sm text-slate-600">{active ? 'Ya podés elegir un horario con tu saldo.' : 'Compará las opciones por cantidad de clases y precio.'}</p>
            </div>
          </div>
          {active && <div className="grid gap-3 rounded-2xl bg-teal-50 p-5 sm:grid-cols-2">
            <p className="text-sm font-medium text-teal-900"><strong className="mr-2 text-3xl">{active.remaining}</strong>{active.remaining === 1 ? 'clase disponible' : 'clases disponibles'}</p>
            <p className="self-center text-sm text-teal-900 sm:text-right">Vence {formatDate(active.expiresAt)}</p>
          </div>}
          {!active && !sandboxOrder && <div className="space-y-5">
            <fieldset>
              <legend className="sr-only">Elegí un plan</legend>
              {!dashboard.plans.length && <p className="text-sm text-slate-600">No hay planes disponibles.</p>}
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {dashboard.plans.map(plan => <label key={plan.code} className="group relative block">
                  <input type="radio" name="plan" value={plan.code} checked={planCode === plan.code} disabled={working}
                    onChange={() => { setPlanCode(plan.code); setAccepted(false); }} className="peer sr-only" />
                  <span className="block h-full rounded-2xl border border-slate-200 p-3.5 transition group-hover:border-teal-400 peer-checked:border-teal-700 peer-checked:bg-teal-50 peer-focus-visible:ring-2 peer-focus-visible:ring-teal-700 peer-disabled:opacity-60 sm:p-5">
                    <span className="flex min-h-5 items-center justify-between gap-1 text-xs font-semibold text-teal-800">
                      {plan.days} días {planCode === plan.code && <CheckCircle2 size={17} aria-hidden="true" />}
                    </span>
                    <span className="mt-1 block text-lg font-bold sm:text-2xl">{plan.classes} clases</span>
                    <strong className="mt-3 block text-sm text-teal-900">{plan.currency} {plan.amount}</strong>
                  </span>
                </label>)}
              </div>
            </fieldset>
            <div className="rounded-2xl border border-amber-100 bg-amber-50/70 p-4 sm:p-5">
              <label className="flex cursor-pointer items-start gap-3 text-sm font-medium leading-relaxed">
                <input type="checkbox" className="mt-0.5 h-4 w-4 accent-teal-700" disabled={working} checked={accepted}
                  onChange={event => setAccepted(event.target.checked)} />
                Acepto que el plan y las reservas son ficticios y no otorgan clases reales.
              </label>
              <div className="mt-4 flex flex-wrap gap-2">
                {dashboard.sandboxEnabled && <button type="button" className={primaryStyle}
                  disabled={working || !accepted || !selection} onClick={() => void mutate('Preparando orden Sandbox…', async accessToken => {
                    const order = safeSandboxOrder(await stageLearningRequest('/paypal/orders', {
                      token: accessToken, body: { planCode, acceptTerms: true },
                    }));
                    if (!order) throw new Error('PayPal no devolvió un enlace válido de Sandbox.');
                    rememberOrder(order);
                    return 'Orden creada. Abrí PayPal Sandbox y aprobala con un comprador ficticio.';
                  }, false)}><CreditCard size={17} aria-hidden="true" /> Pagar con PayPal Sandbox</button>}
                <button type="button" className={buttonStyle} disabled={working || !accepted || !selection} onClick={() =>
                  void mutate('Activando el plan simulado…', async accessToken => {
                    await stageLearningRequest('/demo-activate', { token: accessToken, body: { planCode, acceptTerms: true } });
                    setAccepted(false);
                    return 'Activaste el plan simulado. No se registró ningún pago.';
                  })}>Activar demo sin pagar</button>
              </div>
            </div>
          </div>}
          {sandboxOrder && <div className="space-y-3 rounded-2xl border border-teal-100 bg-teal-50 p-4 text-sm text-teal-950 sm:p-5">
            <p>Aprobá el pago con un comprador ficticio en PayPal Sandbox. Volvé a esta pestaña y confirmalo para acreditar el plan.</p>
            <div className="flex flex-wrap items-center gap-3">
              <a className={primaryStyle} target="_blank" rel="noopener noreferrer"
                referrerPolicy="no-referrer" href={sandboxOrder.approvalUrl}>Abrir PayPal Sandbox <ArrowUpRight size={17} aria-hidden="true" /></a>
              <button type="button" className={buttonStyle} disabled={working} onClick={() =>
                void mutate('Verificando el pago en Sandbox…', async accessToken => {
                  const result = await stageLearningRequest<{ ok: boolean }>('/paypal/orders/' + encodeURIComponent(sandboxOrder.orderId) + '/capture', {
                    token: accessToken, post: true, body: {},
                  });
                  if (!result.ok) throw new Error('El pago todavía no se confirmó en Sandbox.');
                  rememberOrder(null);
                  setAccepted(false);
                  return 'El servidor confirmó el pago en Sandbox. No se cobró dinero real.';
                })}>Confirmar pago</button>
            </div>
          </div>}
        </section>

        <div className="grid items-start gap-5 lg:grid-cols-3">
          <section aria-label="Horarios disponibles" className={cardStyle + ' lg:col-span-2'}>
            <div className="flex items-start gap-3">
              <div className={iconStyle}><CalendarDays size={22} aria-hidden="true" /></div>
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-teal-800">02 · Agenda</p>
                <h2 className="text-2xl font-bold">Elegí un horario</h2>
                <p className="mt-1 text-sm text-slate-600">Los horarios se muestran en la hora local de tu dispositivo.</p>
              </div>
            </div>
            {!hasSlot && <p className="rounded-xl bg-slate-100 p-3 text-sm text-slate-700">Activá un plan con saldo para reservar.</p>}
            {!days.length ? <p className="text-sm text-slate-600">No hay horarios disponibles.</p> : <>
              <fieldset>
                <legend className="mb-2 text-sm font-semibold">Elegí un día</legend>
                <div className="flex gap-2 overflow-x-auto py-1 pl-0.5 pr-2">
                  {days.map(key => {
                    const slot = dashboard.slots.find(item => dayKey(item.startsAt) === key);
                    if (!slot) return null;
                    const date = new Date(slot.startsAt);
                    return <label key={key} className="group relative shrink-0">
                      <input type="radio" name="class-day" checked={key === selectedDay} onChange={() => setDay(key)}
                        aria-label={dayLabel(slot.startsAt)} className="peer sr-only" />
                      <span aria-hidden="true" className="block min-w-[4.25rem] cursor-pointer rounded-xl border border-slate-200 px-3 py-2 text-center group-hover:border-teal-500 peer-checked:border-teal-700 peer-checked:bg-teal-50 peer-focus-visible:ring-2 peer-focus-visible:ring-teal-700">
                        <span className="block text-xs font-semibold text-teal-800">{new Intl.DateTimeFormat('es-AR', { weekday: 'short' }).format(date)}</span>
                        <strong className="block text-lg">{date.getDate()}</strong>
                        <span className="block text-[11px] text-slate-500">{new Intl.DateTimeFormat('es-AR', { month: 'short' }).format(date)}</span>
                      </span>
                    </label>;
                  })}
                </div>
              </fieldset>
              <ul className="grid gap-2 sm:grid-cols-2" aria-label="Horarios del día elegido">
                {slotsForDay.map(slot => <li key={slot.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3">
                  <span className="inline-flex items-center gap-2 font-semibold"><Clock3 size={16} className="text-teal-700" aria-hidden="true" /> {timeLabel(slot.startsAt)}</span>
                  <button type="button" className={buttonStyle} disabled={!hasSlot || !slot.available || working}
                    aria-label={slot.available ? 'Reservar ' + formatDate(slot.startsAt) : undefined}
                    onClick={() => void mutate('Guardando reserva…', async accessToken => {
                      await stageLearningRequest('/reservations', { token: accessToken, body: { slotId: slot.id } });
                      return 'Reserva guardada.';
                    })}>{slot.available ? 'Reservar' : 'No disponible'}</button>
                </li>)}
              </ul>
            </>}
          </section>
          <section aria-label="Mis reservas" className={cardStyle}>
            <div className="flex items-start gap-3">
              <div className={iconStyle}><CheckCircle2 size={22} aria-hidden="true" /></div>
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-teal-800">03 · Confirmación</p>
                <h2 className="text-2xl font-bold">Mis reservas</h2>
              </div>
            </div>
            {!dashboard.reservations.length ? <p className="rounded-xl bg-slate-100 p-4 text-sm text-slate-600">Tus horarios confirmados van a aparecer acá.</p> :
              <ul className="space-y-2">
                {dashboard.reservations.map(reservation => <li key={reservation.id} className="rounded-xl border border-teal-100 bg-teal-50 p-3 text-sm font-medium text-teal-950">{formatDate(reservation.startsAt)}</li>)}
              </ul>}
          </section>
        </div>
      </>}
    </div>
  </main>;
}

