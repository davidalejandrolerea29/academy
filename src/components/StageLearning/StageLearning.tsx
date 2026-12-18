import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { Dashboard, safeSandboxOrder, SandboxOrder, stageLearningRequest } from '../../services/stageLearning';

const buttonStyle = 'rounded-lg border border-orange-700 px-3 py-2 text-sm font-semibold text-orange-800 hover:bg-orange-50 disabled:cursor-not-allowed disabled:opacity-50';
const cardStyle = 'space-y-4 rounded-xl border border-slate-200 bg-white p-4 sm:p-6';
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
      setError(e instanceof Error ? e.message : 'No pudimos cargar tu plan de prueba.');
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

  return <main className="mx-auto min-h-screen max-w-4xl space-y-5 p-4 text-slate-900 sm:p-8">
    <header className="space-y-2">
      <Link className="text-sm font-semibold text-orange-700 underline" to="/rooms">Volver al portal</Link>
      <p className="text-sm font-semibold text-orange-700">English New Path · Entorno de pruebas</p>
      <h1 className="text-2xl font-bold sm:text-3xl">Plan y reservas de prueba</h1>
      <p className="text-sm text-slate-600">Planes, horarios y datos ficticios. No reserva clases reales ni hace cobros reales.</p>
    </header>
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-900">{error}</p>}
    <div className="flex flex-wrap items-center gap-3">
      <button className={buttonStyle} type="button" disabled={working || !token}
        onClick={() => { setError(''); if (token) void load(token); }}>Actualizar</button>
      <p role="status" className="text-sm">{pending || (loading ? 'Consultando el estado del plan…' : notice)}</p>
    </div>
    {dashboard && <>
      <section aria-label="Tu plan" className={cardStyle}>
        <h2 className="text-xl font-semibold">Tu plan</h2>
        {active ? <>
          <p className="font-medium">{dashboard.plans.find(plan => plan.code === active.code)?.classes ?? ''} clases por plan</p>
          <p>{active.remaining} {active.remaining === 1 ? 'clase disponible' : 'clases disponibles'} · Vence {formatDate(active.expiresAt)}</p>
        </> : <p className="text-slate-600">Todavía no tenés un plan activo.</p>}
        {!active && !sandboxOrder && <div className="space-y-3">
          <label className="block text-sm font-semibold" htmlFor="stage-plan">Elegí un plan</label>
          <select id="stage-plan" className="w-full rounded-lg border border-slate-300 bg-white p-2.5 sm:w-auto"
            value={planCode} disabled={working} onChange={event => { setPlanCode(event.target.value); setAccepted(false); }}>
            {!dashboard.plans.length && <option value="">No hay planes disponibles</option>}
            {dashboard.plans.map(plan => <option key={plan.code} value={plan.code}>{plan.classes} clases · {plan.days} días</option>)}
          </select>
          {selection && <p className="text-sm text-slate-600">Precio de referencia para pruebas: {selection.currency} {selection.amount}.</p>}
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1" disabled={working} checked={accepted}
              onChange={event => setAccepted(event.target.checked)} />
            Acepto que este plan y sus reservas son ficticios y no otorgan clases reales.
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={buttonStyle} disabled={working || !accepted || !selection} onClick={() =>
              void mutate('Activando el plan simulado…', async accessToken => {
                await stageLearningRequest('/demo-activate', { token: accessToken, body: { planCode, acceptTerms: true } });
                setAccepted(false);
                return 'Activaste el plan simulado. No se registró ningún pago.';
              })}>Activar demo sin pagar</button>
            {dashboard.sandboxEnabled && <button type="button" className={buttonStyle}
              disabled={working || !accepted || !selection} onClick={() => void mutate('Preparando orden Sandbox…', async accessToken => {
                const order = safeSandboxOrder(await stageLearningRequest('/paypal/orders', {
                  token: accessToken, body: { planCode, acceptTerms: true },
                }));
                if (!order) throw new Error('PayPal no devolvió un enlace válido de Sandbox.');
                rememberOrder(order);
                return 'Orden de prueba creada. Abrí PayPal Sandbox y aprobala con un comprador ficticio.';
              }, false)}>Crear orden en PayPal Sandbox</button>}
          </div>
        </div>}
        {sandboxOrder && <div className="space-y-3 rounded-lg bg-blue-50 p-3 text-sm">
          <p>Aprobá la orden con un comprador ficticio en la otra pestaña. Volvé acá y confirmá el pago de prueba para acreditar el plan.</p>
          <div className="flex flex-wrap items-center gap-3">
            <a className="font-semibold text-blue-800 underline" target="_blank" rel="noopener noreferrer"
              referrerPolicy="no-referrer" href={sandboxOrder.approvalUrl}>Abrir PayPal Sandbox</a>
            <button type="button" className={buttonStyle} disabled={working} onClick={() =>
              void mutate('Verificando el pago en Sandbox…', async accessToken => {
                const result = await stageLearningRequest<{ ok: boolean }>('/paypal/orders/' + encodeURIComponent(sandboxOrder.orderId) + '/capture', {
                  token: accessToken, post: true, body: {},
                });
                if (!result.ok) throw new Error('El pago todavía no se confirmó en Sandbox.');
                rememberOrder(null);
                setAccepted(false);
                return 'El servidor confirmó el pago en Sandbox. No se cobró dinero real.';
              })}>Confirmar pago de prueba</button>
          </div>
        </div>}
      </section>
      <section aria-label="Horarios disponibles" className={cardStyle}>
        <h2 className="text-xl font-semibold">Horarios de prueba</h2>
        <p className="text-sm text-slate-600">Las fechas se muestran en la hora local de este dispositivo.</p>
        {!hasSlot && <p className="text-sm text-slate-600">Necesitás un plan con clases disponibles para reservar.</p>}
        {!dashboard.slots.length ? <p>No hay horarios de prueba disponibles.</p> :
          <ul className="divide-y divide-slate-200">
            {dashboard.slots.map(slot => <li key={slot.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <span>{formatDate(slot.startsAt)}</span>
              <button type="button" className={buttonStyle} disabled={!hasSlot || !slot.available || working}
                aria-label={slot.available ? 'Reservar ' + formatDate(slot.startsAt) : undefined}
                onClick={() => void mutate('Guardando reserva…', async accessToken => {
                  await stageLearningRequest('/reservations', { token: accessToken, body: { slotId: slot.id } });
                  return 'Reserva de prueba guardada.';
                })}>{slot.available ? 'Reservar' : 'No disponible'}</button>
            </li>)}
          </ul>}
      </section>
      <section aria-label="Mis reservas" className={cardStyle}>
        <h2 className="text-xl font-semibold">Mis reservas</h2>
        {!dashboard.reservations.length ? <p>Todavía no tenés reservas de prueba.</p> :
          <ul className="list-disc space-y-1 pl-6">
            {dashboard.reservations.map(reservation => <li key={reservation.id}>{formatDate(reservation.startsAt)}</li>)}
          </ul>}
      </section>
    </>}
  </main>;
}
