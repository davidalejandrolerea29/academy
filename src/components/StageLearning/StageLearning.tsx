import { ArrowLeft, ArrowUpRight, CheckCircle2, CreditCard, Layers3, RefreshCw, ShieldCheck } from 'lucide-react';
import '../Landing/landing.css';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { Dashboard, safeSandboxOrder, SandboxOrder, StageLearningError, stageLearningRequest, recurringStageUi, safeSandboxSubscriptionLink, isStageAccess, type StageAccess, type StageSubscriptionStatus } from '../../services/stageLearning';
import { Link } from 'react-router-dom';
import InterviewCalendar, { interviewDate, interviewHours, interviewTimezone } from './InterviewCalendar';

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
  const [access, setAccess] = useState<StageAccess>();
  const [monthly, setMonthly] = useState<StageSubscriptionStatus>();
  const [newApprovalUrl, setNewApprovalUrl] = useState<string | null>(null);
  const [accepted, setAccepted] = useState(false);
  const [planCode, setPlanCode] = useState('');
  const [showPayment, setShowPayment] = useState(false);
  const [pendingOrder, setPendingOrder] = useState<SandboxOrder | null>(() => readOrder(accountKey));
  const [pending, setPending] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const inFlight = useRef(false);
  const refresh = useRef<AbortController>();
  const session = useRef(token);
  session.current = token;

  async function load(accessToken: string, quiet = false) {
    refresh.current?.abort();
    const controller = new AbortController();
    refresh.current = controller;
    if (!quiet) setLoading(true);
    try {
      const options = { token: accessToken, signal: controller.signal };
      const [data, eligibility, subscriptions] = await Promise.all([
        stageLearningRequest<Dashboard>('/dashboard?booking=interview', options),
        recurringStageUi ? stageLearningRequest<unknown>('/access', options) : Promise.resolve(undefined),
        recurringStageUi ? stageLearningRequest<StageSubscriptionStatus>('/subscriptions/status', options) : Promise.resolve(undefined),
      ]);
      if (controller.signal.aborted || session.current !== accessToken) return true;
      if (!Array.isArray(data.plans) || !Array.isArray(data.slots) || !Array.isArray(data.reservations)) {
        throw new Error('No pudimos leer los datos de tu plan.');
      }
      if (recurringStageUi) {
        if (!isStageAccess(eligibility) || typeof subscriptions?.enabled !== 'boolean' ||
            (subscriptions.subscription !== null && (!subscriptions.subscription || typeof subscriptions.subscription.checkoutPending !== 'boolean'))) {
          throw new Error('No pudimos verificar la modalidad de pago. Actualizá para reintentar.');
        }
        setAccess(eligibility);
        setMonthly(subscriptions);
        setNewApprovalUrl(null);
      }
      setDashboard(data);
      if (data.activePlan && (!recurringStageUi || (isStageAccess(eligibility) && eligibility.status === 'active' && !eligibility.needsPayment))) {
        rememberOrder(null);
        setAccepted(false);
      }
      setPlanCode(previous => data.plans.some(item => item.code === previous) ? previous : data.plans[0]?.code ?? '');
      return true;
    } catch (e) {
      if (controller.signal.aborted || session.current !== accessToken) return true;
      if (recurringStageUi) { setDashboard(undefined); setAccess(undefined); setMonthly(undefined); setNewApprovalUrl(null); }
      setError(e instanceof Error ? e.message : 'No pudimos cargar tu plan.');
      return false;
    } finally {
      if (!controller.signal.aborted && session.current === accessToken) setLoading(false);
    }
  }

  useEffect(() => {
    if (!token) return;
    setDashboard(undefined);
    setAccess(undefined);
    setMonthly(undefined);
    setNewApprovalUrl(null);
    setAccepted(false);
    setPendingOrder(readOrder(accountKey));
    setShowPayment(false);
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
      if (session.current !== token) return;
      setError(e instanceof Error ? e.message : 'No pudimos completar la solicitud.');
    } finally {
      inFlight.current = false;
      setPending('');
    }
  }

  const active = !recurringStageUi || (access?.status === 'active' && !access.needsPayment) ? dashboard?.activePlan : null;
  const requiresRenewal = recurringStageUi && access?.status === 'overdue';
  const useMonthly = recurringStageUi && monthly?.enabled === true;
  const approvalLink = useMonthly ? newApprovalUrl ?? safeSandboxSubscriptionLink(monthly?.subscription?.approvalUrl) : null;
  const subscription = useMonthly ? monthly?.subscription : null;
  const providerStatus = typeof subscription?.providerStatus === 'string' ? subscription.providerStatus.toUpperCase() : undefined;
  const waitingForProvider = Boolean(newApprovalUrl || subscription?.checkoutPending ||
    (providerStatus && ['APPROVAL_PENDING','APPROVED','ACTIVE'].includes(providerStatus)));
  const singleChargeAllowed = !recurringStageUi || monthly?.enabled === false;
  const working = loading || Boolean(pending);
  const selection = dashboard?.plans.find(item => item.code === planCode);
  const sandboxOrder = singleChargeAllowed && dashboard?.sandboxEnabled ? pendingOrder : null;
  const interview = dashboard?.bookingKind === 'interview'
    ? dashboard.interview ?? dashboard.reservations[0] : null;
  const step = !dashboard ? null : interview && (!recurringStageUi || active) ? 'done' : active ? 'booking' : sandboxOrder || showPayment || waitingForProvider ? 'payment' : 'plan';
  const canJoinPortal = recurringStageUi && Boolean(active);

  useEffect(() => {
    if (!token || !useMonthly || !waitingForProvider || active) return;
    // The checkout tab never confirms a payment itself. Refresh the verified
    // status for a bounded period after returning from PayPal.
    const accessToken = token;
    let attempts = 0;
    let running = false;
    function check() {
      if (document.visibilityState !== 'visible' || running || inFlight.current || attempts >= 6) return;
      running = true;
      attempts++;
      void load(accessToken, true).finally(() => { running = false; });
    }
    const interval = window.setInterval(check, 12000);
    window.addEventListener('focus', check);
    return () => { clearInterval(interval); window.removeEventListener('focus', check); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, useMonthly, waitingForProvider, Boolean(active)]);

  function refreshStatus() {
    setError('');
    setNotice('');
    if (token) void load(token);
  }

  return <main className="enp min-h-screen bg-[#f3f8f9] text-[#041f27]">
    <header className="enp-hero-bg relative overflow-hidden text-white">
      <div aria-hidden="true" className="enp-grid absolute inset-0" />
      <div className="relative mx-auto max-w-6xl px-4 pb-14 pt-8 sm:px-8 sm:pb-20">
        <Link className="inline-flex items-center gap-2 text-sm font-semibold text-cyan-100 hover:underline" to="/presentacion">
          <ArrowLeft size={17} aria-hidden="true" /> Volver a la presentación
        </Link>
        <div className="mt-8 max-w-2xl">
          <p className="font-semibold uppercase tracking-widest text-cyan-100">English New Path</p>
          <h1 className="mt-3 text-4xl font-extrabold tracking-tight sm:text-6xl">Tu primer paso <span className="text-amber-300">en English New Path</span></h1>
          <p className="mt-4 max-w-lg text-base leading-relaxed text-cyan-50">Elegí tu plan, confirmá el pago y agendá tu entrevista inicial.</p>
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
          onClick={refreshStatus}><RefreshCw size={15} aria-hidden="true" /> Actualizar</button>
      </div>
      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">{error}</p>}
      {requiresRenewal && <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">Tu período anterior venció. Para volver al portal necesitamos confirmar el próximo pago.</p>}
      {canJoinPortal && <div className="rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-950">
        <p className="font-semibold">Tenés acceso al portal.</p>
        {subscription?.nextBillingAt && <p>Próximo cobro estimado en Sandbox: {formatDate(subscription.nextBillingAt)}</p>}
        <Link to="/rooms" className="mt-2 inline-flex font-bold underline">Ir al portal del alumno</Link>
      </div>}
      {step && <nav aria-label="Etapas de inscripción" className="rounded-2xl border border-cyan-100 bg-white p-3 shadow-sm sm:p-4">
        <ol className="grid grid-cols-3 gap-2 text-xs font-bold sm:text-sm">
          {([{ id: 'plan', label: 'Plan' }, { id: 'payment', label: 'Pago' }, { id: 'booking', label: 'Entrevista' }] as const).map(({ id, label }, index) => {
            const current = id === step || (id === 'booking' && step === 'done');
            const complete = step === 'done' || (id === 'plan' && step !== 'plan') || (id === 'payment' && step === 'booking');
            return <li key={id} aria-current={current ? 'step' : undefined}
              className={'flex min-w-0 items-center gap-1.5 rounded-xl px-2 py-2 sm:gap-2.5 sm:px-3 ' + (current ? 'bg-teal-900 text-white' : complete ? 'bg-teal-50 text-teal-900' : 'bg-slate-50 text-slate-600')}>
              {complete && !current ? <CheckCircle2 size={16} aria-hidden="true" className="shrink-0" /> : <span aria-hidden="true">{index + 1}.</span>}
              {label}
            </li>;
          })}
        </ol>
      </nav>}
      {dashboard && <>
        {step === 'plan' && <section aria-label="Elegí un plan" className={cardStyle}>
          <div className="flex items-start gap-3">
            <div className={iconStyle}><Layers3 size={22} aria-hidden="true" /></div>
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-teal-800">01 · Plan</p>
              <h2 className="text-2xl font-bold">Elegí tu plan</h2>
              <p className="mt-1 text-sm text-slate-600">Compará las opciones por cantidad de clases y precio.</p>
            </div>
          </div>
            <fieldset>
              <legend className="sr-only">Elegí un plan</legend>
              {!dashboard.plans.length && <p className="text-sm text-slate-600">No hay planes disponibles.</p>}
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {dashboard.plans.map(plan => <label key={plan.code} className="group relative block">
                  <input type="radio" name="plan" value={plan.code} checked={planCode === plan.code} disabled={working}
                    onChange={() => { setPlanCode(plan.code); setAccepted(false); }} className="peer sr-only" />
                  <span className="block h-full rounded-2xl border border-slate-200 p-3.5 transition group-hover:border-teal-400 peer-checked:border-teal-700 peer-checked:bg-teal-50 peer-focus-visible:ring-2 peer-focus-visible:ring-teal-700 peer-disabled:opacity-60 sm:p-5">
                    <span className="flex min-h-5 items-center justify-between gap-1 text-xs font-semibold text-teal-800">
                      {useMonthly ? 'Por mes' : plan.days + ' días'} {planCode === plan.code && <CheckCircle2 size={17} aria-hidden="true" />}
                    </span>
                    <span className="mt-1 block text-lg font-bold sm:text-2xl">{plan.classes} clases</span>
                    <strong className="mt-3 block text-sm text-teal-900">{plan.currency} {plan.amount}{useMonthly ? ' / mes' : ''}</strong>
                  </span>
                </label>)}
              </div>
            </fieldset>
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4">
            <p className="text-sm text-slate-700">{selection ? 'Seleccionaste ' + selection.classes + ' clases · ' + selection.currency + ' ' + selection.amount : 'Seleccioná un plan para continuar.'}</p>
            <button type="button" className={primaryStyle} disabled={working || !selection}
              onClick={() => { setShowPayment(true); setError(''); setNotice(''); }}>
              Continuar al pago <ArrowUpRight size={16} aria-hidden="true" />
            </button>
          </div>
        </section>}

        {step === 'payment' && <section aria-label="Resumen y pago" className={cardStyle}>
          <div className="flex items-start gap-3">
            <div className={iconStyle}><CreditCard size={22} aria-hidden="true" /></div>
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-teal-800">02 · Pago</p>
              <h2 className="text-2xl font-bold">{useMonthly ? (waitingForProvider ? 'Estado de tu suscripción' : 'Revisá tu suscripción mensual') : (sandboxOrder ? 'Completá tu pago' : 'Revisá tu compra')}</h2>
              <p className="mt-1 text-sm text-slate-600">La agenda de entrevistas se habilita cuando confirmemos el pago.</p>
            </div>
          </div>
          {selection && ((!sandboxOrder && !waitingForProvider) || showPayment) && <dl className="grid gap-3 rounded-2xl border border-teal-100 bg-teal-50 p-5 sm:grid-cols-2">
            <div><dt className="text-sm text-teal-800">Plan seleccionado</dt><dd className="mt-1 text-xl font-bold">{selection.classes} clases · {useMonthly ? 'mensual' : selection.days + ' días'}</dd></div>
            <div className="sm:text-right"><dt className="text-sm text-teal-800">{useMonthly ? 'Importe por mes en Sandbox' : 'Total en Sandbox'}</dt><dd className="mt-1 text-xl font-bold">{selection.currency} {selection.amount}</dd></div>
          </dl>}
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
                  return 'El servidor confirmó el pago en Sandbox. No se cobró dinero real.';
                })}>Confirmar pago</button>
            </div>
          </div>}
          {useMonthly && waitingForProvider && <div className="space-y-3 rounded-2xl border border-teal-100 bg-teal-50 p-4 text-sm text-teal-950">
            <p>{approvalLink ? 'Completá la aprobación con un comprador ficticio. Aprobar en PayPal no habilita el plan: falta confirmar el primer cobro.' : 'Todavía no hay un cobro confirmado para tu plan. Aprobación y pago no son lo mismo.'}</p>
            <div className="flex flex-wrap gap-3">
              {approvalLink && <a className={primaryStyle} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" href={approvalLink}>Abrir PayPal Sandbox <ArrowUpRight size={17} aria-hidden="true" /></a>}
              <button type="button" className={buttonStyle} disabled={working} onClick={refreshStatus}>Consultar estado del pago</button>
            </div>
          </div>}
          {useMonthly && !waitingForProvider && <>
            <p className="rounded-xl bg-teal-50 p-4 text-sm text-teal-950">El período mensual empieza con el primer cobro confirmado. Los siguientes se renuevan en PayPal Sandbox. No se mueve dinero real.</p>
            <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-slate-50 p-4 text-sm font-medium">
              <input type="checkbox" className="mt-0.5 h-4 w-4 accent-teal-700" checked={accepted} disabled={working}
                onChange={event => setAccepted(event.target.checked)} />
              Acepto la suscripción mensual recurrente del plan elegido en Sandbox.
            </label>
            <div className="flex flex-wrap justify-between gap-3 border-t border-slate-100 pt-4">
              <button type="button" className={buttonStyle} disabled={working} onClick={() => {
                setShowPayment(false); setAccepted(false); setError(''); setNotice('');
              }}><ArrowLeft size={16} aria-hidden="true" /> Volver a los planes</button>
              <button type="button" className={primaryStyle} disabled={working || !accepted || !selection}
                onClick={() => void mutate('Preparando suscripción mensual…', async accessToken => {
                  const result = await stageLearningRequest<{ subscriptionId: string; approvalUrl: string }>('/subscriptions', {
                    token: accessToken, body: {planCode, acceptTerms:true},
                  });
                  const url = safeSandboxSubscriptionLink(result.approvalUrl);
                  if (typeof result.subscriptionId !== 'string' || !/^I-[A-Z0-9]{1,64}$/i.test(result.subscriptionId) || !url) throw new Error('PayPal no devolvió un enlace válido de Sandbox.');
                  setNewApprovalUrl(url);
                  return 'Suscripción creada. Abrí PayPal Sandbox para continuar.';
                }, false)}><CreditCard size={17} aria-hidden="true" /> Suscribirme con PayPal Sandbox</button>
            </div>
          </>}
          {singleChargeAllowed && !sandboxOrder && <>
            <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-slate-50 p-4 text-sm font-medium leading-relaxed">
              <input type="checkbox" className="mt-0.5 h-4 w-4 accent-teal-700" disabled={working} checked={accepted}
                onChange={event => setAccepted(event.target.checked)} />
              Acepto que el plan y la entrevista son ficticios y no otorgan clases reales.
            </label>
            {!dashboard.sandboxEnabled && <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-950">PayPal Sandbox no está disponible en este momento.</p>}
            <div className="flex flex-wrap justify-between gap-3 border-t border-slate-100 pt-4">
              <button type="button" className={buttonStyle} disabled={working} onClick={() => {
                setShowPayment(false); setAccepted(false); setError(''); setNotice('');
              }}><ArrowLeft size={16} aria-hidden="true" /> Volver a los planes</button>
                {dashboard.sandboxEnabled && <button type="button" className={primaryStyle}
                  disabled={working || !accepted || !selection} onClick={() => void mutate('Preparando orden Sandbox…', async accessToken => {
                    const order = safeSandboxOrder(await stageLearningRequest('/paypal/orders', {
                      token: accessToken, body: { planCode, acceptTerms: true },
                    }));
                    if (!order) throw new Error('PayPal no devolvió un enlace válido de Sandbox.');
                    rememberOrder(order);
                    return 'Orden creada. Abrí PayPal Sandbox y aprobala con un comprador ficticio.';
                  }, false)}><CreditCard size={17} aria-hidden="true" /> Pagar con PayPal Sandbox</button>}
            </div>
          </>}
        </section>}

        {step === 'done' && interview && <section aria-label="Entrevista confirmada" className={cardStyle + ' text-center'}>
          <div className={iconStyle + ' mx-auto h-14 w-14'}><CheckCircle2 size={30} aria-hidden="true" /></div>
          <h2 className="text-3xl font-extrabold">Entrevista confirmada</h2>
          <p className="text-slate-700"><span className="capitalize">{interviewDate(interview.startsAt)}</span><br />{interviewHours(interview.startsAt, interview.endsAt)} · {interviewTimezone}</p>
          <p className="rounded-2xl bg-teal-50 p-4 font-semibold text-teal-950">
            La entrevista no descuenta clases.{active ? ' Saldo: ' + active.remaining + (active.remaining === 1 ? ' clase disponible.' : ' clases disponibles.') : ''}
          </p>
          <Link to={'/entrevista/' + interview.id} className={primaryStyle}>Ir al aula de mi entrevista</Link>
          <p className="text-sm text-slate-600">Durante la entrevista coordinamos por separado el inicio de tus clases.</p>
        </section>}
        {step === 'booking' && active && <>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-teal-100 bg-teal-50 p-4 text-sm text-teal-950">
            <strong>Plan activo · {active.remaining} {active.remaining === 1 ? 'clase disponible' : 'clases disponibles'}</strong>
            <span>Vence {formatDate(active.expiresAt)}</span>
          </div>
          {dashboard.bookingKind === 'interview' ? <InterviewCalendar slots={dashboard.slots} busy={working}
            onConfirm={slot => void mutate('Confirmando entrevista…', async accessToken => {
              try {
                await stageLearningRequest('/reservations?booking=interview', { token: accessToken, body: { slotId: slot.id } });
              } catch (failure) {
                if (failure instanceof StageLearningError && failure.status === 409 && (!failure.code || ['slot_taken', 'slot_past'].includes(failure.code))) {
                  setDashboard(previous => previous ? {
                    ...previous,
                    slots: previous.slots.map(item => item.id === slot.id ? { ...item, available: false } : item),
                  } : previous);
                  throw new Error('Ese horario ya no está disponible. Elegí otro horario actualizado.');
                }
                throw failure;
              }
              return 'Entrevista confirmada. Tu saldo no cambió.';
            })} />
           : <p role="status" className={cardStyle}>No pudimos consultar la agenda de entrevistas. Volvé a actualizar.</p>}
        </>}
      </>}
    </div>
  </main>;
}
