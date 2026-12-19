import { ArrowLeft, ArrowRight, CalendarDays, Eye, EyeOff, Layers3, ShieldCheck } from 'lucide-react';
import { FormEvent, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import logo from '../../assets/logo.png';
import { useAuth } from '../../contexts/AuthContext';
import { stageLearningRequest } from '../../services/stageLearning';

const fieldClass = 'block w-full min-h-12 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-slate-900 transition focus:border-[#14776f] focus:outline-none focus:ring-2 focus:ring-[#14776f]/20';

function PasswordField({ name, label }: { name: 'password' | 'password_confirmation'; label: string }) {
  const [visible, setVisible] = useState(false);
  return <div className="space-y-1.5">
    <label className="block text-sm font-semibold text-slate-900" htmlFor={name}>{label}</label>
    <div className="relative">
      <input id={name} name={name} type={visible ? 'text' : 'password'} className={fieldClass + ' pr-14'}
        required minLength={8} maxLength={72} autoComplete="new-password" />
      <button type="button" className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-r-xl text-slate-600 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#14776f]"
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

  return <main className="min-h-screen bg-gradient-to-br from-[#eaf4f3] via-[#f6f9fa] to-[#fff5e6] px-4 py-5 sm:px-8 sm:py-9">
    <div className="mx-auto max-w-5xl">
      <Link to="/presentacion" className="mb-5 inline-flex items-center gap-2 rounded-lg px-2 py-2 text-sm font-semibold text-[#125252] hover:bg-white/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#14776f]">
        <ArrowLeft size={17} aria-hidden="true" /> Volver a la academia
      </Link>
      <div className="overflow-hidden rounded-[1.75rem] border border-[#d3e3e5] bg-white shadow-xl shadow-[#103b45]/10 lg:grid lg:grid-cols-[0.9fr_1.1fr]">
        <aside className="relative isolate overflow-hidden bg-gradient-to-br from-[#103b45] to-[#125252] px-6 py-7 text-white sm:px-10 lg:flex lg:flex-col lg:justify-between lg:py-10" aria-label="English New Path">
          <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-20 -z-10 h-64 w-64 rounded-full border-[32px] border-white/10" />
          <div className="flex items-center gap-4">
            <img src={logo} alt="" width="64" height="64" className="h-14 w-14 rounded-full border border-white/25 object-cover sm:h-16 sm:w-16" />
            <div>
              <p className="text-xs font-bold uppercase tracking-[.18em] text-[#ffcf5a]">English New Path</p>
              <p className="mt-1 text-sm text-slate-100">Academia de inglés online</p>
            </div>
          </div>
          <div className="mt-8 hidden lg:block">
            <p className="text-4xl font-bold leading-tight tracking-tight">Tu nuevo camino <span className="text-[#ffcf5a]">empieza acá.</span></p>
            <p className="mt-4 max-w-xs leading-relaxed text-slate-100">Creá tu cuenta para elegir un plan y agendar tu entrevista inicial.</p>
          </div>
          <ul className="mt-8 hidden space-y-3 text-sm lg:block">
            <li className="flex items-center gap-3 rounded-xl border border-white/15 bg-white/10 p-3"><Layers3 size={19} aria-hidden="true" className="text-[#ffcf5a]" /> Elegí el plan que va con vos</li>
            <li className="flex items-center gap-3 rounded-xl border border-white/15 bg-white/10 p-3"><CalendarDays size={19} aria-hidden="true" className="text-[#ffcf5a]" /> Agendá tu entrevista con el plan activo</li>
          </ul>
        </aside>
        <section className="p-5 sm:p-9 lg:p-11">
          <header className="mb-6 space-y-2">
            <p className="text-xs font-bold uppercase tracking-[.16em] text-[#125252]">Portal del alumno</p>
            <h1 className="text-3xl font-bold leading-tight tracking-tight text-slate-900">Crear cuenta de alumno</h1>
            <p className="text-sm leading-relaxed text-slate-600">Completá tus datos para acceder al portal.</p>
          </header>
          <div className="mb-6 flex items-start gap-2.5 rounded-xl border border-[#d3e3e5] bg-[#eaf7f5] px-3.5 py-3 text-sm leading-snug text-[#103b45]">
            <ShieldCheck size={18} aria-hidden="true" className="mt-0.5 shrink-0" />
            <p><strong>Entorno Sandbox.</strong> Usá datos ficticios. Crear la cuenta no envía un correo.</p>
          </div>
          {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-900">{error}</p>}
          <form className="space-y-4" onSubmit={register}>
            <label className="block space-y-1.5 text-sm font-semibold text-slate-900">Nombre
              <input name="name" className={fieldClass} required maxLength={120} autoComplete="off" />
            </label>
            <label className="block space-y-1.5 text-sm font-semibold text-slate-900">Correo ficticio
              <input name="email" type="email" className={fieldClass} placeholder="alumno@example.com" required maxLength={254} autoComplete="username" />
            </label>
            <PasswordField name="password" label="Contraseña" />
            <PasswordField name="password_confirmation" label="Confirmación de contraseña" />
            <button type="submit" disabled={busy} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#125252] px-4 py-3 font-semibold text-white transition hover:bg-[#103b45] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14776f] disabled:opacity-60">
              {busy ? 'Creando cuenta…' : 'Crear cuenta'} <ArrowRight size={18} aria-hidden="true" />
            </button>
          </form>
          <p className="mt-5 text-center text-sm text-slate-600">¿Ya tenés cuenta?{' '}<Link to="/login" className="font-semibold text-[#125252] underline underline-offset-4">Iniciá sesión</Link></p>
        </section>
      </div>
    </div>
  </main>;
}
