import React, { useEffect, useRef, useState } from 'react';
import { MessageCircleQuestion, X } from 'lucide-react';
import { PATHY_URL } from '../../content/landing';

const isStaging = import.meta.env.VITE_ENGLISH_STAGING === 'true';
const stagePathyUrl = 'https://english-new-path-chatbot.vercel.app/';
const assistantUrl = isStaging ? stagePathyUrl : PATHY_URL;

/**
 * Widget flotante de Pathy (asistente virtual). El botón abre un panel con el
 * chatbot en un iframe, que se carga recién la primera vez que se abre.
 * Se ubica arriba del botón flotante de WhatsApp/Inscribirme para no superponerse.
 */
const PathyWidget: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);

  const openPanel = () => {
    setLoaded(true);
    setOpen(true);
  };

  const closePanel = () => {
    setOpen(false);
    buttonRef.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closePanel();
    };
    const onMessage = (e: MessageEvent) => {
      let origin = '';
      try { origin = new URL(assistantUrl, window.location.href).origin; } catch { origin = ''; }
      if (e.source === frameRef.current?.contentWindow && e.origin === origin && e.data?.type === 'pathy-escape') closePanel();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('message', onMessage);
    };
  }, [open]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => (open ? closePanel() : openPanel())}
        aria-label={open ? 'Cerrar el chat con Pathy' : '¿Dudas? Hablá con Pathy, abrí el chat'}
        aria-expanded={open}
        aria-controls="pathy-panel"
        className={'enp-fab group fixed bottom-[5.25rem] right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-[#0f7285] to-[#22b3c4] text-white shadow-xl shadow-[#0f7285]/40 ring-2 ring-white/70 transition-transform hover:scale-105 ' + (open ? 'max-sm:hidden' : '')}
      >
        <span className="enp-fab-ring bg-[#22b3c4]/50" aria-hidden="true" />
        <MessageCircleQuestion className="relative h-7 w-7" aria-hidden="true" />
        <span
          role="tooltip"
          className="pointer-events-none absolute right-full mr-3 hidden whitespace-nowrap rounded-full bg-[#041f27]/95 px-3 py-1.5 text-sm font-semibold text-white shadow-lg sm:group-hover:block sm:group-focus-visible:block"
        >
          ¿Dudas? Hablá con Pathy
        </span>
      </button>

      {loaded && (
        <div
          id="pathy-panel"
          role="dialog"
          aria-modal="false"
          aria-label="Chat con Pathy, asistente virtual de English New Path"
          className={'fixed z-50 flex flex-col overflow-hidden bg-white shadow-2xl shadow-black/30 inset-0 sm:inset-auto sm:bottom-[5.25rem] sm:right-5 sm:h-[600px] sm:max-h-[calc(100vh-7rem)] sm:w-[380px] sm:rounded-2xl sm:border sm:border-[#0f7285]/20 ' + (open ? '' : '!hidden')}
        >
          <div className="flex items-center justify-between bg-gradient-to-r from-[#041f27] to-[#0a4654] px-4 py-2.5 text-white">
            <span className="text-sm font-semibold">Pathy · Asistente virtual</span>
            <div className="flex items-center gap-2">
              {!isStaging && <a
                href={PATHY_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-md px-2 py-1 text-xs text-white/80 hover:bg-white/10 hover:text-white"
              >
                Abrir en otra pestaña
              </a>}
              <button
                ref={closeRef}
                type="button"
                onClick={closePanel}
                aria-label="Cerrar el chat con Pathy"
                className="rounded-full p-1.5 hover:bg-white/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#e8a838]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          </div>
          {isStaging && <p className="border-b border-amber-100 bg-amber-50 px-4 py-2 text-xs text-amber-950">
            Demo de Pathy. No ingreses datos personales ni de pago. Las tarifas que mencione son de ejemplo.
          </p>}
          <iframe
            ref={frameRef}
            src={assistantUrl}
            title="Pathy, asistente virtual de English New Path"
            className="h-full min-h-0 w-full flex-1 border-0"
            {...(isStaging ? { referrerPolicy: 'no-referrer' as const, sandbox: 'allow-scripts allow-same-origin allow-forms' } : { allow: 'clipboard-write' })}
          />

        </div>
      )}
    </>
  );
};

export default PathyWidget;
