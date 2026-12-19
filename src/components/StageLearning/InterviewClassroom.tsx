import { useEffect, useState } from 'react';
import { ArrowLeft, CalendarDays, Video } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { stageInterviewDestination } from '../../services/stageAdmin';
import { stageLearningRequest } from '../../services/stageLearning';
import InterviewVideo from './InterviewVideo';

type Appointment = { id: number; startsAt: string; endsAt: string };
const zone = 'America/Argentina/Buenos_Aires';
const dateFormat = new Intl.DateTimeFormat('es-AR', { dateStyle: 'full', timeZone: zone });
const timeFormat = new Intl.DateTimeFormat('es-AR', { timeStyle: 'short', hourCycle: 'h23', timeZone: zone });

export default function InterviewClassroom() {
  const { id } = useParams();
  const { currentUser } = useAuth();
  const token = currentUser?.token;
  const [state, setState] = useState<{ id?: string; token?: string; appointment?: Appointment }>({});
  const [retry, setRetry] = useState(0);
  const valid = stageInterviewDestination(id);
  const current = state.id === id && state.token === token;
  const appointment = valid && current ? state.appointment : undefined;
  useEffect(() => {
    if (!valid || !id || !token) return;
    const controller = new AbortController();
    setState({});
    stageLearningRequest<Appointment>('/interviews/' + id + '/join', { token, signal: controller.signal })
      .then(row => {
        if (String(row.id) !== id || !(Date.parse(row.endsAt) > Date.parse(row.startsAt))) throw new Error();
        if (!controller.signal.aborted) setState({ id, token, appointment: row });
      }).catch(() => {
        if (!controller.signal.aborted) setState({ id, token });
      });
    return () => controller.abort();
  }, [valid, id, token, retry]);

  return <main className="mx-auto max-w-4xl space-y-5 px-4 py-6 sm:px-7">
    <Link to="/plan-de-prueba" className="inline-flex items-center gap-2 text-sm font-semibold text-teal-800"><ArrowLeft size={16} aria-hidden="true"/> Volver a mi plan</Link>
    <header className="rounded-3xl bg-teal-950 p-6 text-white sm:p-8">
      <p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300"><Video size={17} aria-hidden="true"/> English New Path</p>
      <h1 className="text-3xl font-extrabold">Aula de entrevista</h1>
      <p className="mt-2 text-sm text-teal-50">Tu encuentro de bienvenida. Los horarios de clase se coordinan por separado.</p>
    </header>
    {!valid || !token || (current && !appointment) ? <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
      <p role="alert">No pudimos abrir esta entrevista con tu cuenta.</p>
      {valid && token && <button type="button" className="font-semibold text-teal-900 underline" onClick={() => setRetry(n => n + 1)}>Reintentar</button>}
    </div> : !appointment ? <p role="status">Buscando tu entrevista…</p> : <>
      <section className="flex items-start gap-3 rounded-2xl border border-teal-100 bg-teal-50 p-5 text-teal-950" aria-label="Horario reservado">
        <CalendarDays size={22} aria-hidden="true"/>
        <div><p className="font-semibold capitalize">{dateFormat.format(new Date(appointment.startsAt))}</p>
          <p className="text-sm">{timeFormat.format(new Date(appointment.startsAt))} a {timeFormat.format(new Date(appointment.endsAt))} · hora de Argentina</p></div>
      </section>
      <InterviewVideo key={id} id={appointment.id} token={token}/>
    </>}
  </main>;
}
