import { Eye, EyeOff } from 'lucide-react';
import { FormEvent, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { stageLearningRequest } from '../../services/stageLearning';

const fieldClass = 'block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-slate-900';

function PasswordField({ name, label }: { name: 'password' | 'password_confirmation'; label: string }) {
  const [visible, setVisible] = useState(false);
  return <div className="space-y-1.5">
    <label className="block text-sm font-semibold text-slate-900" htmlFor={name}>{label}</label>
    <div className="relative">
      <input id={name} name={name} type={visible ? 'text' : 'password'} className={fieldClass + ' pr-14'}
        required minLength={8} maxLength={72} autoComplete="new-password" />
      <button type="button" className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-r-lg text-slate-600 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-700"
        aria-label={(visible ? 'Ocultar ' : 'Mostrar ') + label.toLowerCase()}
        aria-pressed={visible} aria-controls={name} onClick={() => setVisible(value => !value)}>
        {visible ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
      </button>
    </div>
  </div>;
}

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
        <p className="text-sm font-semibold text-orange-700">English New Path</p>
        <h1 className="text-2xl font-bold text-slate-900">Crear cuenta de alumno</h1>
        <p className="text-sm text-slate-600">Usá solo datos ficticios. La cuenta se crea como alumno y no se envía ningún correo.</p>
      </header>
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-900">{error}</p>}
      <form className="space-y-4" onSubmit={register}>
        <label className="block space-y-1 text-sm font-semibold">Nombre
          <input name="name" className={fieldClass} required maxLength={120} autoComplete="off" />
        </label>
        <label className="block space-y-1 text-sm font-semibold">Correo ficticio
          <input name="email" type="email" className={fieldClass} placeholder="alumno@example.com" required maxLength={254} autoComplete="username" />
        </label>
        <PasswordField name="password" label="Contraseña" />
        <PasswordField name="password_confirmation" label="Confirmación de contraseña" />
        <button type="submit" disabled={busy} className="rounded-lg bg-orange-700 px-4 py-2.5 font-semibold text-white disabled:opacity-60">
          {busy ? 'Creando cuenta…' : 'Crear cuenta'}
        </button>
      </form>
      <Link to="/login" className="text-sm font-semibold text-orange-700 underline">Ya tengo una cuenta: iniciar sesión</Link>
    </div>
  </main>;
}
