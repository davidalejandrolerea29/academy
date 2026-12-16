import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { createReverbWebSocketService, EchoChannel } from '../../services/ReverbWebSocketService';
import { RecordingService, RecordingSource } from '../../services/RecordingService';
// import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase'; // Asumo que esto es relevante para otras partes de tu app
import { Room } from '../../types'; // Asumo que este tipo está definido
import { useMicVolume } from '../../hooks/useMicVolume'; // Asumo que tu hook está bien
import { useCall } from '../../contexts/CallContext';
import ScreenShareManager, { ScreenShareManagerHandle } from './ScreenShareManager'; // ¡Importa el tipo de handle también!
import BrandLoader from '../UI/BrandLoader';

import {
    Video, VideoOff, Mic, MicOff, ScreenShare, StopCircle,
    MessageSquare, PhoneOff, Minimize2, Maximize2, Users, Circle, // <-- NUEVO: Íconos de minimizar/maximizar
    X, Move, Dot, ChevronLeft, ChevronRight
} from 'lucide-react';

interface VideoRoomProps {
    roomId: string;
    onCallEnded: () => void;
    isTeacher: boolean; // Add this prop as it's used in VideoRoom
    isCallMinimized: boolean; // Pass this from context
    toggleMinimizeCall: () => void; // Pass this from context
    handleCallCleanup: () => void; // Pass this from context
}

// ¡IMPORTA EL COMPONENTE REMOTEVIDEO AQUÍ!
import RemoteVideo from './RemoteVideo'; // Ajusta la ruta si RemoteVideo.tsx está en otro lugar
import ChatBox, { Message } from './ChatBox';
import ConnectionAlert from './ConnectionAlert';
import { ConnectionIssue } from '../../types/webrtc';
import Toast from './Toast'; // Importar componente de notificaciones

// ─────────────────────────────────────────────────────────────────────────────
//  ICE servers configurables por entorno (.env / .env.local)
//
//  VITE_STUN_URLS        → STUN separados por coma (descubrimiento de IP pública,
//                          habilita el camino directo P2P = mínima latencia)
//  VITE_TURN_URL         → una o varias URLs TURN separadas por coma (relay propio
//                          de respaldo; usar tu coturn, NO los TURN públicos gratis)
//  VITE_TURN_USERNAME    → usuario del coturn
//  VITE_TURN_CREDENTIAL  → credencial del coturn
//
//  En local apunta a coturn dockerizado (turn:localhost:3480). En prod, al coturn
//  del VPS. Si no hay env, cae a STUN de Google (solo P2P directo, sin relay).
// ─────────────────────────────────────────────────────────────────────────────
const buildIceServers = (): RTCIceServer[] => {
    const split = (v?: string) =>
        (v ?? '').split(',').map(s => s.trim()).filter(Boolean);

    const stunUrls = split(import.meta.env.VITE_STUN_URLS);
    const servers: RTCIceServer[] = (stunUrls.length
        ? stunUrls
        : ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302']
    ).map(urls => ({ urls }));

    const turnUrls = split(import.meta.env.VITE_TURN_URL);
    const turnUsername = import.meta.env.VITE_TURN_USERNAME;
    const turnCredential = import.meta.env.VITE_TURN_CREDENTIAL;
    if (turnUrls.length && turnUsername && turnCredential) {
        // Para cada TURN agregamos variantes UDP (baja latencia) y TCP (atraviesa
        // firewalls restrictivos) si la URL base no trae ya ?transport=
        for (const base of turnUrls) {
            if (base.includes('transport=')) {
                servers.push({ urls: base, username: turnUsername, credential: turnCredential });
            } else {
                servers.push({ urls: `${base}?transport=udp`, username: turnUsername, credential: turnCredential });
                servers.push({ urls: `${base}?transport=tcp`, username: turnUsername, credential: turnCredential });
            }
        }
    }
    return servers;
};

const ICE_SERVERS: RTCIceServer[] = buildIceServers();
if (import.meta.env.DEV) {
    // eslint-disable-next-line no-console
    console.log('[WebRTC] ICE servers:', ICE_SERVERS.map(s => s.urls));
}

