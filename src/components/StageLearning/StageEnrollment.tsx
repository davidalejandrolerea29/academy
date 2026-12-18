import { FormEvent, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { stageLearningRequest } from '../../services/stageLearning';

const fieldClass = 'block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-slate-900';

export default function StageEnrollment() {
  const { currentUser, loading } = useAuth();
  const navigate = useNavigate();
  const submitting = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (loading) return <p className="p-6" role="status">Cargando sesión…</p>;
  if (currentUser) return <Navigate replace to={currentUser.role?.description === 'Student' ? '/plan-de-prueba' : '/rooms'} />;

  async function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const data = new FormData(event.currentTarget);
    const name = String(data.get('name') ?? '').trim();
    const email = String(data.get('email') ?? '').trim().toLowerCase();
    const password = String(data.get('password') ?? '');
    const password_confirmation = String(data.get('password_confirmation') ?? '');
    setError('');
    if (!/^[^@\s]+@(?:example\.com|(?:[a-z0-9-]+\.)+test)$/i.test(email)) {
      setError('Usá un correo ficticio, como alumno@example.com o alumno@english.test.');
      return;
    }
    if (!name || password.length < 8 || password !== password_confirmation) {
      setError('Ingresá un nombre ficticio y dos contraseñas iguales de al menos 8 caracteres.');
      return;
    }
    submitting.current = true;
    setBusy(true);
    try {
      const result = await stageLearningRequest<{ ok: boolean }>('/register', {
        body: { name, email, password, password_confirmation },
      });
      if (!result.ok) throw new Error('No pudimos confirmar el registro. Intentá de nuevo.');
      navigate('/login', { replace: true, state: { stageLearning: true, stageEnrollmentEmail: email } });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No pudimos crear la cuenta.');
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return <main className="auth-page min-h-screen px-4 py-12">
    <div className="auth-card mx-auto max-w-lg space-y-6 rounded-2xl bg-white p-6 sm:p-8">
      <header className="space-y-2">
        <p className="text-sm font-semibold text-orange-700">English New Path · Entorno de pruebas</p>
        <h1 className="text-2xl font-bold text-slate-900">Crear cuenta de alumno de prueba</h1>
        <p className="text-sm text-slate-600">Usá solo datos ficticios. La cuenta se crea como alumno y no se envía ningún correo.</p>
      </header>
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-900">{error}</p>}
      <form className="space-y-4" onSubmit={register}>
        <label className="block space-y-1 text-sm font-semibold">Nombre de prueba
          <input name="name" className={fieldClass} required maxLength={120} autoComplete="off" />
        </label>
        <label className="block space-y-1 text-sm font-semibold">Correo ficticio
          <input name="email" type="email" className={fieldClass} placeholder="alumno@example.com" required maxLength={254} autoComplete="username" />
        </label>
        <label className="block space-y-1 text-sm font-semibold">Contraseña de prueba
          <input name="password" type="password" className={fieldClass} required minLength={8} maxLength={72} autoComplete="new-password" />
        </label>
        <label className="block space-y-1 text-sm font-semibold">Repetí la contraseña
          <input name="password_confirmation" type="password" className={fieldClass} required minLength={8} maxLength={72} autoComplete="new-password" />
        </label>
        <button type="submit" disabled={busy} className="rounded-lg bg-orange-700 px-4 py-2.5 font-semibold text-white disabled:opacity-60">
          {busy ? 'Creando cuenta…' : 'Crear cuenta de prueba'}
        </button>
      </form>
      <Link to="/login" className="text-sm font-semibold text-orange-700 underline">Ya tengo una cuenta: iniciar sesión</Link>
    </div>
  </main>;
}
