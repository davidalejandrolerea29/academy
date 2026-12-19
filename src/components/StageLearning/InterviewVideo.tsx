import { useEffect, useRef, useState } from 'react';
import type { DailyCall, DailyParticipant } from '@daily-co/daily-js';
import { Camera, CameraOff, Mic, MicOff, PhoneOff, RefreshCw, Video } from 'lucide-react';
import { stageLearningRequest } from '../../services/stageLearning';

type Status = 'unavailable' | 'scheduled' | 'ready' | 'elapsed';
type VideoResponse = { videoStatus: Status; meeting?: { url: string; token: string; expiresAt: string } };
const host = (import.meta.env.VITE_ENGLISH_INTERVIEW_DAILY_HOST ?? '').trim().toLowerCase();
const configured = import.meta.env.VITE_ENGLISH_STAGING === 'true' && /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.daily\.co$/.test(host);
export const interviewVideoEnabled = configured;
const copies: Record<Status, string> = {
  unavailable: 'La entrevista está agendada. La videollamada todavía no está disponible.',
  scheduled: 'Podés entrar a partir de cinco minutos antes de la entrevista.',
  ready: 'La sala está lista. Entrás con cámara y micrófono apagados.',
  elapsed: 'El horario reservado ya terminó.',
};

function approvedMeeting(meeting: VideoResponse['meeting']) {
  if (!configured || typeof meeting?.url !== 'string' || typeof meeting.token !== 'string' ||
      !/^[A-Za-z0-9_.-]{16,4096}$/.test(meeting.token) ||
      !(Date.parse(meeting.expiresAt) > Date.now())) return undefined;
  try {
    const url = new URL(meeting.url);
    if (url.origin !== 'https://' + host || url.username || url.password ||
        !/^\/enp-stage-interview-[a-f0-9]{32}$/.test(url.pathname) ||
        meeting.url !== 'https://' + host + url.pathname) return undefined;
    return { url: url.href, token: meeting.token };
  } catch { return undefined; }
}

const action = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-teal-700 px-3 py-2 text-sm font-semibold text-teal-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-800 hover:bg-teal-50 disabled:opacity-60';
function Track({track, video, muted = false}: {track?: MediaStreamTrack; video: boolean; muted?: boolean}) {
  const ref = useRef<HTMLMediaElement | null>(null);
  useEffect(() => {
    const element = ref.current;
    if (!track || !element) return;
    element.srcObject = new MediaStream([track]);
    void element.play().catch(() => undefined);
    return () => { element.srcObject = null; };
  }, [track]);
  if (!track) return null;
  if (video) return <video ref={el => { ref.current = el; }} className="aspect-video w-full object-cover" muted playsInline autoPlay />;
  return <audio ref={el => { ref.current = el; }} autoPlay muted={muted}/>;
}
function Person({person}: {person: DailyParticipant}) {
  const video = person.tracks.video;
  const audio = person.tracks.audio;
  return <article className="min-w-0 overflow-hidden rounded-xl bg-slate-900 text-white">
    {video.state === 'playable' ? <Track track={video.persistentTrack ?? video.track} video muted /> : <div className="grid aspect-video place-items-center text-slate-200"><CameraOff size={24} aria-label="Cámara apagada"/></div>}
    {!person.local && audio.state === 'playable' && <Track track={audio.persistentTrack ?? audio.track} video={false}/>}
    <p className="truncate px-3 py-2 text-sm text-white">{person.local ? 'Vos' : person.user_name || 'Participante'}</p>
  </article>;
}

