import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Mail } from 'lucide-react';
import logo from '../../assets/logo.png';
import { requestPasswordReset } from '../../services/publicApi';
import { useDocumentMeta } from '../../hooks/useDocumentMeta';

const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useDocumentMeta('Recuperar contraseña · English New Path');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setError(null);
    setMessage(null);
    try {
      const result = await requestPasswordReset(email);
      setMessage(result.message || 'Si el correo está registrado, te enviamos un enlace.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos procesar la solicitud.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-6 bg-white p-8 rounded-lg shadow">
        <div className="text-center">
          <img src={logo} alt="Logo English New Path" className="mx-auto h-20 w-20 object-contain" />
          <h2 className="mt-6 text-2xl font-extrabold text-gray-900">Recuperar contraseña</h2>
          <p className="mt-2 text-sm text-gray-600">Te enviaremos un enlace para elegir una nueva contraseña.</p>
        </div>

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
          <label htmlFor="forgot-email" className="sr-only">Correo electrónico</label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Mail className="h-5 w-5 text-gray-400" />
            </div>
            <input
              id="forgot-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Correo electrónico"
              className="block w-full rounded-md border border-gray-300 px-3 py-3 pl-10 text-gray-900 placeholder-gray-500 focus:border-orange-500 focus:outline-none focus:ring-orange-500 sm:text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={sending}
            className="w-full rounded-md bg-orange-600 py-3 px-4 text-sm font-medium text-white hover:bg-orange-700 disabled:bg-orange-300"
          >
            {sending ? 'Enviando…' : 'Enviar enlace'}
          </button>
        </form>

        <div className="flex justify-between text-sm">
          <Link to="/login" className="text-orange-600 hover:underline">Volver a iniciar sesión</Link>
          <Link to="/" className="text-gray-500 hover:underline">Ir al inicio</Link>
        </div>
      </div>
    </div>
  );
};

export default ForgotPasswordPage;
