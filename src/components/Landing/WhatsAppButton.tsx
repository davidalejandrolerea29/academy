import React from 'react';
import { MessageCircle, PenLine } from 'lucide-react';
import { buildWhatsAppUrl, WHATSAPP_NUMBER } from '../../content/landing';

/**
 * Botón flotante animado. Con VITE_WHATSAPP_NUMBER abre WhatsApp;
 * sin número configurado lleva al formulario de inscripción.
 */
const WhatsAppButton: React.FC = () => {
  const hasWa = Boolean(WHATSAPP_NUMBER);
  return (
    <a
      href={hasWa ? buildWhatsAppUrl('Hola English New Path, quiero información sobre las clases de inglés.') : '#inscripcion'}
      {...(hasWa ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      aria-label={hasWa ? 'Escribinos por WhatsApp' : 'Ir al formulario de inscripción'}
      className={`enp-fab group fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-full px-4 py-3 text-white shadow-xl transition-transform hover:scale-105 ${hasWa ? 'bg-green-500 shadow-green-500/40' : 'bg-gradient-to-br from-orange-500 to-amber-400 shadow-orange-500/40'}`}
    >
      <span className={`enp-fab-ring ${hasWa ? 'bg-green-500/50' : 'bg-orange-500/50'}`} aria-hidden="true" />
      <span className="enp-wiggle relative">
        {hasWa ? <MessageCircle className="h-6 w-6" /> : <PenLine className="h-6 w-6" />}
      </span>
      <span className="relative hidden font-semibold sm:inline">{hasWa ? 'WhatsApp' : 'Inscribirme'}</span>
    </a>
  );
};

export default WhatsAppButton;