export default function InterviewVideo({id, token}: {id: number | string; token: string}) {
  const path = /^\d{1,18}$/.test(String(id)) ? '/interviews/' + id + '/join' : '';
  const [status, setStatus] = useState<Status>();
  const [pending, setPending] = useState(false);
  const [inCall, setInCall] = useState(false);
  const [participants, setParticipants] = useState<DailyParticipant[]>([]);
  const [message, setMessage] = useState('');
  const call = useRef<DailyCall>();
  const generation = useRef(0);
  const request = useRef<AbortController>();
  const busy = useRef(false);

  function closeCall() {
    const instance = call.current;
    call.current = undefined;
    if (instance) void instance.destroy().catch(() => undefined);
  }
  async function check() {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setMessage('');
    setStatus(undefined);
    try {
      const data = await stageLearningRequest<VideoResponse>(path, {token, signal: controller.signal});
      if (!controller.signal.aborted) setStatus(data.videoStatus in copies ? data.videoStatus : 'unavailable');
    } catch {
      if (!controller.signal.aborted) { setStatus('unavailable'); setMessage('No pudimos consultar la sala. Reintentá en un momento.'); }
    }
  }
  useEffect(() => {
    setInCall(false);
    setPending(false);
    setParticipants([]);
    if (configured && path) void check();
    return () => { generation.current++; busy.current = false; request.current?.abort(); closeCall(); };
  // A change of authorized identity, reservation or page cancels any pending call.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, token]);

  async function join() {
    if (busy.current || status !== 'ready') return;
    busy.current = true;
    const attempt = ++generation.current;
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    setMessage('');
    try {
      const result = await stageLearningRequest<VideoResponse>(path, {token, signal: controller.signal, post: true});
      if (generation.current !== attempt) return;
      if (result.videoStatus !== 'ready') { setStatus(result.videoStatus in copies ? result.videoStatus : 'unavailable'); return; }
      const credentials = approvedMeeting(result.meeting);
      if (!credentials) throw new Error('invalid-meeting');
      const { default: Daily } = await import('@daily-co/daily-js');
      if (generation.current !== attempt) return;
      const instance = Daily.createCallObject();
      call.current = instance;
      const current = () => generation.current === attempt && call.current === instance;
      const sync = () => {
        if (!current()) return;
        setParticipants(Object.values(instance.participants()).filter(Boolean));
      };
      const end = (notice: string) => { if (current()) {
        setInCall(false); setParticipants([]); setMessage(notice); closeCall();
      } };
      instance.on('participant-joined', sync).on('participant-updated', sync).on('participant-left', sync)
        .on('track-started', sync).on('track-stopped', sync)
        .on('camera-error', () => { if (current()) setMessage('Revisá los permisos de cámara y micrófono del navegador.'); })
        .on('left-meeting', () => end('Saliste de la videollamada.'))
        .on('error', () => end('No pudimos mantener la conexión. Podés volver a intentar.'));
      await instance.join({ ...credentials, startAudioOff:true, startVideoOff:true });
      if (current()) { sync(); setInCall(true); }
    } catch {
      if (generation.current === attempt) {
        closeCall();
        setInCall(false);
        setMessage('No pudimos abrir la sala. Actualizá su estado y volvé a intentar.');
      }
    } finally {
      if (generation.current === attempt) { busy.current = false; setPending(false); }
    }
  }

  if (!configured || !path) return <p className="rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-950">{copies.unavailable}</p>;
  const local = participants.find(p => p.local);
  const hasAudio = local?.tracks.audio.state === 'playable';
  const hasVideo = local?.tracks.video.state === 'playable';
  return <section aria-label="Videollamada de entrevista" className="space-y-3 rounded-xl border border-teal-100 bg-white p-3 text-left">
    <h3 className="flex items-center gap-2 text-base font-bold text-teal-950"><Video size={19}/> Videollamada de entrevista</h3>
    {message && <p role="status" className="text-sm text-slate-700">{message}</p>}
    {!inCall && <>
      <p className="my-2 text-sm text-slate-700">{status ? copies[status] : 'Consultando el estado de la sala…'}</p>
      <div className="flex flex-wrap gap-2">
        {status === 'ready' && <button className={action} type="button" disabled={pending} onClick={() => void join()}>{pending ? 'Conectando…' : 'Entrar a la videollamada'}</button>}
        <button className={action} type="button" disabled={!status || pending} onClick={() => void check()}><RefreshCw size={17}/> Actualizar estado</button>
      </div>
    </>}
    {inCall && <>
      <p role="status" className="text-sm text-slate-700">{participants.length < 2 ? 'Conectado. Esperando a la otra persona…' : 'Videollamada conectada.'}</p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">{participants.map(p => <Person key={p.session_id} person={p}/>)}</div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={action} onClick={() => call.current?.setLocalAudio(!hasAudio)}>{hasAudio ? <Mic size={17}/> : <MicOff size={17}/>} {hasAudio ? 'Silenciar micrófono' : 'Activar micrófono'}</button>
        <button type="button" className={action} onClick={() => call.current?.setLocalVideo(!hasVideo)}>{hasVideo ? <Camera size={17}/> : <CameraOff size={17}/>} {hasVideo ? 'Apagar cámara' : 'Activar cámara'}</button>
        <button type="button" className={action} onClick={() => { closeCall(); setInCall(false); setParticipants([]); void check(); }}><PhoneOff size={17}/> Salir</button>
      </div>
    </>}
  </section>;
}
