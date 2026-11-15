import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Lock } from 'lucide-react';
import logo from '../../assets/logo.png';
import { resetPassword } from '../../services/publicApi';
import { useDocumentMeta } from '../../hooks/useDocumentMeta';

const inputClass =
  'block w-full rounded-md border border-gray-300 px-3 py-3 pl-10 text-gray-900 placeholder-gray-500 focus:border-orange-500 focus:outline-none focus:ring-orange-500 sm:text-sm';

const ResetPasswordPage: React.FC = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('token') ?? '';
  const email = params.get('email') ?? '';

  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useDocumentMeta('Nueva contraseña · English New Path');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 6) {
      setError('La contraseña debe tener al menos 6 caracteres.');
      return;
    }
    if (password !== confirmation) {
      setError('Las contraseñas no coinciden.');
      return;
    }
    setSending(true);
    try {
      const result = await resetPassword({ email, token, password, password_confirmation: confirmation });
      setMessage(result.message || 'Contraseña actualizada.');
      setTimeout(() => navigate('/login'), 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos actualizar la contraseña.');
    } finally {
      setSending(false);
    }
  };

  const invalidLink = !token || !email;

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-6 bg-white p-8 rounded-lg shadow">
        <div className="text-center">
          <img src={logo} alt="Logo English New Path" className="mx-auto h-20 w-20 object-contain" />
          <h2 className="mt-6 text-2xl font-extrabold text-gray-900">Elige una nueva contraseña</h2>
          {email && <p className="mt-2 text-sm text-gray-600">{email}</p>}
        </div>

        {invalidLink ? (
          <div className="flex items-start gap-2 rounded-md bg-red-50 p-3 text-sm text-red-800">
            <AlertCircle className="mt-0.5 h-5 w-5 flex-shrink-0" />
            El enlace está incompleto. <Link to="/recuperar-password" className="underline">Solicita uno nuevo</Link>.
          </div>
        ) : (
          <>
            {message && (
              <div className="flex items-start gap-2 rounded-md bg-green-50 p-3 text-sm text-green-800">
                <CheckCircle2 className="mt-0.5 h-5 w-5 flex-shrink-0" /> {message}
              </div>
            )}
            {error && (
              <div className="flex items-start gap-2 rounded-md bg-red-50 p-3 text-sm text-red-800">
                <AlertCircle className="mt-0.5 h-5 w-5 flex-shrink-0" /> {error}
              </div>
            )}
            <form className="space-y-4" onSubmit={handleSubmit}>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-3.5 h-5 w-5 text-gray-400" />
                <label htmlFor="reset-password" className="sr-only">Nueva contraseña</label>
                <input id="reset-password" type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Nueva contraseña" className={inputClass} />
              </div>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-3.5 h-5 w-5 text-gray-400" />
                <label htmlFor="reset-confirmation" className="sr-only">Repetir contraseña</label>
                <input id="reset-confirmation" type="password" autoComplete="new-password" required value={confirmation} onChange={(e) => setConfirmation(e.target.value)} placeholder="Repetir contraseña" className={inputClass} />
              </div>
              <button type="submit" disabled={sending || !!message} className="w-full rounded-md bg-orange-600 py-3 px-4 text-sm font-medium text-white hover:bg-orange-700 disabled:bg-orange-300">
                {sending ? 'Guardando…' : 'Guardar contraseña'}
              </button>
            </form>
          </>
        )}

        <div className="text-center text-sm">
          <Link to="/login" className="text-orange-600 hover:underline">Volver a iniciar sesión</Link>
        </div>
      </div>
    </div>
  );
};

export default ResetPasswordPage;
