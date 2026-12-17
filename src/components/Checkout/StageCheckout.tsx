import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';

const scenarios = {
  pending: 'Pago pendiente',
  confirmed: 'Confirmación simulada',
  cancelled: 'Pago cancelado',
} as const;
type Scenario = keyof typeof scenarios;
type Offer = { id: string; label: string; amount: string; currency: string; termsVersion: string; terms: string };

export default function StageCheckout() {
  const { currentUser } = useAuth();
  const token = currentUser?.token;
  const [offer, setOffer] = useState<Offer>();
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<Scenario>();
  const [error, setError] = useState('');
  const root = '/api/v1/stage-checkout';

  useEffect(() => {
    if (!token) { setError('La sesión no está disponible. Volvé a ingresar al portal.'); return; }
    const controller = new AbortController();
    fetch(root + '/offer', { headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' },
      signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (data.mode !== 'simulation' || !data.offer) throw new Error();
        setOffer(data.offer);
      })
      .catch(() => { if (!controller.signal.aborted) setError('No se pudo cargar el plan de prueba.'); });
    return () => controller.abort();
  }, [token]);

  async function simulate(scenario: Scenario) {
    if (!offer || !token || !accepted || busy) return;
    setBusy(true); setError(''); setOutcome(undefined);
    try {
      const response = await fetch(root + '/simulate', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + token, Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ offer: offer.id, termsVersion: offer.termsVersion, accepted, scenario }),
      });
      const data = await response.json();
      if (!response.ok || data.mode !== 'simulation' || data.status !== scenario) throw new Error();
      setOutcome(scenario);
    } catch {
      setError('No se pudo completar la simulación. Intentá de nuevo.');
    } finally {
      setBusy(false);
    }
  }

  return <main className="mx-auto mt-12 max-w-xl space-y-5 p-6">
    <Link className="underline" to="/rooms">Volver al portal</Link>
    <h1 className="text-2xl font-bold">Checkout de PayPal · Prueba</h1>
    <p>Simulación interna. No contacta a PayPal, no cobra ni acredita clases.</p>
    {error && <p role="alert">{error}</p>}
    {!offer && !error && <p role="status">Cargando plan ficticio…</p>}
    {offer && <>
      <h2 className="text-xl font-semibold">{offer.label}</h2>
      <p>{offer.currency} {offer.amount} de prueba</p>
      <label className="flex items-start gap-2">
        <input type="checkbox" checked={accepted} disabled={busy} onChange={event => {setAccepted(event.target.checked); setOutcome(undefined);}} />
        {offer.terms}
      </label>
      <div className="flex flex-wrap gap-2">
        {(Object.keys(scenarios) as Scenario[]).map(key => <button key={key} type="button"
          className="rounded border px-3 py-2 disabled:opacity-50" disabled={!accepted || busy}
          onClick={() => void simulate(key)}>{'Simular: ' + scenarios[key]}</button>)}
      </div>
      <p aria-live="polite">{busy ? 'Procesando simulación…' : outcome ? scenarios[outcome] : ''}</p>
    </>}
  </main>;
}
