import React from 'react';
import { MessageCircle } from 'lucide-react';
import { buildWhatsAppUrl, WHATSAPP_NUMBER } from '../../content/landing';

/** Botón flotante de WhatsApp. No se muestra si VITE_WHATSAPP_NUMBER no está configurado. */
const WhatsAppButton: React.FC = () => {
  if (!WHATSAPP_NUMBER) return null;
  return (
    <a
      href={buildWhatsAppUrl('Hola English New Path, quiero información sobre las clases de inglés.')}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Escribinos por WhatsApp"
      className="fixed bottom-5 right-5 z-40 flex items-center gap-2 rounded-full bg-green-500 px-4 py-3 text-white shadow-lg hover:bg-green-600 transition-colors"
    >
      <MessageCircle className="h-6 w-6" />
      <span className="hidden sm:inline font-medium">WhatsApp</span>
    </a>
  );
};

export default WhatsAppButton;
