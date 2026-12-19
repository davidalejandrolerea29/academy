import { ChevronLeft, ChevronRight, GraduationCap, Video } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { AcademyCalendar, AcademyEvent, adminDate, adminDay, adminRequest } from '../../../services/stageAdmin';
import InterviewVideo, { interviewVideoEnabled } from '../../StageLearning/InterviewVideo';
import ListPagination, { useListPagination } from '../../UI/ListPagination';
import { Empty } from './insights';

const monthFmt = new Intl.DateTimeFormat('es-AR', {month:'long', year:'numeric', timeZone:'UTC'});
const dayFmt = new Intl.DateTimeFormat('es-AR', {dateStyle:'full', timeZone:'UTC'});
const utcDay = (d: Date) => d.toISOString().slice(0, 10);
const monthAt = (iso: string) => new Date(iso.slice(0, 7) + '-01T00:00:00Z');
function addMonth(month: Date, offset: number) {
  return new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + offset, 1));
}
function eventLabel(event: AcademyEvent) {
  if (event.type === 'interview') return 'Entrevista inicial';
  return event.status === 'elapsed' ? 'Clase · horario transcurrido' : 'Clase agendada';
}
export default function Agenda({ mode, token }: { mode: 'agenda' | 'interviews'; token: string }) {
  const [month, setMonth] = useState(() => monthAt(adminDay(new Date().toISOString())));
  const [day, setDay] = useState<string | null>(null);
  const [kind, setKind] = useState<'' | 'interview' | 'teacher_call' | 'elapsed'>('');
  const [result, setResult] = useState<{ key: string; data?: AcademyCalendar; error?: string }>();
  const [reload, setReload] = useState(0);
  const [videoId, setVideoId] = useState<string>();
  const start = utcDay(month);
  const end = utcDay(addMonth(month,1));
  const monthStart = new Date(start + 'T00:00:00Z');
  const padding = (monthStart.getUTCDay() + 6) % 7;
  const days = new Date(addMonth(month,1).getTime() - 86400000).getUTCDate();
  const key = mode + ':' + start + ':' + reload;
  const data = result?.key === key ? result.data : undefined;
  const error = result?.key === key ? result.error : undefined;

  useEffect(() => {
    const controller = new AbortController();
    const path = mode === 'interviews' ? '/interviews' : '/calendar';
    // UTC date-only bounds: include the first few UTC hours of the following
    // day, then only render the month in Argentina time (UTC−03:00).
    const extraUtcDay = utcDay(new Date(Date.parse(end) + 86400000));
    adminRequest<AcademyCalendar>(token, path + '?from=' + start + '&to=' + extraUtcDay, {signal: controller.signal})
      .then(data => { if (!controller.signal.aborted) {
        if (!Array.isArray(data.events)) throw new Error('No pudimos leer la agenda.');
        setResult({ key, data });
      } })
      .catch(e => { if (!controller.signal.aborted) setResult({ key, error: e.message }); });
    return () => controller.abort();
  }, [key, mode, start, end, token]);

  const groups = useMemo(() => {
    const groups = new Map<string, AcademyEvent[]>();
    for (const event of data?.events ?? []) {
      if (mode === 'interviews' && event.type !== 'interview') continue;
      if (kind === 'elapsed' && (event.type !== 'teacher_call' || event.status !== 'elapsed')) continue;
      if (kind && kind !== 'elapsed' && event.type !== kind) continue;
      const local = adminDay(event.startsAt);
      if (local < start || local >= end) continue;
      const group = groups.get(local) ?? [];
      group.push(event);
      groups.set(local, group);
    }
    return new Map([...groups].sort(([a], [b]) => a.localeCompare(b)).map(([d, events]) => [d, events.sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))]));
  }, [data, kind, mode, start, end]);

  const title = mode === 'interviews' ? 'Agenda de entrevistas' : 'Calendario académico';
  const matching = (day ? [...groups].filter(([d]) => d === day) : [...groups])
    .flatMap(([date, events]) => events.map(event => ({ date, event })));
  const paged = useListPagination(matching, JSON.stringify([mode, start, day, kind]));
  const visible = new Map<string, AcademyEvent[]>();
  for (const { date, event } of paged.items) {
    const events = visible.get(date) ?? [];
    events.push(event);
    visible.set(date, events);
  }
  const controls = {
    ...paged.controls,
    setPage: (page: number) => { setVideoId(undefined); paged.controls.setPage(page); },
    setSize: (size: typeof paged.controls.size) => { setVideoId(undefined); paged.controls.setSize(size); },
  };
  function move(offset: number) { setVideoId(undefined); setDay(null); setMonth(addMonth(month, offset)); }

  return <section className="aa-card" aria-busy={!data && !error}>
    <div className="aa-kicker">{mode === 'interviews' ? 'Ingreso de alumnos' : 'Entrevistas y clases'}</div>
    <h2>{title}</h2>
    <p>{mode === 'interviews' ? 'Reservas iniciales después de activar un plan. No descuentan clases.' : 'Por separado: entrevistas, clases agendadas y horarios ya transcurridos (no confirman asistencia).'} Horarios de Argentina (UTC−3).</p>
    <div className="aa-compact">
      {mode === 'agenda' && <label>Tipo de evento<select value={kind} onChange={e => { setVideoId(undefined); setKind(e.target.value as typeof kind); }}>
        <option value="">Todos</option><option value="interview">Entrevistas</option><option value="teacher_call">Clases</option><option value="elapsed">Clases con horario transcurrido</option>
      </select></label>}
      <button type="button" onClick={() => { setVideoId(undefined); setReload(reload + 1); }} className="aa-outline">Actualizar</button>
    </div>
    {mode === 'agenda' && data?.teacherCalendarAvailable === false && <p className="aa-failure">No hay una fuente disponible para las clases agendadas. Las entrevistas sí se muestran.</p>}
    {data?.truncated && <p className="aa-failure">La agenda alcanzó el límite de registros; puede haber más eventos en este mes.</p>}
    <div className="aa-agenda">
      <div className="aa-calendar">
        <div className="aa-month"><button type="button" onClick={() => move(-1)} aria-label="Mes anterior"><ChevronLeft size={20}/></button><strong aria-live="polite">{monthFmt.format(month)}</strong><button type="button" onClick={() => move(1)} aria-label="Mes siguiente"><ChevronRight size={20}/></button></div>
        <div className="aa-grid" role="group" aria-label="Días del mes">
          {['Lu','Ma','Mi','Ju','Vi','Sá','Do'].map(label => <span key={label}>{label}</span>)}
          {Array.from({length: padding}, (_, i) => <i aria-hidden="true" key={'gap-'+i}/>)}
          {Array.from({length: days}, (_, i) => {
            const iso = start.slice(0,8) + String(i+1).padStart(2,'0');
            const count = groups.get(iso)?.length ?? 0;
            return <button type="button" aria-pressed={day===iso} key={iso} className={count ? 'aa-has-event' : undefined} aria-label={dayFmt.format(new Date(iso + 'T00:00:00Z')) + (count ? ', eventos: ' + count : '')} onClick={() => { setVideoId(undefined); setDay(day === iso ? null : iso); }}>{i+1}{count > 0 && <i aria-hidden="true"/>}</button>;
          })}
        </div>
      </div>
      <div className="aa-agenda-events">
        <div className="aa-list-heading"><h3>{day ? dayFmt.format(new Date(day + 'T00:00:00Z')) : 'Todos los eventos del mes'}</h3>
          {day && <button type="button" onClick={() => { setVideoId(undefined); setDay(null); }} className="aa-outline">Ver todo el mes</button>}</div>
        {error ? <p className="aa-failure" role="alert">{error}</p> : !data ? <p role="status">Cargando agenda…</p> :
          visible.size ? <>{[...visible].map(([date, events]) => <section key={date}><h4>{dayFmt.format(new Date(date + 'T00:00:00Z'))}</h4>
            <ul className="aa-event-list">{events.map(event => <li key={event.id} data-kind={event.type}>
              {event.type === 'interview' ? <GraduationCap size={19}/> : <Video size={19}/>}
              <div><strong>{eventLabel(event)}</strong><small>{event.student?.name || (event.type === 'interview' ? 'Alumno sin nombre' : '')}{event.teacher?.name ? (event.student ? ' · ' : '') + event.teacher.name : (event.type === 'teacher_call' ? 'Sin profesor asignado' : '')}</small>
                {event.type === 'interview' && !interviewVideoEnabled && <small>Videollamada todavía sin enlace.</small>}
                {event.type === 'interview' && interviewVideoEnabled && /^interview-[1-9]\d{0,17}$/.test(event.id) &&
                  <button type="button" className="aa-outline mt-2" aria-expanded={videoId === event.id}
                    onClick={() => setVideoId(videoId === event.id ? undefined : event.id)}>
                    {videoId === event.id ? 'Cerrar sala' : 'Ver videollamada'}
                  </button>}</div>
              <time dateTime={event.startsAt}>{adminDate(event.startsAt, 'time')}{event.endsAt ? '–' + adminDate(event.endsAt, 'time') : ''}</time>
              {videoId === event.id && event.type === 'interview' && <div className="col-span-3"><InterviewVideo id={event.id.slice(10)} token={token}/></div>}
            </li>)}</ul>
          </section>)}<ListPagination controls={controls} label={mode === 'interviews' ? 'entrevistas' : 'eventos'} /></> : <Empty>{day ? 'No hay eventos para este día y filtro.' : 'No hay eventos para este mes y filtro.'}</Empty>}
      </div>
    </div>
  </section>;
}