const VideoRoom: React.FC<VideoRoomProps> = ({
    roomId,
    onCallEnded,
    isTeacher, // Destructure new prop
    isCallMinimized, // Destructure
    toggleMinimizeCall, // Destructure
    handleCallCleanup // Destructure
}) => {
    const API_URL = import.meta.env.VITE_API_URL;
    // const navigate = useNavigate();
    const iceCandidatesQueueRef = useRef<Record<string, RTCIceCandidate[]>>({});
    // const { isCallMinimized, toggleMinimizeCall } = useCall(); 
    // const { roomId } = useParams<{ roomId: string }>();
    const { currentUser } = useAuth(); // Asegúrate de que `currentUser.id` y `currentUser.name` existan
    const [room, setRoom] = useState<Room | null>(null); // Estado para la información de la sala (si es necesario)
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    // const [isTeacher, setIsTeacher] = useState(false); // Determinar si el usuario actual es profesor
    const streamLogCountsRef = useRef<Record<string, number>>({});

    // NUEVO: Estados para drag and drop
    const [widgetPosition, setWidgetPosition] = useState({ x: 0, y: 0 });
    const [isDragging, setIsDragging] = useState(false);
    const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
    const widgetRef = useRef<HTMLDivElement>(null);

    // En VideoRoom.tsx, dentro del componente:
    const [hasJoinedChannel, setHasJoinedChannel] = useState(false);
    const localVideoRef = useRef<HTMLVideoElement>(null);
    const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
    const screenShareStreamRef = useRef<MediaStream | null>(null);
    const [mainVideoHeight, setMainVideoHeight] = useState<string>('auto');
    // --- Refs para mantener referencias persistentes ---
    const screenShareSendersRef = useRef<Record<string, { video?: RTCRtpSender, audio?: RTCRtpSender }>>({});
    const [isChatOpenMobile, setIsChatOpenMobile] = useState(false);
    const peerConnectionsRef = useRef<Record<string, RTCPeerConnection>>({});

    // --- Estado de "Perfect Negotiation" por peer (manejo robusto de glare/colisiones) ---
    // polite: el peer de MAYOR id cede ante colisión; el de menor id gana.
    const negotiationStateRef = useRef<Record<string, {
        makingOffer: boolean;
        ignoreOffer: boolean;
        polite: boolean;
        createdAt: number;
        connected: boolean;
        lastRestart: number;
    }>>({});

    const getNegState = useCallback((peerId: string) => {
        if (!negotiationStateRef.current[peerId]) {
            const localId = parseInt(currentUser?.id?.toString() || '0');
            const remoteId = parseInt(peerId);
            negotiationStateRef.current[peerId] = {
                makingOffer: false,
                ignoreOffer: false,
                // Soy "polite" (cedo ante colisión) si mi id es MAYOR que el del peer.
                polite: localId > remoteId,
                createdAt: Date.now(),
                connected: false,
                lastRestart: 0,
            };
        }
        return negotiationStateRef.current[peerId];
    }, [currentUser]);

    // Espejo de participants para leerlo desde intervalos/closures sin valores viejos.
    const participantsRef = useRef<Record<string, any>>({});

    // --- Grabación propia AUTOMÁTICA (solo profesor): arranca cuando hay alguien en la sala, corta al irse todos ---
    const [isRecording, setIsRecording] = useState(false);
    const recordingServiceRef = useRef<RecordingService | null>(null);
    const recordingSourceRef = useRef<RecordingSource>({ screen: null, cameras: [], audioStreams: [] });
    const recordingBusyRef = useRef(false);        // evita starts/stops simultáneos
    const autoStopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null); // gracia antes de cortar
    const channelRef = useRef<EchoChannel | null>(null);

    // Connection monitoring states
    const [connectionIssues, setConnectionIssues] = useState<ConnectionIssue[]>([]);
    const [dismissedIssues, setDismissedIssues] = useState<Set<string>>(new Set());
    const lastHeartbeatsRef = useRef<Record<string, number>>({});
    const HEARTBEAT_INTERVAL = 5000; // 5 segundos
    const HEARTBEAT_TIMEOUT = 15000; // 15 segundos
    const reverbServiceRef = useRef(createReverbWebSocketService(currentUser?.token || '')); // Instancia del servicio
    const [isChatOpenDesktop, setIsChatOpenDesktop] = useState(false);
    // Added chat messages state
    const [chatMessages, setChatMessages] = useState<Message[]>([]);
    // Estado para streams remotos y participantes
    const [localStream, setLocalStream] = useState<MediaStream | null>(null);
    // participants ahora incluye toda la info necesaria para renderizar y gestionar el estado del usuario
    const [participants, setParticipants] = useState<Record<string, {
        id: string,
        name: string,
        videoEnabled: boolean,
        micEnabled: boolean,
        cameraStream: MediaStream | null, // Para la cámara principal
        screenStream: MediaStream | null,  // Para la pantalla compartida
        isSharingRemoteScreen: boolean;
        isDisconnectedByNetwork?: boolean; // True si está desconectado por red
        reconnectionTimeoutId?: NodeJS.Timeout | null;
        // Opcional: una lista de todos los streams si no sabes qué esperar
        // streams: MediaStream[]
    }>>({});
    const [micEnabled, setMicEnabled] = useState(true);
    const [videoEnabled, setVideoEnabled] = useState(true);
    const volume = useMicVolume(localStream); // Usa tu hook para el volumen del micrófono local

    // NUEVOS ESTADOS PARA GESTIONAR LA COMPARTICIÓN DE PANTALLA
    const [localScreenShareStream, setLocalScreenShareStream] = useState<MediaStream | null>(null);
    const [isSharingScreen, setIsSharingScreen] = useState(false); // Este es el estado que el UI de VideoRoom lee

    // Ref para acceder a las funciones del ScreenShareManager
    const screenShareManagerRef = useRef<ScreenShareManagerHandle>(null); // ¡Usa el tipo de handle!

    const mainVideoContainerRef = useRef<HTMLDivElement>(null);
    const thumbnailsContainerRef = useRef<HTMLDivElement>(null);


    const remoteScreenShareActive = Object.values(participants).some(p => p.screenStream);
    const isAnyScreenSharing = isSharingScreen || remoteScreenShareActive;

    const remoteScreenShareParticipant = Object.values(participants).find(p => p.screenStream);
    const currentScreenShareStream = isSharingScreen ? screenShareStreamRef.current : (remoteScreenShareParticipant?.screenStream || null);
    const currentScreenShareOwnerId = isSharingScreen ? currentUser?.id : remoteScreenShareParticipant?.id;
    const currentScreenShareOwnerName = isSharingScreen ? `${currentUser?.name || 'Tú'} (Mi Pantalla)` : (remoteScreenShareParticipant ? `${remoteScreenShareParticipant.name} (Pantalla)` : '');
    const allActiveStreams = [
        localStream,
        ...Object.values(participants).map(p => p.cameraStream),
        ...Object.values(participants).filter(p => p.screenStream && p.id !== currentScreenShareOwnerId).map(p => p.screenStream)
    ].filter(Boolean); // Filtra los streams nulos
    let totalVideosInGrid = 0;
    if (!currentScreenShareStream) { // Solo si NO hay pantalla compartida principal
        if (localStream && videoEnabled) { // Tu cámara solo cuenta si está habilitada
            totalVideosInGrid += 1;
        }
        totalVideosInGrid += Object.values(participants).filter(p => p.cameraStream && p.videoEnabled).length;
    }
    // Calcular el número de videos para decidir la cuadrícula
    const numVideos = allActiveStreams.length + (currentScreenShareStream ? 0 : 1); // +1 si tu cámara está activa y no hay pantalla compartida
    // La lógica para `numVideos` necesita ser precisa para decidir el layout

    // Modifica la definición de `mainDisplayStream` para considerar `manualMainStreamId`
    // Esto es importante: la lógica de `mainDisplayStream` debe dar prioridad a la selección manual.
    const [manualMainStreamId, setManualMainStreamId] = useState<string | null>(null);

    const handleSelectMainStream = useCallback((streamId: string | null) => {
        setManualMainStreamId(streamId);
    }, []);
    const { mainDisplayStream, filteredThumbnailStreams } = useMemo(() => {
        console.log("DEBUG: Re-calculando useMemo de streams.");
        console.log("Deps:", { manualMainStreamId, localStream, localScreenShareStream, videoEnabled, isSharingScreen, currentUser, participants });
        let currentMainDisplayStream: { type: 'camera' | 'screen', stream: MediaStream, isLocal: boolean, id: string, name: string } | null = null;
        let rawThumbnails: { type: 'camera' | 'screen', stream: MediaStream, isLocal: boolean, id: string, name: string }[] = [];

        // --- Lógica para determinar el mainDisplayStream ---

        // 1. Prioridad: Stream seleccionado manualmente
        if (manualMainStreamId) {
            // Buscar entre los streams locales
            if (manualMainStreamId === currentUser?.id && localStream && videoEnabled) {
                currentMainDisplayStream = { type: 'camera', stream: localStream, isLocal: true, id: currentUser.id, name: `${currentUser.name || 'Tú'}` };
            } else if (manualMainStreamId === `${currentUser?.id}-screen` && localScreenShareStream) {
                currentMainDisplayStream = { type: 'screen', stream: localScreenShareStream, isLocal: true, id: `${currentUser.id}-screen`, name: `${currentUser.name || 'Tú'} (Pantalla)` };
            }
            // Buscar entre los participantes remotos
            if (!currentMainDisplayStream) { // Solo si no se encontró ya con el manualMainStreamId
                for (const p of Object.values(participants)) {
                    if (p.id === manualMainStreamId && p.cameraStream && p.videoEnabled) {
                        currentMainDisplayStream = { type: 'camera', stream: p.cameraStream, isLocal: false, id: p.id, name: p.name };
                        break;
                    }
                    if (`${p.id}-screen` === manualMainStreamId && p.screenStream) {
                        currentMainDisplayStream = { type: 'screen', stream: p.screenStream, isLocal: false, id: `${p.id}-screen`, name: `${p.name} (Pantalla)` };
                        break;
                    }
                }
            }
            // Si se seleccionó manualmente pero el stream ya no existe, limpia la selección (manejar con useEffect)
            // No llamas a `setManualMainStreamId` directamente aquí dentro de useMemo.
            // Se puede hacer en un `useEffect` que reaccione si `manualMainStreamId` no se encuentra.
        }

        // 2. Si no hay selección manual, aplicar la lógica automática (pantalla compartida, luego el que habla, etc.)
        if (!currentMainDisplayStream) { // IMPORTANTE: Solo si currentMainDisplayStream NO ha sido asignado por la selección manual
            // Lógica de pantalla compartida local activa
            if (isSharingScreen && localScreenShareStream) {
                currentMainDisplayStream = {
                    type: 'screen',
                    stream: localScreenShareStream,
                    isLocal: true,
                    id: `${currentUser?.id}-screen`,
                    name: `${currentUser?.name || 'Tú'} (Mi Pantalla)`
                };
            } else {
                // Lógica de pantalla compartida remota activa
                const remoteScreenShareParticipant = Object.values(participants).find(p => p.screenStream);
                if (remoteScreenShareParticipant) {
                    currentMainDisplayStream = {
                        type: 'screen',
                        stream: remoteScreenShareParticipant.screenStream!,
                        isLocal: false,
                        id: `${remoteScreenShareParticipant.id}-screen`,
                        name: `${remoteScreenShareParticipant.name} (Pantalla)`
                    };
                }
            }

            // Estilo Google Meet: si NO hay pantalla compartida ni selección manual, dejamos
            // mainDisplayStream en null para que se muestre la GRILLA de participantes (tiles
            // iguales), en vez de la vista "spotlight" de uno grande + miniaturas.
        }

        // --- Lógica para construir rawThumbnails (todos los streams excepto el mainDisplayStream) ---
        // Empezar con la cámara local si aplica y no es el mainDisplayStream
        if (localStream && videoEnabled) {
            if (!currentMainDisplayStream || currentMainDisplayStream.id !== currentUser?.id) {
                rawThumbnails.push({ type: 'camera', stream: localStream, isLocal: true, id: currentUser?.id, name: `${currentUser?.name || 'Tú'}` });
            }
        }
        // Si estoy compartiendo pantalla y no es la principal (por ejemplo, si otro es principal), añadirla.
        if (isSharingScreen && localScreenShareStream) {
            if (!currentMainDisplayStream || currentMainDisplayStream.id !== `${currentUser?.id}-screen`) {
                rawThumbnails.push({ type: 'screen', stream: localScreenShareStream, isLocal: true, id: `${currentUser.id}-screen`, name: `${currentUser.name || 'Tú'} (Pantalla)` });
            }
        }


        // Añadir todos los streams remotos (cámara y pantalla) que no sean el mainDisplayStream
        Object.values(participants).forEach(p => {
            // Cámara remota
            if (p.cameraStream && p.videoEnabled) {
                if (!currentMainDisplayStream || currentMainDisplayStream.id !== p.id) {
                    rawThumbnails.push({ type: 'camera', stream: p.cameraStream, isLocal: false, id: p.id, name: p.name });
                }
            }
            // Pantalla remota
            if (p.screenStream) {
                if (!currentMainDisplayStream || currentMainDisplayStream.id !== `${p.id}-screen`) {
                    rawThumbnails.push({ type: 'screen', stream: p.screenStream, isLocal: false, id: `${p.id}-screen`, name: `${p.name} (Pantalla)` });
                }
            }
        });

        // Filtrar duplicados (aunque con la lógica de `currentMainDisplayStream` no debería haber muchos)
        // Este filtro es más una medida de seguridad.
        const finalFilteredThumbnails = rawThumbnails.filter((item, index, self) =>
            self.findIndex((t) => t.id === item.id) === index
        );

        return {
            mainDisplayStream: currentMainDisplayStream,
            filteredThumbnailStreams: finalFilteredThumbnails
        };
    }, [manualMainStreamId, localStream, localScreenShareStream, videoEnabled, isSharingScreen, currentUser, participants]);


    const totalThumbnails = filteredThumbnailStreams.length;

    // Efecto para calcular la altura del video principal
    //   useEffect(() => {
    //         const calculateMainVideoHeight = () => {
    //             if (mainVideoContainerRef.current && thumbnailsContainerRef.current && mainDisplayStream) {
    //                 const totalHeight = mainVideoContainerRef.current.offsetHeight;
    //                 const thumbnailsHeight = thumbnailsContainerRef.current.offsetHeight;
    //                 const gapHeight = 12; // Asumiendo gap-3 (12px)

    //                 const calculatedHeight = totalHeight - thumbnailsHeight - gapHeight;
    //                 setMainVideoHeight(`${calculatedHeight}px`);
    //             } else {
    //                 setMainVideoHeight('auto');
    //             }
    //         };

    //         calculateMainVideoHeight();
    //         window.addEventListener('resize', calculateMainVideoHeight);
    //         const resizeObserver = new ResizeObserver(() => calculateMainVideoHeight());
    //         if (mainVideoContainerRef.current) { resizeObserver.observe(mainVideoContainerRef.current); }
    //         // Observar thumbnailsContainerRef.current solo si hay thumbnails visibles o si mainDisplayStream existe
    //         if (thumbnailsContainerRef.current && mainDisplayStream) { resizeObserver.observe(thumbnailsContainerRef.current); }

    //         return () => {
    //             window.removeEventListener('resize', calculateMainVideoHeight);
    //             resizeObserver.disconnect();
    //         };
    //     }, [mainDisplayStream, filteredThumbnailStreams.length]);// Añade totalThumbnails si este cambia el diseño de miniaturas



    //   useEffect(() => {
    //     // Al montar, no hacemos nada especial aquí, la conexión la maneja el otro useEffect.
    //     return () => {
    //       // Esta es la limpieza al desmontar, pero queremos que `handleEndCall` sea la principal.
    //       // Podemos poner una bandera o confiar en que `handleEndCall` se llamará antes del desmontaje.
    //       // Para mayor seguridad, si no se ha llamado a `handleEndCall` (ej. el usuario cierra la pestaña),
    //       // esta limpieza del useEffect se encargará.
    //       // Podrías pasar una bandera `isExplicitlyLeaving` a `cleanupWebRTCAndReverb` si quieres
    //       // diferenciar, pero la función ya es bastante robusta.
    //       console.log("[VideoRoom Effect Cleanup] Componente VideoRoom se desmonta. Asegurando limpieza...");
    //       // Reverb por defecto enviará 'leaving'/'left' al cerrar la pestaña.
    //       // La limpieza de PeerConnections y streams locales ya está en `cleanupWebRTCAndReverb`.
    //       // No llamamos a `onCallEnded` aquí para evitar doble llamada si `handleEndCall` ya lo hizo.

    //       // Una forma de evitar doble limpieza es verificar si el canal aún existe,
    //       // lo que implicaría que no se hizo una `cleanupWebRTCAndReverb` explícita.
    //       if (channelRef.current) {
    //         console.log("[VideoRoom Effect Cleanup] detectado canal activo, realizando limpieza suave.");
    //         Object.keys(peerConnectionsRef.current).forEach(peerId => {
    //           const pc = peerConnectionsRef.current[peerId];
    //           if (pc && pc.connectionState !== 'closed') {
    //             pc.close();
    //             console.log(`[CLEANUP ON UNMOUNT] Cerrada RTCPeerConnection con ${peerId}.`);
    //           }
    //         });
    //         peerConnectionsRef.current = {};
    //         if (channelRef.current && typeof channelRef.current.leave === 'function') {
    //             channelRef.current.leave();
    //         }
    //         channelRef.current = null;
    //         if (localStream) {
    //             localStream.getTracks().forEach(track => track.stop());
    //         }
    //         if (screenShareStreamRef.current) {
    //             screenShareStreamRef.current.getTracks().forEach(track => track.stop());
    //         }
    //         setParticipants({});
    //         // No llamamos onCallEnded aquí para no interferir con la lógica de UI
    //         // que debería estar manejada por la acción explícita de colgar o por el contexto.
    //       }
    //     };
    //   }, [localStream, screenShareStreamRef]); // Incluye refs para que el closure funcione correctamente.

    const stopDragging = useCallback(() => {
        setIsDragging(false);
    }, []);

    const DESKTOP_WIDGET_WIDTH = 320;
    const DESKTOP_WIDGET_HEIGHT = 400;
    const MOBILE_WIDGET_WIDTH = 144; // w-36 * 4px/unit = 144px
    const MOBILE_WIDGET_HEIGHT = 96;  // h-24 * 4px/unit = 96px
    const widgetDesktopRef = useRef<HTMLDivElement>(null);
    const widgetMobileRef = useRef<HTMLDivElement>(null);

    const startDragging = useCallback((clientX: number, clientY: number) => {
        let currentWidgetElement: HTMLElement | null = null;
        let fallbackWidth = 0;
        let fallbackHeight = 0;

        // Determinar qué widget está activo y obtener su referencia y dimensiones de fallback
        if (window.innerWidth >= 768) { // Desktop
            currentWidgetElement = widgetDesktopRef.current;
            fallbackWidth = DESKTOP_WIDGET_WIDTH;
            fallbackHeight = DESKTOP_WIDGET_HEIGHT;
        } else { // Mobile
            currentWidgetElement = widgetMobileRef.current;
            fallbackWidth = MOBILE_WIDGET_WIDTH;
            fallbackHeight = MOBILE_WIDGET_HEIGHT;
        }

        if (!currentWidgetElement) {
            console.error('startDragging: No se encontró el widget activo. No se puede iniciar el arrastre.');
            return;
        }

        const rect = currentWidgetElement.getBoundingClientRect();

        // Si rect.width o rect.height son 0, significa que el navegador no ha calculado sus dimensiones.
        // En este caso, usamos los fallbacks predefinidos. Esto solucionará el "salto".
        const actualWidth = rect.width === 0 ? fallbackWidth : rect.width;
        const actualHeight = rect.height === 0 ? fallbackHeight : rect.height;

        // Calculamos el offset basándonos en la esquina superior izquierda del widget
        // Esto ya debería ser preciso si rect.left/top son correctos
        setDragOffset({
            x: clientX - rect.left,
            y: clientY - rect.top
        });

        setIsDragging(true);
        console.log('startDragging: Iniciado. Coordenadas de clic:', { clientX, clientY });
        console.log('startDragging: Rect del widget (medido):', { left: rect.left, top: rect.top, width: rect.width, height: rect.height });
        console.log('startDragging: Dimensiones del widget (usadas):', { actualWidth, actualHeight }); // <-- Nuevo log
        console.log('startDragging: DragOffset calculado:', { x: clientX - rect.left, y: clientY - rect.top });

    }, []);

    const handlePointerMove = useCallback((e: MouseEvent | TouchEvent) => {
        if (!isDragging) return;
        const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
        const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

        const newX = clientX - dragOffset.x;
        const newY = clientY - dragOffset.y;

        let currentWidgetWidth = 0;
        let currentWidgetHeight = 0;

        // Usar la referencia correcta para obtener las dimensiones, o los fallbacks
        if (window.innerWidth >= 768) { // Desktop
            currentWidgetWidth = widgetDesktopRef.current?.offsetWidth || DESKTOP_WIDGET_WIDTH;
            currentWidgetHeight = widgetDesktopRef.current?.offsetHeight || DESKTOP_WIDGET_HEIGHT;
        } else { // Mobile
            currentWidgetWidth = widgetMobileRef.current?.offsetWidth || MOBILE_WIDGET_WIDTH;
            currentWidgetHeight = widgetMobileRef.current?.offsetHeight || MOBILE_WIDGET_HEIGHT;
        }


        const maxX = window.innerWidth - currentWidgetWidth;
        const maxY = window.innerHeight - currentWidgetHeight;

        setWidgetPosition({
            x: Math.max(0, Math.min(newX, maxX)),
            y: Math.max(0, Math.min(newY, maxY))
        });

        if ('touches' in e) {
            e.preventDefault();
        }
    }, [isDragging, dragOffset]);


    // Inicializar posición por defecto cuando se minimiza
    useEffect(() => {
        if (isCallMinimized && widgetPosition.x === 0 && widgetPosition.y === 0) {
            let initialWidgetWidth = 0;
            let initialWidgetHeight = 0;

            // Usar la referencia correcta para la posición inicial, o los fallbacks
            if (window.innerWidth >= 768) { // Desktop
                initialWidgetWidth = widgetDesktopRef.current?.offsetWidth || DESKTOP_WIDGET_WIDTH;
                initialWidgetHeight = widgetDesktopRef.current?.offsetHeight || DESKTOP_WIDGET_HEIGHT;
            } else { // Mobile
                initialWidgetWidth = widgetMobileRef.current?.offsetWidth || MOBILE_WIDGET_WIDTH;
                initialWidgetHeight = widgetMobileRef.current?.offsetHeight || MOBILE_WIDGET_HEIGHT;
            }

            setWidgetPosition({
                x: window.innerWidth - initialWidgetWidth - 20,
                y: window.innerHeight - initialWidgetHeight - 20
            });
        }
    }, [isCallMinimized, widgetPosition]);

    // Manejadores de eventos para el BOTÓN de arrastre
    // Ahora estos se aplican solo al elemento que quieres que sea el "mango" de arrastre
    const handleDragButtonMouseDown = useCallback((e: React.MouseEvent) => {
        startDragging(e.clientX, e.clientY);
        e.stopPropagation(); // ¡IMPORTANTE! Evita que el evento se propague al div padre
        e.preventDefault(); // Previene la selección de texto
    }, [startDragging]);

    const handleDragButtonTouchStart = useCallback((e: React.TouchEvent) => {
        const touch = e.touches[0];
        startDragging(touch.clientX, touch.clientY);
        e.stopPropagation(); // ¡IMPORTANTE! Evita que el evento se propague
        // No e.preventDefault() aquí, se maneja en handlePointerMove
    }, [startDragging]);


    // Efecto para agregar event listeners globales
    useEffect(() => {
        if (isDragging) { // ¡Sólo si isDragging es true! Esto es clave para la fluidez
            document.addEventListener('mousemove', handlePointerMove);
            document.addEventListener('mouseup', stopDragging);
            document.addEventListener('touchmove', handlePointerMove, { passive: false });
            document.addEventListener('touchend', stopDragging);

            return () => {
                document.removeEventListener('mousemove', handlePointerMove);
                document.removeEventListener('mouseup', stopDragging);
                document.removeEventListener('touchmove', handlePointerMove);
                document.removeEventListener('touchend', stopDragging);
            };
        }
    }, [isDragging, handlePointerMove, stopDragging]); // Dependencia clave: isDragging


    // Inicializar posición por defecto cuando se minimiza
    useEffect(() => {
        // Solo si se minimiza la llamada Y el widgetRef ya está disponible
        // Y la posición no ha sido establecida explícitamente todavía (ej. x=0, y=0)
        if (isCallMinimized && widgetPosition.x === 0 && widgetPosition.y === 0) {
            // Usar los valores correctos para la inicialización
            const initialWidgetWidth = widgetRef.current?.offsetWidth || (window.innerWidth > 768 ? DESKTOP_WIDGET_WIDTH : MOBILE_WIDGET_WIDTH);
            const initialWidgetHeight = widgetRef.current?.offsetHeight || (window.innerWidth > 768 ? DESKTOP_WIDGET_HEIGHT : MOBILE_WIDGET_HEIGHT);

            setWidgetPosition({
                x: window.innerWidth - initialWidgetWidth - 20, // 20px de margen
                y: window.innerHeight - initialWidgetHeight - 20 // 20px de margen
            });
        }
    }, [isCallMinimized, widgetPosition]); // Mantener widgetPosition aquí es importante

    // Log el estado de cada PeerConnection en peerConnectionsRef.current
    useEffect(() => {
        // Para ver el estado inicial y cualquier cambio posterior en las PeerConnections
        const logPeerConnectionStates = () => {
            //console.log(`[VideoRoom State] Estado actual de peerConnectionsRef:`);
            const pcs = peerConnectionsRef.current;
            if (Object.keys(pcs).length === 0) {
                //console.log("  No hay PeerConnections activas.");
                return;
            }
            // for (const peerId in pcs) {
            //   const pc = pcs[peerId];
            //   if (pc) {
            //     console.log(`  - Peer ${peerId}:`);
            //     console.log(`    - connectionState: ${pc.connectionState}`);
            //     console.log(`    - signalingState: ${pc.signalingState}`);
            //     console.log(`    - iceConnectionState: ${pc.iceConnectionState}`);
            //     console.log(`    - iceGatheringState: ${pc.iceGatheringState}`);
            //     console.log(`    - localDescription: ${pc.localDescription?.type || 'N/A'}`);
            //     console.log(`    - remoteDescription: ${pc.remoteDescription?.type || 'N/A'}`);
            //     console.log(`    - senders: ${pc.getSenders().length} (${pc.getSenders().map(s => s.track?.kind).join(', ')})`);
            //     console.log(`    - receivers: ${pc.getReceivers().length} (${pc.getReceivers().map(r => r.track?.kind).join(', ')})`);
            //   }
            // }
        };

        // Logear inmediatamente
        logPeerConnectionStates();

        // Establecer un intervalo para logear periódicamente (útil para cambios de estado ICE/Connection)
        const intervalId = setInterval(logPeerConnectionStates, 5000); // Cada 5 segundos

        return () => {
            clearInterval(intervalId); // Limpiar el intervalo al desmontar
        };
    }, []); // Dependencia vacía para que se ejecute una vez y establezca el intervalo
    const stopLocalStream = useCallback(() => {
        if (localStream) {
            localStream.getTracks().forEach(track => track.stop());
            setLocalStream(null);
        }
    }, [localStream]);
    const stopScreenShare = useCallback(() => {
        if (screenShareStreamRef.current) {
            // Detener todos los tracks del stream de pantalla compartida
            screenShareStreamRef.current.getTracks().forEach(track => track.stop());
            screenShareStreamRef.current = null; // Limpiar la referencia al stream de pantalla
            setIsSharingScreen(false); // Actualizar el estado de compartición de pantalla

            Object.values(peerConnectionsRef.current).forEach(pc => {
                // --- Manejo del Track de Video ---
                const videoSender = pc.getSenders().find(sender => sender.track?.kind === 'video');
                if (videoSender) { // Si hay un sender de video...
                    const cameraVideoTrack = localStream?.getVideoTracks()[0]; // Intenta obtener el track de la cámara local

                    if (cameraVideoTrack && videoEnabled) { // Si hay un track de cámara Y la cámara está habilitada
                        // Reemplaza el track de pantalla por el track de la cámara
                        videoSender.replaceTrack(cameraVideoTrack).catch(e => {
                            console.error("Error al reemplazar track de video con cámara:", e);
                        });
                        console.log("Track de video de pantalla reemplazado por track de cámara.");
                    } else {
                        // Si no hay track de cámara activo o la cámara está deshabilitada,
                        // simplemente "nulifica" el track en el sender. Esto mantiene el sender activo
                        // pero deja de enviar video. Es preferible a remover el sender por completo.
                        videoSender.replaceTrack(null).catch(e => {
                            console.error("Error al nulificar track de video:", e);
                        });
                        console.log("Track de video de pantalla nulificado (cámara no activa).");
                    }
                }

                // --- Manejo del Track de Audio (si la pantalla compartida tenía audio) ---
                // Esto es importante si la pantalla compartida incluía audio del sistema.
                const audioSender = pc.getSenders().find(sender => sender.track?.kind === 'audio');
                if (audioSender) {
                    const cameraAudioTrack = localStream?.getAudioTracks()[0];

                    if (cameraAudioTrack && micEnabled) { // Si hay track de micrófono Y el micrófono está habilitado
                        audioSender.replaceTrack(cameraAudioTrack).catch(e => {
                            console.error("Error al reemplazar track de audio con micrófono:", e);
                        });
                        console.log("Track de audio de pantalla reemplazado por track de micrófono.");
                    } else {
                        audioSender.replaceTrack(null).catch(e => {
                            console.error("Error al nulificar track de audio:", e);
                        });
                        console.log("Track de audio de pantalla nulificado (micrófono no activo).");
                    }
                }
            });
            console.log("Compartir pantalla detenido y tracks ajustados.");
        }
    }, [localStream, videoEnabled, micEnabled]); // Asegúrate de que videoEnabled y micEnabled sean dependencias
    // Dentro de tu función sendSignal:
    const sendSignal = useCallback(async (toPeerId: string, signalData: any) => {
        if (!channelRef.current) {
            console.error("sendSignal: Canal no disponible.");
            return;
        }
        // Añade este log para verificar si la señal 'answer' se está intentando enviar
        //console.log(`[SIGNAL OUT DEBUG] Intentando enviar señal de tipo ${signalData.type} de ${currentUser?.id} a ${toPeerId}`);
        try {
            await channelRef.current.whisper('Signal', {
                to: toPeerId,
                from: String(currentUser?.id), // Asegúrate de que esto sea la ID correcta del remitente
                data: signalData
            });
            //console.log(`[SIGNAL OUT DEBUG] ✅ Señal ${signalData.type} enviada de ${currentUser?.id} a ${toPeerId}`);
        } catch (error) {
            console.error(`[SIGNAL OUT ERROR] Error al enviar señal ${signalData.type} de ${currentUser?.id} a ${toPeerId}:`, error);
        }
    }, [currentUser, channelRef]); // Asegúrate de que currentUser esté en las dependencias si lo usas
    const handlePeerDisconnected = useCallback((
        peerId: string,
        isIntentionalDisconnect: boolean // true si es una desconexión que DEBE ELIMINAR al peer
    ) => {
        console.log(`[PC] Peer ${peerId} se ha desconectado. Intencional/Final: ${isIntentionalDisconnect}. Iniciando proceso de limpieza final.`);

        setParticipants(prev => {
            const newParticipants = { ...prev };
            const participant = newParticipants[peerId];

            // Limpiar cualquier temporizador de reconexión existente para este peer
            if (participant?.reconnectionTimeoutId) {
                clearTimeout(participant.reconnectionTimeoutId);
                participant.reconnectionTimeoutId = null;
            }

            // --- LÓGICA DE ELIMINACIÓN DE UI Y CIERRE DE PC (AHORA CONDICIONAL) ---
            // SOLO ELIMINAR SI LA LLAMADA INDICA QUE ES UNA DESCONEXIÓN FINAL
            if (isIntentionalDisconnect) { // <-- ¡Importante: solo eliminar si es intencional/final!
                if (peerConnectionsRef.current[peerId]) {
                    if (peerConnectionsRef.current[peerId].connectionState !== 'closed') {
                        peerConnectionsRef.current[peerId].close();
                        console.log(`[PC] PeerConnection con ${peerId} cerrada por desconexión final.`);
                    }
                    delete peerConnectionsRef.current[peerId];
                }
                if (iceCandidatesQueueRef.current[peerId]) {
                    delete iceCandidatesQueueRef.current[peerId];
                }
                delete newParticipants[peerId]; // <-- Solo eliminar aquí
                console.log(`[PC] Participante ${peerId} ELIMINADO DE LA UI por desconexión final.`);

                // Lógica específica si el PEER QUE SE DESCONECTÓ SOY YO MISMO (intencional)
                if (String(peerId) === String(currentUser?.id)) {
                    console.log(`[REVERB CLEANUP] Yo (${peerId}) he iniciado desconexión intencional. Realizando limpieza completa.`);
                    if (channelRef.current) {
                        channelRef.current.leave();
                        channelRef.current = null;
                    }
                    setHasJoinedChannel(false);
                    stopLocalStream();
                    stopScreenShare();
                    peerConnectionsRef.current = {};
                    // `setParticipants({})` lo maneja `handleEndCall` para mí mismo
                }
            } else {
                // Si no es una desconexión intencional/final, NO se debe eliminar aquí.
                // La lógica de `disconnected` temporal y temporizador está en `onconnectionstatechange`.
                console.log(`[PC] Peer ${peerId} se desconectó temporalmente (isIntentionalDisconnect=false). Esperando reconexión.`);
            }
            // ---------------------------------------------------------------------

            return newParticipants;
        });
    }, [currentUser, stopLocalStream, stopScreenShare]); // Mantener estas dependencias si se usan dentro del useCallback
    const handleEndCall = useCallback(() => {
        console.log("🟢 ¡Botón de colgar presionado! Iniciando limpieza de la llamada.");

        // 0. Detener y SUBIR la grabación si estaba activa (antes de cerrar streams/canal).
        if (autoStopTimerRef.current) { clearTimeout(autoStopTimerRef.current); autoStopTimerRef.current = null; }
        if (recordingServiceRef.current) {
            const recSvc = recordingServiceRef.current;
            recordingServiceRef.current = null;
            setIsRecording(false);
            recSvc.stop().catch(e => console.error('[Recording] error al detener en colgar:', e));
        }

        // No necesitamos verificar `currentUser?.id` aquí si esta función solo se llama cuando hay un usuario activo.
        // Si esta función se puede llamar sin `currentUser`, entonces la verificación es útil.

        // 1. Detener streams locales (cámara y pantalla compartida)
        // Es CRÍTICO usar el `localStream` y `screenShareStreamRef.current` directamente aquí
        // para detener los tracks.
        stopLocalStream(); // Asumo que esta función ya maneja localStream y llama a setLocalStream(null)
        stopScreenShare(); // Asumo que esta función ya maneja screenShareStreamRef y llama a setIsSharingScreen(false)

        // 2. Dejar el canal de Reverb
        // Es fundamental que channelRef.current.leave() se ejecute para notificar a Reverb.
        if (channelRef.current) {
            console.log(`🟡 Dejando canal Reverb: ${channelRef.current.name}`);
            channelRef.current.leave(); // Esto envía la señal de "leaving" a otros participantes
            channelRef.current = null; // Limpia la referencia al canal
            setHasJoinedChannel(false); // Actualiza el estado de que ya no estás unido al canal
        } else {
            console.warn("handleEndCall: No hay canal de Reverb activo para dejar.");
        }

        // 3. Cerrar todas las PeerConnections restantes
        Object.values(peerConnectionsRef.current).forEach(pc => {
            if (pc.connectionState !== 'closed') {
                console.log("🔴 Cerrando PeerConnection en handleEndCall.");
                pc.close();
            }
        });
        peerConnectionsRef.current = {}; // Limpia el objeto de referencias de PCs

        // 4. Limpiar los estados de React para resetear la UI de la llamada
        setParticipants({}); // Borra todos los participantes de la UI
        // Asegúrate de que otros estados relevantes se limpien también:
        // setVideoEnabled(false);
        // setMicEnabled(false);
        // setError(null);
        // setLoading(false); // Si aplica

        // Finalmente, llama a la función `onCallEnded` que viene de tu `CallContext`
        // Esto es para que el componente padre (e.g., Layout) sepa que la llamada ha terminado
        // y pueda, por ejemplo, navegar a otra ruta o cerrar el modal de la llamada.
        if (onCallEnded) {
            onCallEnded();
        }

    }, [
        // Dependencias para useCallback. Asegúrate de que estas sean lo más estables posible.
        // stopLocalStream y stopScreenShare deben ser useCallbacks bien definidos
        // o funciones que se acceden de forma estable.
        stopLocalStream,
        stopScreenShare,
        channelRef, // Accede al ref directamente
        peerConnectionsRef, // Accede al ref directamente
        setHasJoinedChannel,
        setParticipants,
        onCallEnded, // Esta prop/función debe ser estable desde el padre
        // currentChannelInstance ya no es una dependencia porque lo definimos localmente dentro del useEffect principal
        // currentUser se usa para logs o lógica condicional, pero no es crucial como dependencia para la limpieza en sí
    ]);
    // useEffect(() => {
    //     // Itera sobre todas las PeerConnections activas
    //     Object.values(peerConnectionsRef.current).forEach(pc => {
    //       const currentSenders = pc.getSenders();

    //       // Manejar stream de CÁMARA
    //       const cameraVideoTrack = localStream?.getVideoTracks()[0] || null;
    //       const cameraAudioTrack = localStream?.getAudioTracks()[0] || null;

    //       const existingCameraVideoSender = currentSenders.find(s => s.track?.kind === 'video' && s.track?.id === cameraVideoTrack?.id);
    //       const existingCameraAudioSender = currentSenders.find(s => s.track?.kind === 'audio' && s.track?.id === cameraAudioTrack?.id);

    //       // Si NO estamos compartiendo pantalla, gestiona la cámara
    //       if (!isSharingScreen) {
    //         if (cameraVideoTrack) {
    //           if (!existingCameraVideoSender) {
    //             // Remover cualquier otro video sender (ej. de pantalla si no se limpió) antes de añadir la cámara
    //             currentSenders.filter(s => s.track?.kind === 'video').forEach(s => pc.removeTrack(s));
    //             pc.addTrack(cameraVideoTrack, localStream!); // Asegúrate de que localStream no sea null aquí
    //             console.log("[SYNC TRACKS] Añadido track de video de cámara.");
    //           } else if (existingCameraVideoSender.track !== cameraVideoTrack) {
    //             existingCameraVideoSender.replaceTrack(cameraVideoTrack)
    //               .then(() => console.log("[SYNC TRACKS] Reemplazado track de video de cámara."))
    //               .catch(e => console.error("Error al reemplazar video track de cámara:", e));
    //           }
    //         } else { // No hay track de video de cámara, remueve cualquier sender de video
    //           currentSenders.filter(s => s.track?.kind === 'video').forEach(s => pc.removeTrack(s));
    //           console.log("[SYNC TRACKS] Removido track de video de cámara.");
    //         }

    //         if (cameraAudioTrack) {
    //           if (!existingCameraAudioSender) {
    //             // Remover cualquier otro audio sender antes de añadir el de cámara
    //             currentSenders.filter(s => s.track?.kind === 'audio').forEach(s => pc.removeTrack(s));
    //             pc.addTrack(cameraAudioTrack, localStream!);
    //             console.log("[SYNC TRACKS] Añadido track de audio de cámara.");
    //           } else if (existingCameraAudioSender.track !== cameraAudioTrack) {
    //             existingCameraAudioSender.replaceTrack(cameraAudioTrack)
    //               .then(() => console.log("[SYNC TRACKS] Reemplazado track de audio de cámara."))
    //               .catch(e => console.error("Error al reemplazar audio track de cámara:", e));
    //           }
    //         } else { // No hay track de audio de cámara, remueve cualquier sender de audio
    //           currentSenders.filter(s => s.track?.kind === 'audio').forEach(s => pc.removeTrack(s));
    //           console.log("[SYNC TRACKS] Removido track de audio de cámara.");
    //         }
    //       }

    //       // Manejar stream de PANTALLA
    //       const screenVideoTrack = screenShareStreamRef.current?.getVideoTracks()[0] || null;
    //       const screenAudioTrack = screenShareStreamRef.current?.getAudioTracks()[0] || null;

    //       const existingScreenVideoSender = currentSenders.find(s => s.track?.kind === 'video' && s.track?.id === screenVideoTrack?.id);
    //       const existingScreenAudioSender = currentSenders.find(s => s.track?.kind === 'audio' && s.track?.id === screenAudioTrack?.id);

    //       // Si estamos compartiendo pantalla, gestiona la pantalla
    //       if (isSharingScreen && screenShareStreamRef.current) {
    //         // Asegurarse de que solo haya un sender de video (el de la pantalla)
    //         currentSenders.filter(s => s.track?.kind === 'video' && s.track?.id !== screenVideoTrack?.id).forEach(s => {
    //           pc.removeTrack(s);
    //           console.log("[SYNC TRACKS] Removido sender de video no relacionado (cámara vieja) al compartir pantalla.");
    //         });

    //         if (screenVideoTrack) {
    //           if (!existingScreenVideoSender) {
    //             pc.addTrack(screenVideoTrack, screenShareStreamRef.current);
    //             console.log("[SYNC TRACKS] Añadido track de video de pantalla.");
    //           } else if (existingScreenVideoSender.track !== screenVideoTrack) {
    //             existingScreenVideoSender.replaceTrack(screenVideoTrack)
    //               .then(() => console.log("[SYNC TRACKS] Reemplazado track de video de pantalla."))
    //               .catch(e => console.error("Error al reemplazar video track de pantalla:", e));
    //           }
    //         } else if (existingScreenVideoSender) {
    //           pc.removeTrack(existingScreenVideoSender);
    //           console.log("[SYNC TRACKS] Removido track de video de pantalla (screenVideoTrack es null).");
    //         }

    //         // Asegurarse de que solo haya un sender de audio (el de la pantalla si existe, sino el de la cámara)
    //         currentSenders.filter(s => s.track?.kind === 'audio' && s.track?.id !== screenAudioTrack?.id).forEach(s => {
    //           pc.removeTrack(s);
    //           console.log("[SYNC TRACKS] Removido sender de audio no relacionado (cámara vieja) al compartir pantalla.");
    //         });

    //         if (screenAudioTrack) {
    //           if (!existingScreenAudioSender) {
    //             pc.addTrack(screenAudioTrack, screenShareStreamRef.current);
    //             console.log("[SYNC TRACKS] Añadido track de audio de pantalla.");
    //           } else if (existingScreenAudioSender.track !== screenAudioTrack) {
    //             existingScreenAudioSender.replaceTrack(screenAudioTrack)
    //               .then(() => console.log("[SYNC TRACKS] Reemplazado track de audio de pantalla."))
    //               .catch(e => console.error("Error al reemplazar audio track de pantalla:", e));
    //           }
    //         } else if (existingScreenAudioSender) {
    //           pc.removeTrack(existingScreenAudioSender);
    //           console.log("[SYNC TRACKS] Removido track de audio de pantalla (screenAudioTrack es null).");
    //         }

    //       } else { // Si NO estamos compartiendo pantalla, asegurar que los senders de pantalla estén limpios
    //         if (existingScreenVideoSender) {
    //           pc.removeTrack(existingScreenVideoSender);
    //           console.log("[SYNC TRACKS] Removido sender de video de pantalla (ya no se comparte).");
    //         }
    //         if (existingScreenAudioSender) {
    //           pc.removeTrack(existingScreenAudioSender);
    //           console.log("[SYNC TRACKS] Removido sender de audio de pantalla (ya no se comparte).");
    //         }
    //       }

    //       // Si hubo algún cambio, forzar renegociación
    //       if (pc.signalingState === 'stable' && (
    //         (isSharingScreen && (screenVideoTrack || screenAudioTrack)) ||
    //         (!isSharingScreen && (cameraVideoTrack || cameraAudioTrack))
    //       )) {
    //         //pc.dispatchEvent(new Event('negotiationneeded')); // `onnegotiationneeded` debería dispararse automáticamente
    //       }
    //     });

    //   }, [localStream, isSharingScreen, screenShareStreamRef]); // Dependencias: cambios en los streams y si se comparte pantalla


    // La función `processSignal` ya maneja la lógica de limpiar `screenStream` si `isSharing` es false.
    // --- Función auxiliar para obtener/crear RTCPeerConnection ---
    const getOrCreatePeerConnection = useCallback((peerId: string) => {
        // Si ya existe una PeerConnection para este peer, la devolvemos.
        if (peerConnectionsRef.current[peerId]) {
            console.log(`[PC] Usando RTCPeerConnection existente para peer: ${peerId}`);
            return peerConnectionsRef.current[peerId];
        }

        console.log(`[PC] Creando NUEVA RTCPeerConnection para peer: ${peerId}`);

        const pc = new RTCPeerConnection({
            iceServers: ICE_SERVERS,       // ← configurable por .env (ver buildIceServers arriba)
            iceTransportPolicy: 'all',     // priorizar SIEMPRE el camino directo P2P; TURN solo si hace falta
            bundlePolicy: 'balanced',
            rtcpMuxPolicy: 'require',
            iceCandidatePoolSize: 10, // ✅ FIX #2: Pre-genera candidatos para conexiones más rápidas
        });

        // --- **CRÍTICO:** Añadir los tracks locales INMEDIATAMENTE al crear la PC ---
        // Esto asegura que pc.onnegotiationneeded se dispare si es necesario
        // o que la oferta inicial contenga los tracks.
        if (localStream && localStream.active) {
            const tracks = localStream.getTracks();

            // Verificar que hay tracks disponibles
            if (tracks.length === 0) {
                console.warn(`[PC Creation] localStream no tiene tracks disponibles para ${peerId}.`);
            } else {
                tracks.forEach(track => {
                    // Verificar que el track está en estado 'live' antes de agregarlo
                    if (track.readyState !== 'live') {
                        console.warn(`[PC Creation] Track ${track.kind} no está en estado 'live' (estado: ${track.readyState}). Saltando.`);
                        return;
                    }

                    // Solo añade el track si no hay un sender para él ya (previene duplicados si se llama varias veces)
                    if (!pc.getSenders().some(sender => sender.track === track)) {
                        try {
                            pc.addTrack(track, localStream);
                            console.log(`[PC Creation] ✅ Añadido track local ${track.kind} a PC de ${peerId}`);
                        } catch (error) {
                            console.error(`[PC Creation] ❌ Error al añadir track ${track.kind} a PC de ${peerId}:`, error);
                            // Continuar con otros tracks incluso si uno falla
                        }
                    } else {
                        console.log(`[PC Creation] Track ${track.kind} ya EXISTE para ${peerId}. No se añade de nuevo.`);
                    }
                });
            }
        } else {
            const reason = !localStream ? 'localStream es NULO' : 'localStream no está activo';
            console.warn(`[PC Creation] ${reason} al crear PC para ${peerId}. No se pueden añadir tracks locales iniciales.`);
        }

        // Guardar la referencia a la PeerConnection
        peerConnectionsRef.current = { ...peerConnectionsRef.current, [peerId]: pc };

        // --- pc.ontrack: Manejar streams entrantes ---
        pc.ontrack = (event) => {
            const incomingStream = event.streams[0]; // El MediaStream al que pertenece el track
            const track = event.track;

            // Buscar el peerId asociado a esta PC para actualizar el estado correctamente
            const currentPeerId = Object.keys(peerConnectionsRef.current).find(key => peerConnectionsRef.current[key] === pc) || 'unknown';

            if (!currentPeerId || currentPeerId === 'unknown') {
                console.error("[ontrack ERROR] Peer ID no definido para el track entrante o PC no encontrada en ref.");
                return;
            }

            setParticipants(prev => {
                const existingParticipant = prev[currentPeerId] || {
                    id: currentPeerId,
                    name: `Usuario ${currentPeerId}`,
                    videoEnabled: false,
                    micEnabled: false,
                    cameraStream: null,
                    screenStream: null,
                    isSharingRemoteScreen: false, // Este estado debe venir de la señalización
                };

                const updatedParticipant = { ...existingParticipant };

                // La determinación de si es pantalla compartida debe venir principalmente de la señalización (`isSharingRemoteScreen`).
                // Las heurísticas de track.label/contentHint son un respaldo.
                const isPotentiallyScreenShareTrack = track.kind === 'video' &&
                    (updatedParticipant.isSharingRemoteScreen ||
                        track.label.includes('screen') ||
                        track.label.includes('display') ||
                        track.contentHint === 'detail');

                if (track.kind === 'video') {
                    if (isPotentiallyScreenShareTrack) {
                        // Es un track de pantalla compartida
                        if (!updatedParticipant.screenStream || updatedParticipant.screenStream.id !== incomingStream.id) {
                            updatedParticipant.screenStream = incomingStream;
                            console.log(`[ontrack] Recibiendo NUEVO stream de PANTALLA de ${currentPeerId}`);
                        }
                        // Asegúrate de que el cameraStream no esté mostrando la pantalla por error
                        if (updatedParticipant.cameraStream === incomingStream) {
                            updatedParticipant.cameraStream = null;
                        }
                    } else {
                        // Es un track de cámara
                        if (!updatedParticipant.cameraStream || updatedParticipant.cameraStream.id !== incomingStream.id) {
                            updatedParticipant.cameraStream = incomingStream;
                            console.log(`[ontrack] Recibiendo NUEVO stream de CÁMARA de ${currentPeerId}`);
                        }
                        updatedParticipant.videoEnabled = true; // Si llega un track de cámara, la cámara está habilitada
                        // Asegúrate de que el screenStream no esté mostrando la cámara por error
                        if (updatedParticipant.screenStream === incomingStream) {
                            updatedParticipant.screenStream = null;
                        }
                    }
                } else if (track.kind === 'audio') {
                    // Si el peer está compartiendo pantalla Y este stream es el mismo que el screenStream del participante
                    if (updatedParticipant.isSharingRemoteScreen && updatedParticipant.screenStream && updatedParticipant.screenStream.id === incomingStream.id) {
                        if (!updatedParticipant.screenStream.getAudioTracks().some(t => t.id === track.id)) {
                            updatedParticipant.screenStream.addTrack(track);
                            console.log(`[ontrack] Añadido track de audio a screenStream de ${currentPeerId}`);
                        }
                    } else {
                        // Si no está compartiendo pantalla, o si el audio no viene con el stream de pantalla,
                        // lo asumimos como audio de la cámara.
                        if (!updatedParticipant.cameraStream || updatedParticipant.cameraStream.id !== incomingStream.id) {
                            // Si no hay cameraStream aún, o es diferente, lo asignamos/creamos
                            updatedParticipant.cameraStream = incomingStream;
                        }
                        if (!updatedParticipant.cameraStream.getAudioTracks().some(t => t.id === track.id)) {
                            updatedParticipant.cameraStream.addTrack(track);
                            console.log(`[ontrack] Añadido track de audio a cameraStream de ${currentPeerId}`);
                        }
                        updatedParticipant.micEnabled = true;
                    }
                }

                return {
                    ...prev,
                    [currentPeerId]: updatedParticipant
                };
            });
        };

        // --- pc.onnegotiationneeded: Disparar oferta cuando se necesitan cambios ---
        // **Importante:** Esta es la ÚNICA definición de onnegotiationneeded.
        // --- Perfect Negotiation: ambos lados pueden ofrecer; el glare se resuelve con polite/impolite ---
        pc.onnegotiationneeded = async () => {
            const neg = getNegState(peerId);
            try {
                neg.makingOffer = true;
                // setLocalDescription() sin args crea automáticamente la oferta (o answer) correcta.
                await pc.setLocalDescription();
                if (pc.localDescription) {
                    sendSignal(peerId, { type: 'description', description: pc.localDescription });
                    console.log(`[negotiation] Oferta/renegociación enviada a ${peerId}.`);
                }
            } catch (err) {
                console.error(`[negotiation] Error creando oferta para ${peerId}:`, err);
            } finally {
                neg.makingOffer = false;
            }
        };

        // --- pc.onicecandidate: Generar y enviar candidatos ICE ---
        pc.onicecandidate = (event) => {
            if (event.candidate && currentUser) {
                // Envía el candidato como objeto plano (formato Perfect Negotiation).
                sendSignal(peerId, { type: 'candidate', candidate: event.candidate.toJSON() });
            }
        };

        pc.onconnectionstatechange = () => {
            const currentState = pc.connectionState;
            console.log(`[PC State] PeerConnection con ${peerId} estado: ${currentState}`);

            setParticipants(prev => {
                const updatedParticipants = { ...prev };
                const participant = updatedParticipants[peerId];

                if (!participant) {
                    console.warn(`[PC State] Participante ${peerId} no encontrado en el estado al cambiar de conexión. Ignorando.`);
                    return prev;
                }

                // Siempre limpiar el temporizador existente al cambiar de estado para evitar múltiples timers
                if (participant.reconnectionTimeoutId) {
                    clearTimeout(participant.reconnectionTimeoutId);
                    participant.reconnectionTimeoutId = null;
                }

                if (currentState === 'connected') {
                    getNegState(peerId).connected = true;
                    if (participant.isDisconnectedByNetwork) {
                        console.log(`[PC] Peer ${peerId} se ha reconectado (estado: ${currentState}). Limpiando flag de desconexión.`);
                        participant.isDisconnectedByNetwork = false;
                    }
                } else if (currentState === 'disconnected' || currentState === 'failed') { // <-- ¡AQUÍ ESTÁ EL CAMBIO CLAVE!
                    getNegState(peerId).connected = false;
                    // CONEXIÓN TEMPORALMENTE PERDIDA (microcorte) O FALLIDA
                    // ✅ FIX #3: Aumentar timeout de reconexión a 90 segundos
                    const RECONNECTION_TIMEOUT = 90000; // 90 segundos (antes era 45s)
                    console.warn(`[PC] Peer ${peerId} está en estado '${currentState}'. Marcando como desconectado por red y esperando ${RECONNECTION_TIMEOUT / 1000} segundos.`);
                    participant.isDisconnectedByNetwork = true; // Marcar para que la UI lo refleje.

                    // Establecer un temporizador para LIMPIAR Y ELIMINAR el participante
                    // si NO se reconecta en el tiempo prudencial.
                    participant.reconnectionTimeoutId = setTimeout(() => {
                        console.error(`[PC RECONNECT TIMEOUT] Peer ${peerId} no se ha reconectado después de ${RECONNECTION_TIMEOUT / 1000} segundos. Eliminando definitivamente.`);
                        // Llama a handlePeerDisconnected con `true` para forzar la eliminación final.
                        handlePeerDisconnected(peerId, true);
                    }, RECONNECTION_TIMEOUT);
                } else if (currentState === 'closed') { // El estado 'closed' siempre es final e inmediato
                    console.error(`[PC] Peer ${peerId} ha sido CERRADO. Eliminando permanentemente.`);
                    handlePeerDisconnected(peerId, true);
                }
                return updatedParticipants;
            });
        };

        // --- Recuperación automática ante fallo de ICE (sin tener que re-entrar a la sala) ---
        pc.oniceconnectionstatechange = () => {
            const st = pc.iceConnectionState;
            if (st === 'failed') {
                const neg = getNegState(peerId);
                console.warn(`[ICE] Conexión con ${peerId} FALLÓ. ${neg.polite ? 'Esperando re-oferta del peer.' : 'Reiniciando ICE.'}`);
                // Solo el lado "impolite" (menor id) reinicia ICE para evitar doble restart simultáneo.
                if (!neg.polite) {
                    try { pc.restartIce(); } catch (e) { console.error('[ICE] restartIce error:', e); }
                }
            }
        };
        pc.onsignalingstatechange = () => {
            // console.log(`[PC State - Signaling] PeerConnection con ${peerId} signaling: ${pc.signalingState}`);
        };
        pc.onicegatheringstatechange = () => {
            // console.log(`[PC State - Ice Gathering] PeerConnection con ${peerId} ICE gathering: ${pc.iceGatheringState}`);
        };

        return peerConnectionsRef.current[peerId];
    }, [currentUser, localStream, sendSignal, handlePeerDisconnected, getNegState]); // Dependencias para useCallback: `localStream` es CRÍTICO aquí.
    // --- useEffect para obtener el stream local ---
    useEffect(() => {
        const getMedia = async () => {
            try {
                const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
                setLocalStream(stream);
                if (localVideoRef.current) {
                    localVideoRef.current.srcObject = stream;
                }

                const videoTrack = stream.getVideoTracks()[0];
                const audioTrack = stream.getAudioTracks()[0];

                // Debugging: Verifica el estado real de los tracks al obtenerlos
                //console.log(`[Local Stream Init] Video track enabled: ${videoTrack?.enabled}, Audio track enabled: ${audioTrack?.enabled}`);

                setVideoEnabled(videoTrack?.enabled || false);
                setMicEnabled(audioTrack?.enabled || false);

            } catch (err) {
                console.error("Error al acceder a los medios:", err);
                setError("No se pudo acceder a la cámara o micrófono. Asegúrate de dar permisos.");
            }
        };

        if (!localStream) { // Solo intenta obtener medios si localStream no existe
            getMedia();
        }

        // --- Función de limpieza actualizada ---
        return () => {
            // Asegúrate de que el stream sea el que se estableció en este efecto
            if (localStream) {
                console.log("🟡 Deteniendo tracks de localStream en cleanup.");
                localStream.getTracks().forEach(track => track.stop());
                // No resetees setLocalStream(null) aquí si esperas que persista
                // para otras lógicas como `handleCallCleanup`.
                // Es mejor que `handleCallCleanup` se encargue de la limpieza final.
            }
        };
    }, [localStream]); // ¡IMPORTANTE! Añade localStream a las dependencias.

    // ✅ FIX #6: Detectar cambios de red y forzar reconexión ICE
    useEffect(() => {
        const handleOnline = () => {
            console.log('[Network] Conexión restaurada. Reiniciando ICE para todas las conexiones...');
            Object.values(peerConnectionsRef.current).forEach(pc => {
                if (pc.connectionState !== 'connected' && pc.connectionState !== 'closed') {
                    if (pc.restartIce) {
                        pc.restartIce();
                        console.log('[Network] ICE restart iniciado para peer connection');
                    }
                }
            });
        };

        const handleOffline = () => {
            console.warn('[Network] Conexión perdida. Las videollamadas pueden verse afectadas.');
        };

        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);

        return () => {
            window.removeEventListener('online', handleOnline);
            window.removeEventListener('offline', handleOffline);
        };
    }, []);
    const setupPeerConnectionForPeer = useCallback(async (peerId: string) => {
        const localUserId = parseInt(currentUser.id.toString());
        const remotePeerIdNum = parseInt(peerId);

        const pc = getOrCreatePeerConnection(peerId);

        // Añadir tracks locales si no están ya añadidos
        if (localStream && localStream.active) {
            const tracks = localStream.getTracks();

            if (tracks.length === 0) {
                console.warn(`[PC] localStream no tiene tracks disponibles para ${peerId}.`);
            } else {
                tracks.forEach(track => {
                    // Verificar que el track está en estado 'live'
                    if (track.readyState !== 'live') {
                        console.warn(`[PC] Track ${track.kind} no está en estado 'live' (estado: ${track.readyState}). Saltando.`);
                        return;
                    }

                    const hasSender = pc.getSenders().some(sender => sender.track === track);
                    if (!hasSender) {
                        try {
                            pc.addTrack(track, localStream);
                            console.log(`[PC] ✅ Añadido track ${track.kind} de localStream a PC para ${peerId}`);
                        } catch (error) {
                            console.error(`[PC] ❌ Error al añadir track ${track.kind} a PC para ${peerId}:`, error);
                        }
                    }
                });
            }
        } else {
            const reason = !localStream ? 'localStream es NULO' : 'localStream no está activo';
            console.warn(`[PC] ${reason} al configurar PC para ${peerId}. Los tracks no se añadirán.`);
            // Considera si debes forzar una reconexión o un error aquí si el stream es vital.
        }

        // Perfect Negotiation: NO creamos la oferta manualmente aquí.
        // Al añadir los tracks (arriba) se dispara pc.onnegotiationneeded, que crea y envía la
        // oferta de forma simétrica y segura (el glare se resuelve con polite/impolite).
        // Solo inicializamos el estado de negociación (politeness) del peer.
        getNegState(peerId);
        void localUserId; void remotePeerIdNum; // (se mantienen por compatibilidad, ya no deciden quién ofrece)
    }, [currentUser, localStream, getOrCreatePeerConnection, sendSignal, getNegState]); // Dependencias del useCallback

    // Recrea DESDE CERO la conexión con un peer (cierra la vieja + limpia estado + crea nueva).
    // Clave para recuperación automática: cuando un peer (re)entra tras un corte de red, su lado
    // ya cerró la conexión; nosotros debemos empezar fresco para que ambos re-establezcan.
    const recreatePeerConnection = useCallback(async (peerId: string) => {
        const old = peerConnectionsRef.current[peerId];
        if (old) {
            try { old.onconnectionstatechange = null; old.oniceconnectionstatechange = null; old.ontrack = null; old.onnegotiationneeded = null; old.onicecandidate = null; } catch { /* noop */ }
            try { if (old.connectionState !== 'closed') old.close(); } catch { /* noop */ }
            delete peerConnectionsRef.current[peerId];
        }
        delete negotiationStateRef.current[peerId];
        delete iceCandidatesQueueRef.current[peerId];
        await setupPeerConnectionForPeer(peerId);
    }, [setupPeerConnectionForPeer]);

    // Mantiene participantsRef sincronizado con el estado.
    useEffect(() => {
        participantsRef.current = participants;
    }, [participants]);

    // Mantiene la "fuente" para la grabación (cámaras + pantalla + audios) siempre fresca.
    useEffect(() => {
        const cameras: RecordingSource['cameras'] = [];
        const audioStreams: MediaStream[] = [];
        let screen: MediaStream | null = isSharingScreen ? localScreenShareStream : null;

        if (localStream && videoEnabled) cameras.push({ id: 'local', stream: localStream, name: 'Tú' });
        if (localStream && localStream.getAudioTracks().length > 0) audioStreams.push(localStream);

        Object.values(participants).forEach((p: any) => {
            if (p.cameraStream) {
                cameras.push({ id: p.id, stream: p.cameraStream, name: p.name });
                if (p.cameraStream.getAudioTracks().length > 0) audioStreams.push(p.cameraStream);
            }
            if (p.screenStream) {
                if (!screen) screen = p.screenStream;
                if (p.screenStream.getAudioTracks().length > 0) audioStreams.push(p.screenStream);
            }
        });

        recordingSourceRef.current = { screen, cameras, audioStreams };
    }, [localStream, videoEnabled, localScreenShareStream, isSharingScreen, participants]);

    // Iniciar / detener grabación (solo el profesor)
    const startRecording = useCallback(async () => {
        if (recordingServiceRef.current || recordingBusyRef.current) return;
        recordingBusyRef.current = true;
        try {
            const svc = new RecordingService(API_URL, currentUser?.token || '', () => recordingSourceRef.current);
            await svc.start(roomId);
            recordingServiceRef.current = svc;
            setIsRecording(true);
            console.log('[Recording] AUTO: grabación iniciada.');
        } catch (e) {
            console.error('[Recording] no se pudo iniciar:', e);
        } finally {
            recordingBusyRef.current = false;
        }
    }, [API_URL, currentUser, roomId]);

    const stopRecording = useCallback(async () => {
        if (autoStopTimerRef.current) { clearTimeout(autoStopTimerRef.current); autoStopTimerRef.current = null; }
        const svc = recordingServiceRef.current;
        if (!svc) { setIsRecording(false); return; }
        recordingServiceRef.current = null;
        setIsRecording(false);
        try { await svc.stop(); console.log('[Recording] AUTO: grabación detenida y subida.'); }
        catch (e) { console.error('[Recording] error al detener:', e); }
    }, []);

    // --- Grabación AUTOMÁTICA: arranca cuando el profe tiene al menos 1 participante; corta al irse todos ---
    const remoteParticipantCount = Object.keys(participants).length;
    useEffect(() => {
        if (!isTeacher) return; // solo el profe graba
        if (remoteParticipantCount >= 1) {
            // Hay alguien en la sala → cancelar cualquier corte pendiente y asegurar que esté grabando.
            if (autoStopTimerRef.current) { clearTimeout(autoStopTimerRef.current); autoStopTimerRef.current = null; }
            if (!recordingServiceRef.current) startRecording();
        } else {
            // Se fueron todos → cortar con una gracia (por si fue un micro-corte y vuelven).
            if (recordingServiceRef.current && !autoStopTimerRef.current) {
                autoStopTimerRef.current = setTimeout(() => {
                    autoStopTimerRef.current = null;
                    if (Object.keys(participantsRef.current || {}).length === 0) stopRecording();
                }, 20000); // 20s de gracia
            }
        }
    }, [isTeacher, remoteParticipantCount, startRecording, stopRecording]);

    // --- WATCHDOG de recuperación: mantiene las conexiones firmes sin tener que re-entrar ---
    // Cada 5s: (1) asegura que cada participante tenga PeerConnection; (2) reinicia ICE en
    // conexiones fallidas o estancadas (nunca conectaron) para recuperar ofertas perdidas.
    useEffect(() => {
        if (!hasJoinedChannel) return;
        const STUCK_MS = 10000;
        const interval = setInterval(() => {
            const pcs = peerConnectionsRef.current;

            // (1) Reconciliar: cada participante conocido debe tener su PeerConnection.
            Object.keys(participantsRef.current || {}).forEach(peerId => {
                if (!pcs[peerId]) {
                    console.warn(`[watchdog] Participante ${peerId} sin PeerConnection. Re-creando.`);
                    setupPeerConnectionForPeer(peerId);
                }
            });

            // (2) Recuperar PCs fallidas o estancadas.
            Object.keys(pcs).forEach(peerId => {
                const pc = pcs[peerId];
                if (!pc || pc.connectionState === 'closed') return;
                const neg = getNegState(peerId);
                const failed = pc.connectionState === 'failed' || pc.iceConnectionState === 'failed';
                const disconnected = pc.connectionState === 'disconnected' || pc.iceConnectionState === 'disconnected';
                const stuck = !neg.connected &&
                    pc.connectionState !== 'connected' &&
                    (Date.now() - neg.createdAt) > STUCK_MS;
                if (failed || stuck || disconnected) {
                    // Cualquiera de los dos lados reinicia ICE (perfect negotiation resuelve el glare).
                    // Cooldown de 8s por peer para no entrar en loop de reinicios.
                    if (Date.now() - neg.lastRestart > 8000) {
                        neg.lastRestart = Date.now();
                        console.warn(`[watchdog] Recuperando ${peerId} (failed=${failed}, stuck=${stuck}, disconnected=${disconnected}) → restartIce().`);
                        try { pc.restartIce(); } catch (e) { /* noop */ }
                    }
                }
            });
        }, 5000);
        return () => clearInterval(interval);
    }, [hasJoinedChannel, getNegState, setupPeerConnectionForPeer]);

    // --- useEffect PRINCIPAL PARA LA CONEXION A REVERB Y WEB RTC ---
    useEffect(() => {
        if (!roomId || !currentUser || !localStream) {
            //console.log("Faltan roomId, currentUser o localStream para unirse al canal. Reintentando...");
            return;
        }

        // Verificar que el localStream está activo y tiene tracks en estado 'live'
        if (!localStream.active) {
            console.warn("[Main Effect] localStream no está activo. Esperando...");
            return;
        }

        const tracks = localStream.getTracks();
        if (tracks.length === 0) {
            console.warn("[Main Effect] localStream no tiene tracks. Esperando...");
            return;
        }

        const allTracksLive = tracks.every(track => track.readyState === 'live');
        if (!allTracksLive) {
            console.warn("[Main Effect] No todos los tracks están en estado 'live'. Esperando...");
            return;
        }

        if (channelRef.current) {
            //console.log("Ya existe un canal (en el ref), no se unirá de nuevo.");
            return;
        }

        const reverbService = reverbServiceRef.current;
        let currentChannelInstance: EchoChannel | null = null;

        //console.log(`Intentando unirse al canal presence-video-room.${roomId}`);
        reverbService.presence(`presence-video-room.${roomId}`)
            .then((joinedChannel: EchoChannel) => {
                currentChannelInstance = joinedChannel;
                channelRef.current = joinedChannel;
                setHasJoinedChannel(true);
                // --- joinedChannel.here: Para miembros que ya están en la sala cuando te unes ---
                joinedChannel.here(async (members: { id: string; name: string; user_info?: any }[]) => {
                    //console.log("Aquí estamos: Sincronizando participantes iniciales:", members);
                    const initialParticipants: Record<string, { id: string, name: string, videoEnabled: boolean, micEnabled: boolean, stream: MediaStream | null }> = {};
                    const localUserId = parseInt(currentUser.id.toString());

                    for (const member of members) {
                        if (String(member.id) !== String(currentUser.id)) {
                            initialParticipants[String(member.id)] = {
                                id: String(member.id),
                                name: member.name || member.user_info?.name || `Usuario ${member.id}`,
                                videoEnabled: true,
                                micEnabled: true,
                                stream: null
                            };
                            // Si ya había una PC con este peer y NO está 'connected', es una
                            // reconexión tras un corte → la vieja quedó rota, empezamos fresco.
                            const existingPc = peerConnectionsRef.current[String(member.id)];
                            if (existingPc && existingPc.connectionState !== 'connected') {
                                await recreatePeerConnection(String(member.id));
                            } else {
                                await setupPeerConnectionForPeer(member.id);
                            }
                        }
                    }
                    setParticipants(initialParticipants);
                });

                // --- joinedChannel.joining: Para miembros que se unen DESPUÉS de ti ---
                joinedChannel.joining(async (member: { id: string; name: string; user_info?: any }) => {
                    console.log("Un nuevo participante se ha unido:", member);
                    //console.log("Un nuevo participante se ha unido:", member);
                    const memberId = String(member.id);
                    if (memberId === String(currentUser.id)) return;

                    setParticipants(prev => {
                        const updatedParticipants = {
                            ...prev,
                            [memberId]: {
                                id: memberId,
                                name: member.name || member.user_info?.name || `Usuario ${memberId}`,
                                videoEnabled: true,
                                micEnabled: true,
                                stream: null
                            }
                        };
                        return updatedParticipants;
                    });
                    // Un member_added = (re)entró. Recrear fresco garantiza que ambos lados
                    // re-establezcan la conexión (recuperación automática tras un corte de red).
                    await recreatePeerConnection(memberId);

                });



                joinedChannel.subscribed(() => {
                    console.log("✅ Suscrito correctamente al canal video room.");
                });

                joinedChannel.error((err: any) => {
                    console.error("❌ Error en canal de video-room:", err);
                    channelRef.current = null;
                    setError("No se pudo conectar a la sala de video.");
                    setLoading(false);
                    setHasJoinedChannel(false);
                });
                // En tu useEffect principal, dentro de la suscripción al canal Reverb
                joinedChannel.leaving((member: any) => {
                    console.log(`[REVERB] LEAVING event: User ${member.id} is leaving the room.`);
                    // Si el miembro que se va es EL PROPIO USUARIO, es redundante porque `handleEndCall` ya maneja la limpieza.
                    if (String(member.id) === String(currentUser?.id)) {
                        console.log(`[REVERB LEAVING] Evento 'leaving' para mí mismo (${member.id}). Ya lo maneja handleEndCall.`);
                        return;
                    }
                    // Para cualquier OTRO peer que abandone el canal de Reverb, lo consideramos una desconexión definitiva.
                    // Llama a handlePeerDisconnected con `true` para que lo elimine de la UI sin esperar.
                    handlePeerDisconnected(member.id.toString(), true);
                });

                // --- Listener para señales WebRTC (Ofertas, Respuestas, Candidatos ICE) ---
                joinedChannel.listenForWhisper('Signal', async ({ to, from, data }: { to: string; from: string; data: any }) => {
                    //console.log(`[DEBUG WHISPER RECIBIDO] Mensaje recibido: to=${to}, from=${from}, type=${data.type}`);

                    if (to !== String(currentUser.id)) {
                        console.warn(`[DEBUG WHISPER FILTRADO] Mensaje para otro usuario. Mi ID: ${currentUser.id}, Mensaje TO: ${to}`);
                        return;
                    }

                    const pc = getOrCreatePeerConnection(from);

                    try {
                        switch (data.type) {
                            // En tu VideoRoom.tsx, dentro de joinedChannel.listenForWhisper('Signal')
                            case 'description': {
                                const neg = getNegState(from);
                                const description = data.description;
                                // Colisión (glare): llega una oferta mientras yo estoy ofreciendo o no estoy 'stable'.
                                const offerCollision =
                                    description.type === 'offer' &&
                                    (neg.makingOffer || pc.signalingState !== 'stable');

                                neg.ignoreOffer = !neg.polite && offerCollision;
                                if (neg.ignoreOffer) {
                                    console.warn(`[negotiation] Ignorando oferta de ${from} (colisión; soy impolite).`);
                                    break;
                                }

                                // Garantiza que mis tracks locales estén en la PC antes de responder.
                                if (localStream) {
                                    localStream.getTracks().forEach(track => {
                                        if (track.readyState === 'live' && !pc.getSenders().some(s => s.track === track)) {
                                            try { pc.addTrack(track, localStream); } catch (e) { /* noop */ }
                                        }
                                    });
                                }

                                // setRemoteDescription hace rollback automático si soy polite y hubo colisión.
                                await pc.setRemoteDescription(description);

                                // Procesa candidatos ICE encolados (ya hay remoteDescription).
                                const queued = iceCandidatesQueueRef.current[from];
                                if (queued && queued.length) {
                                    for (const c of queued) {
                                        try { await pc.addIceCandidate(c); } catch (e) { console.error(`[ICE cola] ${from}:`, e); }
                                    }
                                    delete iceCandidatesQueueRef.current[from];
                                }

                                if (description.type === 'offer') {
                                    await pc.setLocalDescription(); // crea el answer automáticamente
                                    if (pc.localDescription) {
                                        sendSignal(from, { type: 'description', description: pc.localDescription });
                                    }
                                }
                                break;
                            }

                            // Dentro de joinedChannel.listenForWhisper('Signal')
                            // Dentro de joinedChannel.listenForWhisper('Signal')
                            case 'screenShareStatus':
                                console.log(`[ScreenShareStatus] Recibido estado de pantalla compartida de ${data.from}: isSharing=${data.isSharing}`);
                                setParticipants(prev => {
                                    const participantId = data.from;
                                    const existingParticipant = prev[participantId];
                                    if (!existingParticipant) return prev;

                                    const updatedParticipant = {
                                        ...existingParticipant,
                                        isSharingRemoteScreen: data.isSharing // ACTUALIZA ESTO SIEMPRE
                                    };

                                    if (!data.isSharing) {
                                        // Si el usuario deja de compartir pantalla, limpia su screenStream en el estado
                                        updatedParticipant.screenStream = null;
                                        // Opcional: podrías querer forzar que el cameraStream vuelva a mostrarse
                                        // si la cámara de ese usuario estaba activa antes.
                                        // Esto se manejaría si el track de la cámara se reanuda y llega por ontrack.
                                    }
                                    // Cuando inicia a compartir, `screenStream` se establecerá cuando llegue un nuevo track en `ontrack`.

                                    return { ...prev, [participantId]: updatedParticipant };
                                });
                                break;
                            // VideoRoom.tsx - dentro de joinedChannel.listenForWhisper('Signal')
                            case 'candidate': {
                                if (!data.candidate) break;
                                const neg = getNegState(from);
                                // Si ya hay remoteDescription, agrega; si no, encola para procesar luego.
                                if (pc.remoteDescription && pc.remoteDescription.type) {
                                    try {
                                        await pc.addIceCandidate(data.candidate);
                                    } catch (err) {
                                        // Ignora errores de candidatos de una oferta que descartamos (glare).
                                        if (!neg.ignoreOffer) console.error(`[ICE] Error agregando candidato de ${from}:`, err);
                                    }
                                } else {
                                    if (!iceCandidatesQueueRef.current[from]) iceCandidatesQueueRef.current[from] = [];
                                    iceCandidatesQueueRef.current[from].push(data.candidate);
                                }
                                break;
                            }
                            default:
                                console.warn(`[SIGNAL IN] Tipo de señal desconocido: ${data.type}`);
                        }
                    } catch (e) {
                        console.error("Error processing WebRTC signal:", e);
                    }
                });


            })
            .catch(error => {
                console.error("❌ Error al unirse al canal video-room:", error);
                channelRef.current = null;
                setError("No se pudo conectar a la sala de video.");
                setLoading(false);
                setHasJoinedChannel(false);
            });

        // Función de limpieza al desmontar o cuando las dependencias cambien
        return () => {
            //   console.log("Limpiando useEffect de conexión al canal al desmontar/re-ejecutar.");

            //   // Detén los streams locales SIEMPRE que el componente se desmonte o el efecto se limpie.
            //   // Esto es crucial para la cámara/micrófono de la pestaña del navegador.
            //   stopLocalStream();
            //   stopScreenShare();

            //   // Si hay una instancia de canal activa, asegúrate de dejarla.
            //   //currentChannelInstance es la referencia al canal del efecto actual.
            //   if (currentChannelInstance) {
            //     console.log(`Dejando canal activo de useEffect: ${currentChannelInstance.name}`);
            //     currentChannelInstance.leave(); // Esto enviará el unsubscribe y limpiará el mapa interno
            //   }

            //   // Cierra todas las PeerConnections restantes.
            //   Object.values(peerConnectionsRef.current).forEach(pc => {
            //       if (pc.connectionState !== 'closed') {
            //           console.log("Cerrando PC restante al desmontar.");
            //           pc.close();
            //       }
            //   });
            //   peerConnectionsRef.current = {}; // Limpia el ref explícitamente

            //   // Limpia los estados de React
            //   setParticipants({});
            //   setHasJoinedChannel(false);
            //   channelRef.current = null; // Asegúrate de que el ref global del canal también esté nulo
        };
    }, [
        roomId,
        currentUser,
        localStream,
        sendSignal,
        getOrCreatePeerConnection,
        setupPeerConnectionForPeer,
        stopLocalStream, // Añadir como dependencia para que el linter no se queje
        stopScreenShare  // Añadir como dependencia para que el linter no se queje
    ]);
    // --- Listeners para Whispers de estado de video/micrófono ---
    useEffect(() => {

        const currentChannel = channelRef.current;
        if (currentChannel) {
            // const chatListener = (msg: { sender: string; text: string }) => {
            //   setMessages(prev => [...prev, msg]);
            // };
            // currentChannel.listenForWhisper('chat-message', chatListener);

            currentChannel.listenForWhisper('toggle-video', ({ id, enabled }: { id: string; enabled: boolean }) => {
                // console.log(`[toggle-video] Recibido para ${id}: ${enabled}`);
                setParticipants(prev => ({
                    ...prev,
                    [id]: { ...prev[id], videoEnabled: enabled }
                }));
            });

            currentChannel.listenForWhisper('toggle-mic', ({ id, enabled }: { id: string; enabled: boolean }) => {
                // console.log(`[toggle-mic] Recibido para ${id}: ${enabled}`);
                setParticipants(prev => ({
                    ...prev,
                    [id]: { ...prev[id], micEnabled: enabled }
                }));
            });

            return () => {

            };
        }
    }, [currentUser?.id]);

    // Logs para depuración de participantes
    useEffect(() => {
        // console.log('🔄 Lista de participantes actualizada (estado):', participants);
    }, [participants]);

    // Funciones de control de medios
    const toggleVideo = () => {
        if (!localStream) return;
        const videoTrack = localStream.getVideoTracks()[0];
        if (!videoTrack) return;
        videoTrack.enabled = !videoTrack.enabled;
        setVideoEnabled(videoTrack.enabled);

        channelRef.current?.whisper('toggle-video', {
            id: currentUser?.id,
            enabled: videoTrack.enabled,
        });
    };

    const toggleMic = () => {
        if (!localStream) return;
        const audioTrack = localStream.getAudioTracks()[0];
        if (!audioTrack) return;
        audioTrack.enabled = !audioTrack.enabled;
        setMicEnabled(audioTrack.enabled);

        channelRef.current?.whisper('toggle-mic', {
            id: currentUser?.id,
            enabled: audioTrack.enabled,
        });
    };

    // Sistema de Heartbeat
    const sendHeartbeat = useCallback(() => {
        if (!channelRef.current || !currentUser) return;

        Object.keys(participants).forEach(peerId => {
            if (peerId === currentUser.id) return;

            channelRef.current?.whisper('Heartbeat', {
                to: peerId,
                from: currentUser.id,
                data: {
                    type: 'heartbeat',
                    timestamp: Date.now(),
                    hasVideo: videoEnabled,
                    hasAudio: micEnabled,
                },
            });
        });
    }, [channelRef, currentUser, participants, videoEnabled, micEnabled]);

    // Detectar problemas de conexión
    const detectConnectionIssues = useCallback(() => {
        const now = Date.now();
        const detectedIssues: ConnectionIssue[] = [];

        Object.keys(participants).forEach(peerId => {
            if (peerId === currentUser?.id) return;
            if (dismissedIssues.has(peerId)) return;

            const pc = peerConnectionsRef.current[peerId];
            const participant = participants[peerId];
            const lastHeartbeat = lastHeartbeatsRef.current[peerId] || 0;

            // Problema 1: En canal pero sin PeerConnection
            if (participant && !pc) {
                detectedIssues.push({
                    peerId,
                    peerName: participant.name,
                    issue: 'no_peer_connection',
                    detectedAt: now,
                });
            }

            // Problema 2: PeerConnection pero sin stream
            if (pc && pc.connectionState === 'connected' && !participant.cameraStream && !participant.screenStream) {
                detectedIssues.push({
                    peerId,
                    peerName: participant.name,
                    issue: 'no_stream',
                    detectedAt: now,
                });
            }

            // Problema 3: Timeout de heartbeat
            if (participant && lastHeartbeat > 0 && (now - lastHeartbeat > HEARTBEAT_TIMEOUT)) {
                detectedIssues.push({
                    peerId,
                    peerName: participant.name,
                    issue: 'heartbeat_timeout',
                    detectedAt: now,
                });
            }
        });

        setConnectionIssues(detectedIssues);
    }, [participants, currentUser, dismissedIssues, HEARTBEAT_TIMEOUT]);

    // Forzar reconexión
    const handleForceReconnect = useCallback(async (peerId: string) => {
        console.log(`[Force Reconnect] 🔄 Iniciando reconexión con ${peerId}`);

        // Cerrar PeerConnection existente
        const existingPc = peerConnectionsRef.current[peerId];
        if (existingPc) {
            if (existingPc.connectionState !== 'closed') {
                existingPc.close();
            }
            delete peerConnectionsRef.current[peerId];
        }

        // Limpiar candidatos ICE
        if (iceCandidatesQueueRef.current[peerId]) {
            iceCandidatesQueueRef.current[peerId] = [];
        }

        // Esperar un momento
        await new Promise(resolve => setTimeout(resolve, 500));

        // Crear nueva PeerConnection
        await setupPeerConnectionForPeer(peerId);

        // Limpiar issue
        setDismissedIssues(prev => new Set(prev).add(peerId));
        setConnectionIssues(prev => prev.filter(issue => issue.peerId !== peerId));
    }, [setupPeerConnectionForPeer]);

    // Descartar alerta
    const handleDismissIssue = useCallback((peerId: string) => {
        setDismissedIssues(prev => new Set(prev).add(peerId));
        setConnectionIssues(prev => prev.filter(issue => issue.peerId !== peerId));
    }, []);

    // Enviar heartbeats periódicamente
    useEffect(() => {
        const interval = setInterval(sendHeartbeat, HEARTBEAT_INTERVAL);
        sendHeartbeat(); // Enviar inmediatamente

        return () => clearInterval(interval);
    }, [sendHeartbeat, HEARTBEAT_INTERVAL]);

    // Detectar problemas periódicamente
    useEffect(() => {
        const interval = setInterval(detectConnectionIssues, 3000);
        detectConnectionIssues(); // Detectar inmediatamente

        return () => clearInterval(interval);
    }, [detectConnectionIssues]);

    // Listener para heartbeats
    useEffect(() => {
        const currentChannel = channelRef.current;
        if (!currentChannel || !currentUser) return;

        currentChannel.listenForWhisper('Heartbeat', ({ to, from, data }: any) => {
            if (to !== currentUser.id) return;
            lastHeartbeatsRef.current[from] = data.timestamp;
            console.log(`[Heartbeat] ✅ Recibido de ${from}`);
        });
    }, [channelRef, currentUser]);

    const toggleScreenShare = useCallback(async () => {
        if (!localStream) {
            console.warn("localStream no está disponible. No se puede iniciar/detener la compartición de pantalla.");
            return;
        }

        if (isSharingScreen) {
            // --- Lógica para DETENER la compartición de pantalla ---
            console.log("[toggleScreenShare] DETENIENDO compartición de pantalla...");
            if (screenShareStreamRef.current) {
                screenShareStreamRef.current.getTracks().forEach(track => track.stop());
                screenShareStreamRef.current = null;
            }

            Object.values(peerConnectionsRef.current).forEach(pc => {
                const peerId = Object.keys(peerConnectionsRef.current).find(key => peerConnectionsRef.current[key] === pc);
                if (!peerId) return;

                // Busca el sender de video (que actualmente está enviando la pantalla)
                // No uses screenShareSendersRef.current[peerId] si estás con replaceTrack, busca el sender activo.
                const videoSender = pc.getSenders().find(sender => sender.track?.kind === 'video' && sender.track?.id === (screenShareStreamRef.current?.getVideoTracks()[0]?.id || ''));
                const audioSender = pc.getSenders().find(sender => sender.track?.kind === 'audio' && sender.track?.id === (screenShareStreamRef.current?.getAudioTracks()[0]?.id || ''));

                // Prepara los tracks de la cámara/micrófono local para volver
                const cameraVideoTrack = localStream?.getVideoTracks()[0] || null;
                const cameraAudioTrack = localStream?.getAudioTracks()[0] || null;

                // REEMPLAZAR VIDEO
                if (videoSender) {
                    if (cameraVideoTrack && videoEnabled) {
                        // Reemplaza la pantalla por la cámara
                        videoSender.replaceTrack(cameraVideoTrack).catch(e => console.error("Error replacing screen video with camera:", e));
                        console.log(`[ScreenShare Stop] Replaced screen video track with camera for PC ${peerId}.`);
                    } else {
                        // Si no hay cámara activa, nulifica el track del sender de video
                        videoSender.replaceTrack(null).catch(e => console.error("Error nullifying screen video track:", e));
                        console.log(`[ScreenShare Stop] Nullified screen video track for PC ${peerId} (camera not active).`);
                    }
                } else {
                    // Caso de contingencia: Si no se encontró un sender de pantalla para reemplazar,
                    // pero la cámara local debería estar activa, asegúrate de que se añada.
                    const existingCameraSender = pc.getSenders().find(sender => sender.track?.kind === 'video' && sender.track?.id === cameraVideoTrack?.id);
                    if (!existingCameraSender && cameraVideoTrack && videoEnabled) {
                        pc.addTrack(cameraVideoTrack, localStream);
                        console.log(`[ScreenShare Stop] Added camera track back as no screen sender found for PC ${peerId}.`);
                    }
                }

                // REEMPLAZAR AUDIO (si la pantalla compartida tenía audio del sistema)
                if (audioSender) {
                    if (cameraAudioTrack && micEnabled) {
                        // Reemplaza el audio de la pantalla por el audio del micrófono
                        audioSender.replaceTrack(cameraAudioTrack).catch(e => console.error("Error replacing screen audio with mic:", e));
                        console.log(`[ScreenShare Stop] Replaced screen audio track with mic for PC ${peerId}.`);
                    } else {
                        // Si no hay micrófono activo, nulifica el track del sender de audio
                        audioSender.replaceTrack(null).catch(e => console.error("Error nullifying screen audio track:", e));
                        console.log(`[ScreenShare Stop] Nullified screen audio track for PC ${peerId} (mic not active).`);
                    }
                } else {
                    // Caso de contingencia para audio
                    const existingMicSender = pc.getSenders().find(sender => sender.track?.kind === 'audio' && sender.track?.id === cameraAudioTrack?.id);
                    if (!existingMicSender && cameraAudioTrack && micEnabled) {
                        pc.addTrack(cameraAudioTrack, localStream);
                        console.log(`[ScreenShare Stop] Added mic track back as no screen audio sender found for PC ${peerId}.`);
                    }
                }

                // Ya no es necesario usar screenShareSendersRef para remover, ya que estamos reemplazando.
                // Si screenShareSendersRef se usa en otra parte, ajusta su gestión.
            });

            if (localVideoRef.current && localStream) {
                localVideoRef.current.srcObject = localStream; // Vuelve a mostrar tu cámara
            }

            // Envía la señal de estado de compartición a todos los peers
            Object.keys(peerConnectionsRef.current).forEach(peerId => {
                sendSignal(peerId, { type: 'screenShareStatus', isSharing: false, from: currentUser?.id });
            });

            setIsSharingScreen(false);
            console.log("[toggleScreenShare] Detención de compartición finalizada.");
            return;

        } // Fin de la lógica de DETENER

        // --- Lógica para INICIAR la compartición de pantalla ---
        console.log("[toggleScreenShare] INICIANDO compartición de pantalla...");
        try {
            const screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
            screenShareStreamRef.current = screenStream;

            const screenVideoTrack = screenStream.getVideoTracks()[0];
            const screenAudioTrack = screenStream.getAudioTracks()[0];

            if (localVideoRef.current) {
                localVideoRef.current.srcObject = screenStream; // Muestra la pantalla localmente
            }

            Object.values(peerConnectionsRef.current).forEach(pc => {
                const peerId = Object.keys(peerConnectionsRef.current).find(key => peerConnectionsRef.current[key] === pc);
                if (!peerId) return;

                // ***** CAMBIO CLAVE AQUÍ: Buscar sender existente de video/audio y REEMPLAZAR su track *****
                // Este es el sender de la cámara local
                let videoSender = pc.getSenders().find(sender => sender.track?.kind === 'video');
                let audioSender = pc.getSenders().find(sender => sender.track?.kind === 'audio');

                // Manejo de VIDEO (Cámara -> Pantalla)
                if (videoSender) {
                    // SI YA HAY UN SENDER DE VIDEO, REEMPLAZA EL TRACK EXISTENTE POR EL DE LA PANTALLA
                    videoSender.replaceTrack(screenVideoTrack).catch(e => console.error("Error replacing camera video with screen:", e));
                    console.log(`[ScreenShare Start] Replaced existing video track with screen track for PC ${peerId}.`);
                } else {
                    // SI NO HAY UN SENDER DE VIDEO (ej. cámara apagada al inicio), AÑADE UNO NUEVO PARA LA PANTALLA
                    videoSender = pc.addTrack(screenVideoTrack, screenStream);
                    console.log(`[ScreenShare Start] Added NEW screen video track to PC for ${peerId} (no existing video sender).`);
                }

                // Manejo de AUDIO (Micrófono -> Audio de Pantalla)
                if (screenAudioTrack) { // Solo si la pantalla compartida tiene track de audio
                    if (audioSender) {
                        // SI YA HAY UN SENDER DE AUDIO, REEMPLAZA EL TRACK EXISTENTE POR EL DE LA PANTALLA
                        audioSender.replaceTrack(screenAudioTrack).catch(e => console.error("Error replacing mic audio with screen:", e));
                        console.log(`[ScreenShare Start] Replaced existing audio track with screen audio for PC ${peerId}.`);
                    } else {
                        // SI NO HAY UN SENDER DE AUDIO, AÑADE UNO NUEVO PARA EL AUDIO DE LA PANTALLA
                        audioSender = pc.addTrack(screenAudioTrack, screenStream);
                        console.log(`[ScreenShare Start] Added NEW screen audio track to PC for ${peerId} (no existing audio sender).`);
                    }
                } else if (audioSender) {
                    // Si la pantalla compartida NO tiene audio, pero ya estábamos enviando audio de micrófono,
                    // nulificamos el track de audio para dejar de enviar micrófono.
                    audioSender.replaceTrack(null).catch(e => console.error("Error nullifying audio track during screen share without audio:", e));
                    console.log(`[ScreenShare Start] Nullified audio track for PC ${peerId} (screen has no audio).`);
                }
                // screenShareSendersRef ya no es necesario aquí si usas replaceTrack en lugar de removeTrack.
                // Si lo usas para otra cosa, asegúrate de que no haya conflicto.
            });

            // Evento para detectar cuando el usuario detiene la compartición desde el control del navegador
            screenVideoTrack.onended = () => {
                console.log("[ScreenShare] Screen share ended by user (browser control).");
                toggleScreenShare(); // Llama a la misma función para la lógica de detención
            };

            // Enviar señal a los demás sobre el cambio de estado de compartición
            Object.keys(peerConnectionsRef.current).forEach(peerId => {
                sendSignal(peerId, { type: 'screenShareStatus', isSharing: true, from: currentUser?.id });
            });

            setIsSharingScreen(true);
            console.log("[toggleScreenShare] Inicio de compartición finalizado.");

        } catch (error) {
            console.error("Error sharing screen:", error);
            setIsSharingScreen(false);
            if (localVideoRef.current && localStream) {
                localVideoRef.current.srcObject = localStream;
            }
        }
    }, [isSharingScreen, localStream, sendSignal, currentUser, videoEnabled, micEnabled]); // ¡Asegúrate de que estas dependencias estén aquí!
    const [roomParticipantId, setRoomParticipantId] = useState<number | null>(null);
    useEffect(() => {
        const fetchRoomParticipantId = async () => {
            if (!roomId || !currentUser?.id) return;

            try {
                const response = await fetch(`${API_URL}/auth/room-participant?user_id=${currentUser.id}&room_id=${roomId}`, {
                    headers: {
                        Authorization: `Bearer ${currentUser.token}`,
                        Accept: 'application/json',
                    }
                });

                const data = await response.json();

                if (data?.id) {
                    //console.log('✅ room_participant_id obtenido:', data.id);
                    setRoomParticipantId(data.id);
                } else {
                    console.error('❌ No se encontró room_participant_id:', data);
                }
            } catch (error) {
                console.error('❌ Error al obtener room_participant_id:', error);
            }
        };

        fetchRoomParticipantId();
    }, [roomId, currentUser?.id]);
    if (!roomParticipantId) return;


    // Modifica handleEndCall para usar la nueva función de limpieza


    // Asegúrate de que este useEffect de limpieza SOLO se ejecute al desmontar el componente,
    // y que no interfiera con `handleEndCall`.


    if (loading) {
        return (
            <div className="flex items-center justify-center h-full text-white bg-gray-900">
                <BrandLoader label="Cargando sala de video..." tone="dark" size="lg" />
            </div>
        );
    }

    if (error) {
        return (
            <div className="flex items-center justify-center h-full text-red-500 bg-gray-900">
                <p>Error: {error}</p>
                <button onClick={() => navigate('/rooms')} className="ml-4 px-4 py-2 bg-orange-600 rounded">Volver a Salas</button>
            </div>
        );
    }

    // Obtenemos los IDs de los participantes del estado 'participants'
    //const allParticipants = Object.values(participants);

    // ... (imports y hooks se mantienen igual) ...
    // ... (resto del código) ...


    // ... (imports y hooks se mantienen igual) ...
    return (
        // Contenedor general que ocupa toda la pantalla (h-screen)
        // Ya tienes `h-screen` aquí cuando no está minimizado
        <div className={`flex bg-black text-white w-full max-w-full overflow-hidden ${isCallMinimized ? 'flex-col' : 'h-[100dvh] flex-col md:flex-row'}`}>

            <ScreenShareManager
                ref={screenShareManagerRef} // ¡Pasa el ref aquí!
                localStream={localStream}
                peerConnections={peerConnectionsRef.current} // Pasa el objeto actual de peerConnections
                currentUser={currentUser}
                sendSignal={sendSignal}
                onScreenShareStart={(stream) => {
                    setIsSharingScreen(true);
                    setLocalScreenShareStream(stream);
                }}
                onScreenShareStop={() => {
                    setIsSharingScreen(false);
                    setLocalScreenShareStream(null);
                }}
                videoEnabled={videoEnabled} // Necesario para la lógica de replaceTrack
                micEnabled={micEnabled}     // Necesario para la lógica de replaceTrack
            />

            {/* Connection Monitoring Alert */}
            <ConnectionAlert
                issues={connectionIssues}
                onReconnect={handleForceReconnect}
                onDismiss={handleDismissIssue}
            />



            {/* Contenedor principal de videos (siempre ocupa el espacio disponible) */}
            {/* Si NO está minimizado, queremos que esto ocupe todo el espacio principal */}
            {!isCallMinimized && (
                <div className="relative flex flex-1 min-w-0 min-h-0 flex-col bg-gray-950 overflow-hidden">
                    {isRecording && (
                        <div className="absolute top-3 left-3 z-30 flex items-center gap-1.5 bg-black/70 backdrop-blur px-3 py-1 rounded-full text-xs font-semibold">
                            <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
                            REC
                        </div>
                    )}
                    {/* Escenario de videos */}
                    <div className="flex-1 min-h-0 relative p-3 md:p-5 pb-24 flex flex-col">
                        {(() => {
                            if (mainDisplayStream) {
                                return (
                                    <>
                                        <div
                                            className="flex-1 min-h-0 w-full flex items-center justify-center bg-black rounded-2xl overflow-hidden ring-1 ring-white/10"
                                        >
                                            <RemoteVideo
                                                stream={mainDisplayStream.stream}
                                                participantId={mainDisplayStream.id}
                                                participantName={mainDisplayStream.name}
                                                videoEnabled={true} // El video principal siempre está "enabled" si lo muestras
                                                micEnabled={mainDisplayStream.stream.getAudioTracks().length > 0}
                                                isLocal={mainDisplayStream.isLocal}
                                                volume={0}
                                                isScreenShare={mainDisplayStream.type === 'screen'}
                                                fill={true}
                                                className="bg-black"
                                                // AÑADE ESTAS NUEVAS PROPS:
                                                onSelectMain={handleSelectMainStream}
                                                isSelectedMain={mainDisplayStream.id === manualMainStreamId}
                                                showSelectButton={false} // El video principal NO necesita un botón para seleccionarse a sí mismo
                                            />
                                        </div>

                                        {filteredThumbnailStreams.length > 0 && (
                                            <div ref={thumbnailsContainerRef} className="w-full flex gap-2 md:gap-3 flex-shrink-0 overflow-x-auto scrollbar-hide mt-3">
                                                {filteredThumbnailStreams.map((item) => {
                                                    const { type, stream, isLocal, id, name } = item;
                                                    const participantData = isLocal ? { videoEnabled, micEnabled } : participants[id.split('-')[0]] || { videoEnabled: true, micEnabled: true };
                                                    const thumbnailClasses = "flex-none w-32 h-20 sm:w-40 sm:h-24 md:w-48 md:h-28 rounded-xl overflow-hidden ring-1 ring-white/10";
                                                    return (
                                                        <div key={id} className={thumbnailClasses}>
                                                            <RemoteVideo
                                                                stream={stream}
                                                                participantId={id}
                                                                participantName={name}
                                                                videoEnabled={stream.getVideoTracks().length > 0 && participantData.videoEnabled}
                                                                micEnabled={stream.getAudioTracks().length > 0 && participantData.micEnabled}
                                                                isLocal={isLocal}
                                                                volume={0}
                                                                isScreenShare={type === 'screen'}
                                                                fill={true}
                                                                className="bg-black"
                                                                onSelectMain={handleSelectMainStream}
                                                                isSelectedMain={id === manualMainStreamId}
                                                                showSelectButton={true}
                                                            />
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </>
                                );
                            } else {
                                // Solo llamada (sin pantalla compartida): grilla tipo Google Meet con TODOS
                                // los participantes (los que tienen la cámara apagada aparecen como avatar).
                                const tiles: { id: string; name: string; stream: MediaStream | null; isLocal: boolean; videoEnabled: boolean; micEnabled: boolean }[] = [];
                                tiles.push({
                                    id: currentUser?.id || 'local',
                                    name: `${currentUser?.name || 'Tú'} (Tú)`,
                                    stream: localStream,
                                    isLocal: true,
                                    videoEnabled: !!localStream && videoEnabled,
                                    micEnabled,
                                });
                                Object.values(participants).forEach(p => {
                                    tiles.push({
                                        id: p.id,
                                        name: p.name,
                                        stream: p.cameraStream || null,
                                        isLocal: false,
                                        videoEnabled: !!p.cameraStream && p.videoEnabled,
                                        micEnabled: p.micEnabled,
                                    });
                                });
                                const n = tiles.length;
                                let gridColsClass = "grid-cols-1";
                                if (n === 2) gridColsClass = "grid-cols-1 sm:grid-cols-2";
                                else if (n <= 4) gridColsClass = "grid-cols-1 sm:grid-cols-2";
                                else if (n <= 9) gridColsClass = "grid-cols-2 sm:grid-cols-3";
                                else gridColsClass = "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4";

                                return (
                                    <div className="flex-1 min-h-0 flex items-center justify-center">
                                        <div className={`w-full h-full grid ${gridColsClass} gap-3 md:gap-4 auto-rows-fr`}>
                                            {tiles.map((t) => (
                                                <RemoteVideo
                                                    key={t.id}
                                                    stream={t.stream}
                                                    participantId={t.id}
                                                    participantName={t.name}
                                                    videoEnabled={t.videoEnabled}
                                                    micEnabled={t.micEnabled}
                                                    isLocal={t.isLocal}
                                                    volume={0}
                                                    isScreenShare={false}
                                                    fill={true}
                                                    className="bg-gray-900 ring-1 ring-white/10"
                                                    onSelectMain={handleSelectMainStream}
                                                    isSelectedMain={t.id === manualMainStreamId}
                                                    showSelectButton={false}
                                                />
                                            ))}
                                        </div>
                                    </div>
                                );
                            }

                        })()}
                    </div>

                    {/* ===== Barra de controles flotante (Meet style) ===== */}
                    <div className="absolute left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 md:gap-3 bg-gray-900/90 backdrop-blur-md px-3 py-2 rounded-full shadow-2xl ring-1 ring-white/10 max-w-[calc(100vw-1.5rem)]" style={{ bottom: 'max(1rem, env(safe-area-inset-bottom))' }}>
                        <button
                            onClick={toggleMic}
                            title={micEnabled ? 'Silenciar micrófono' : 'Activar micrófono'}
                            className={`w-11 h-11 md:w-12 md:h-12 rounded-full flex items-center justify-center transition ${micEnabled ? 'bg-gray-700 hover:bg-gray-600' : 'bg-red-600 hover:bg-red-700'}`}
                        >
                            {micEnabled ? <Mic size={20} /> : <MicOff size={20} />}
                        </button>

                        <button
                            onClick={toggleVideo}
                            title={videoEnabled ? 'Apagar cámara' : 'Encender cámara'}
                            className={`w-11 h-11 md:w-12 md:h-12 rounded-full flex items-center justify-center transition ${videoEnabled ? 'bg-gray-700 hover:bg-gray-600' : 'bg-red-600 hover:bg-red-700'}`}
                        >
                            {videoEnabled ? <Video size={20} /> : <VideoOff size={20} />}
                        </button>

                        <button
                            onClick={() => screenShareManagerRef.current?.toggleScreenShare()}
                            title={isSharingScreen ? 'Dejar de compartir pantalla' : 'Compartir pantalla'}
                            className={`w-11 h-11 md:w-12 md:h-12 rounded-full flex items-center justify-center transition ${isSharingScreen ? 'bg-blue-600 hover:bg-blue-700' : 'bg-gray-700 hover:bg-gray-600'}`}
                        >
                            <ScreenShare size={20} />
                        </button>

                        <button
                            onClick={() => setIsChatOpenDesktop(prev => !prev)}
                            title="Chat"
                            className={`w-11 h-11 md:w-12 md:h-12 rounded-full flex items-center justify-center transition ${isChatOpenDesktop ? 'bg-orange-600 hover:bg-orange-700' : 'bg-gray-700 hover:bg-gray-600'}`}
                        >
                            <MessageSquare size={20} />
                        </button>

                        <button
                            onClick={toggleMinimizeCall}
                            title="Minimizar llamada"
                            className="w-11 h-11 md:w-12 md:h-12 rounded-full items-center justify-center bg-gray-700 hover:bg-gray-600 transition hidden sm:flex"
                        >
                            <Minimize2 size={20} />
                        </button>

                        <div className="w-px h-7 bg-white/15 mx-0.5" />

                        <button
                            onClick={handleEndCall}
                            title="Salir de la llamada"
                            className="w-11 h-11 md:w-12 md:h-12 rounded-full flex items-center justify-center bg-red-600 hover:bg-red-700 transition"
                        >
                            <PhoneOff size={20} />
                        </button>
                    </div>
                </div>
            )}

            {/* ===== Panel de Chat ===== */}
            {!isCallMinimized && (
                <>
                    {/* Desktop: panel FIJO anclado al borde derecho (no empuja el layout → nunca se corta) */}
                    <div className={`hidden md:flex flex-col fixed top-0 right-0 bottom-0 z-40 w-80 max-w-[85vw] bg-gray-900 border-l border-gray-800 shadow-2xl overflow-hidden transition-transform duration-300 ease-in-out ${isChatOpenDesktop ? 'translate-x-0' : 'translate-x-full pointer-events-none'}`}>
                        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-800 flex-shrink-0">
                            <span className="font-semibold">Chat</span>
                            <button onClick={() => setIsChatOpenDesktop(false)} className="text-gray-400 hover:text-white" title="Cerrar chat">
                                <X size={18} />
                            </button>
                        </div>
                        <div className="flex-1 min-h-0 flex flex-col">
                            {isChatOpenDesktop && roomId && <ChatBox roomId={roomId} messages={chatMessages} setMessages={setChatMessages} />}
                        </div>
                    </div>

                    {/* Mobile: overlay a pantalla completa */}
                    {isChatOpenDesktop && (
                        <div className="md:hidden fixed inset-0 z-50 flex flex-col bg-gray-900">
                            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-800 flex-shrink-0">
                                <span className="font-semibold">Chat</span>
                                <button onClick={() => setIsChatOpenDesktop(false)} className="text-gray-400 hover:text-white" title="Cerrar chat">
                                    <X size={20} />
                                </button>
                            </div>
                            <div className="flex-1 min-h-0 flex flex-col">
                                {roomId && <ChatBox roomId={roomId} messages={chatMessages} setMessages={setChatMessages} />}
                            </div>
                        </div>
                    )}
                </>
            )}

            {/* --- WIDGET MINIMIZADO --- */}

            {/* Widget minimizado en DESKTOP (muestra cámaras y más controles) */}
            {isCallMinimized && (
                <div
                    ref={widgetDesktopRef}
                    className={`
                        hidden md:flex fixed z-40
                        w-[320px] h-[400px] rounded-lg shadow-xl overflow-hidden bg-gray-950 flex-col
                        transition-shadow duration-200 hover:shadow-2xl
                    `}
                    style={{
                        left: `${widgetPosition.x}px`,
                        top: `${widgetPosition.y}px`,
                    }}
                >
                    {/* Botón/barra de arrastre para DESKTOP (parte superior) - FUERA del div de videos */}
                    <div
                        className={`
                            flex justify-center items-center h-10 bg-gray-800 border-b border-gray-700
                            ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}
                        `}
                        onMouseDown={handleDragButtonMouseDown}
                        onTouchStart={handleDragButtonTouchStart}
                        title="Arrastrar widget"
                    >
                        <Move size={20} className="text-gray-400" />
                    </div>
                    {/* Contenido de videos en miniatura para desktop minimizado */}
                    <div className="flex-1 flex flex-col bg-gray-950 rounded-lg overflow-hidden p-2 pointer-events-none">
                        {/* Pantalla compartida principal en miniatura (si aplica) */}
                        {currentScreenShareStream && (
                            <div className="w-full h-3/4 mb-2 bg-gray-800 rounded-md flex items-center justify-center overflow-hidden">
                                <RemoteVideo
                                    stream={currentScreenShareStream}
                                    participantId={`${currentScreenShareOwnerId}-screen-mini`}
                                    participantName={currentScreenShareOwnerName}
                                    videoEnabled={true}
                                    micEnabled={currentScreenShareStream.getAudioTracks().length > 0}
                                    isLocal={isSharingScreen}
                                    volume={0}
                                    isScreenShare={true}
                                    className="w-full h-full object-contain"
                                />
                            </div>
                        )}

                        {/* <button
                            onClick={() => screenShareManagerRef.current?.toggleScreenShare()} // ¡LLAMADA CORREGIDA AQUÍ!
                            className="w-12 h-12 rounded-full flex items-center justify-center bg-gray-700 hover:bg-gray-600"
                            title={isSharingScreen ? 'Detener compartir pantalla' : 'Compartir pantalla'}
                        >
                            <ScreenShare size={20} />
                        </button>
                         */}

                        {/* Miniaturas de cámaras de participantes (local + remotos) Y OTRAS PANTALLAS COMPARTIDAS */}
                        <div className={`w-full ${currentScreenShareStream ? 'h-1/4' : 'flex-grow'} grid grid-cols-2 gap-1 overflow-y-auto`}>
                            {localStream && videoEnabled && (
                                <RemoteVideo
                                    stream={localStream}
                                    participantId={currentUser?.id || 'local-mini'}
                                    participantName={`${currentUser?.name || 'Tú'}`}
                                    videoEnabled={videoEnabled}
                                    micEnabled={micEnabled}
                                    isLocal={true}
                                    volume={volume}
                                    isScreenShare={false}
                                    className="w-full h-full object-contain bg-black rounded-sm"
                                />
                            )}

                            {Object.values(participants).map(participant => (
                                <React.Fragment key={participant.id + '-mini'}>
                                    {participant.cameraStream && participant.videoEnabled && (
                                        <RemoteVideo
                                            key={participant.id + '-camera-mini'}
                                            stream={participant.cameraStream!}
                                            participantId={participant.id}
                                            participantName={participant.name}
                                            videoEnabled={participant.videoEnabled}
                                            micEnabled={participant.micEnabled}
                                            isLocal={false}
                                            volume={0}
                                            isScreenShare={false}
                                            className="w-full h-full object-contain bg-black rounded-sm"
                                        />
                                    )}
                                    {participant.screenStream && participant.id !== currentScreenShareOwnerId && (
                                        <RemoteVideo
                                            key={participant.id + '-screen-mini'}
                                            stream={participant.screenStream!}
                                            participantId={participant.id}
                                            participantName={`${participant.name} (Pantalla)`}
                                            videoEnabled={true}
                                            micEnabled={participant.screenStream?.getAudioTracks().length > 0}
                                            isLocal={false}
                                            volume={0}
                                            isScreenShare={true}
                                            className="w-full h-full object-contain bg-black rounded-sm"
                                        />
                                    )}
                                </React.Fragment>
                            ))}

                            {!localStream && Object.values(participants).filter(p => p.cameraStream).length === 0 && !currentScreenShareStream && (
                                <div className="col-span-full flex flex-col items-center justify-center text-gray-500">
                                    <Users className="w-8 h-8 mb-2" />
                                    <p className="text-xs text-center">Nadie con video activo.</p>
                                </div>
                            )}
                        </div>
                    </div>
                    {/* Controles del widget minimizado grande (recuperados) */}
                    <div className="flex justify-center gap-2 p-3 bg-gray-800 border-t border-gray-700 flex-wrap pointer-events-auto">
                        <button
                            onClick={toggleMic}
                            className="w-10 h-10 rounded-full flex items-center justify-center bg-gray-700 hover:bg-gray-600"
                            title={micEnabled ? 'Silenciar micrófono' : 'Activar micrófono'}
                        >
                            {micEnabled ? <Mic size={18} /> : <MicOff size={18} />}
                        </button>
                        <button
                            onClick={toggleVideo}
                            className="w-10 h-10 rounded-full flex items-center justify-center bg-gray-700 hover:bg-gray-600"
                            title={videoEnabled ? 'Apagar cámara' : 'Encender cámara'}
                        >
                            {videoEnabled ? <Video size={18} /> : <VideoOff size={18} />}
                        </button>
                        {/* <button
                            onClick={() => screenShareManagerRef.current?.toggleScreenShare()} // ¡LLAMADA CORREGIDA AQUÍ!
                            className="w-12 h-12 rounded-full flex items-center justify-center bg-gray-700 hover:bg-gray-600"
                            title={isSharingScreen ? 'Detener compartir pantalla' : 'Compartir pantalla'}
                        >
                            <ScreenShare size={20} />
                        </button> */}

                        {/* {isTeacher && (
                           <button
                             onClick={toggleRecording}
                             className="w-10 h-10 rounded-full flex items-center justify-center bg-gray-700 hover:bg-gray-600"
                             title={isRecording ? 'Detener grabación' : 'Iniciar grabación'}
                           >
                             <StopCircle size={18} className={isRecording ? 'text-red-500' : ''} />
                           </button>
                         )} */}
                        <button
                            onClick={toggleMinimizeCall}
                            className="w-10 h-10 rounded-full flex items-center justify-center bg-gray-700 hover:bg-gray-600"
                            title="Maximizar llamada"
                        >
                            <Maximize2 size={18} />
                        </button>
                        <button
                            onClick={handleEndCall}
                            className="w-10 h-10 rounded-full flex items-center justify-center bg-red-600 hover:bg-red-700"
                            title="Colgar"
                        >
                            <PhoneOff size={18} />
                        </button>
                    </div>
                </div>
            )}

            {/* Widget minimizado en MOBILE (solo iconos y contador) */}
            {isCallMinimized && (
                <div
                    ref={widgetMobileRef}
                    className={`
                        md:hidden fixed z-50 flex flex-col p-2 bg-gray-900 rounded-lg shadow-lg
                        w-36 h-24
                        ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}
                    `}
                    style={{
                        left: widgetPosition.x === 0 ? 'auto' : `${widgetPosition.x}px`,
                        top: widgetPosition.y === 0 ? 'auto' : `${widgetPosition.y}px`,
                        right: widgetPosition.x === 0 ? '16px' : 'auto',
                        bottom: widgetPosition.y === 0 ? '16px' : 'auto',
                    }}
                >
                    {/* Botón de arrastre para MOBILE (en la parte superior para fácil acceso) - FUERA del div de contenido */}
                    <button
                        onMouseDown={handleDragButtonMouseDown}
                        onTouchStart={handleDragButtonTouchStart}
                        className={`absolute top-0 right-0 m-1 w-8 h-8 rounded-full flex items-center justify-center bg-blue-600 hover:bg-blue-700 z-10
                            ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}
                        `}
                        title="Arrastrar widget"
                    >
                        <Move size={14} />
                    </button>

                    {/* Contenido del widget minimizado */}
                    <div className="flex items-center justify-center flex-grow text-gray-400 text-sm pointer-events-none">
                        {currentScreenShareStream ? (
                            <div className="flex flex-col items-center">
                                <ScreenShare className="w-6 h-6 mb-1" />
                                <p>Compartiendo</p>
                            </div>
                        ) : (
                            <div className="flex flex-col items-center">
                                <Users className="w-6 h-6 mb-1" />
                                <p>{Object.keys(participants).length + (localStream && videoEnabled ? 1 : 0)} Usuarios</p>
                            </div>
                        )}
                    </div>
                    {/* Controles de minimizado */}
                    <div className="flex justify-center gap-1 mt-2 pointer-events-auto">
                        <button
                            onClick={toggleMinimizeCall}
                            className="w-8 h-8 rounded-full flex items-center justify-center bg-gray-700 hover:bg-gray-600"
                            title="Maximizar llamada"
                        >
                            <Maximize2 size={16} />
                        </button>
                        <button
                            onClick={handleEndCall}
                            className="w-8 h-8 rounded-full flex items-center justify-center bg-red-600 hover:bg-red-700"
                            title="Colgar"
                        >
                            <PhoneOff size={16} />
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

// Staging intentionally does not open WebRTC, even when the browser
// could reach public STUN/TURN independently of the site's CSP.
const StageVideoRoom: React.FC<VideoRoomProps> = (props) =>
    import.meta.env.VITE_ENGLISH_STAGING === 'true'
        ? <p>Las videollamadas están deshabilitadas en este entorno de pruebas.</p>
        : <VideoRoom {...props} />;

export default StageVideoRoom;