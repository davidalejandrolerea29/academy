import { useMemo, useState } from 'react';
import { AlertCircle, Banknote, CheckCircle2, Clock, GraduationCap, Users, Video } from 'lucide-react';
import ListPagination, { useListPagination } from '../../UI/ListPagination';
import { adminDate, Insights, stagePaymentLabels } from '../../../services/stageAdmin';

const n = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 });
function count(value: number | null | undefined) { return typeof value === 'number' && Number.isFinite(value) ? n.format(value) : 'Sin datos'; }
function money(value: number, currency: string) {
  try { return new Intl.NumberFormat('es-AR', { style: 'currency', currency, currencyDisplay: 'code' }).format(value / 100); } catch { return 'Sin datos'; }
}
export function Empty({children}: {children: React.ReactNode}) {
  return <div className="aa-empty">{children}</div>;
}
function Stat({ label, value, detail, icon }: { label: string; value: string; detail?: string; icon?: React.ReactNode }) {
  return <article className="aa-stat"><span className="aa-icon">{icon}</span><p>{label}</p><strong>{value}</strong>{detail && <small>{detail}</small>}</article>;
}
export function Finances({ data }: { data: Insights }) {
  const { finances: f } = data;
  const days = f.sandbox?.daily ?? [];
  const max = Math.max(1, ...days.map(d => d.amountCents));
  const movements = useListPagination(days.filter(d => d.captures > 0), data.period.month);
  return <>
    <div className="aa-stats">
      <Stat icon={<Banknote size={20}/>} label="Ingresos reales del mes" value={f.realRevenue ? money(f.realRevenue.amountCents, f.realRevenue.currency) : 'Sin datos'} detail="No incluye cobros Sandbox." />
      <Stat icon={<Users size={20}/>} label="Alumnos que pagaron" value={count(f.monthlyPayers)} detail="Pagos reales confirmados." />
      <Stat icon={<Clock size={20}/>} label="Alumnos en mora" value={count(f.debtors)} detail="Sin vencimientos registrados no se puede calcular." />
    </div>
    <section className="aa-card" aria-label="Estado de pago de alumnos">
      <div className="aa-kicker">Foto actual · no es un total del mes</div><h2>Estado de pago de alumnos</h2>
      <p>Usa los planes de este entorno, incluidos los activados con PayPal Sandbox. Estos estados no se cuentan como dinero ingresado ni como deuda real.</p>
      {f.studentStatuses ? <div className="aa-stats">
        <Stat icon={<CheckCircle2 size={20}/>} label={stagePaymentLabels.active} value={count(f.studentStatuses.active)}/>
        <Stat icon={<Clock size={20}/>} label={stagePaymentLabels.pending} value={count(f.studentStatuses.pending)}/>
        <Stat icon={<AlertCircle size={20}/>} label={stagePaymentLabels.overdue} value={count(f.studentStatuses.overdue)}/>
      </div> : <Empty>Estados de pago no disponibles.</Empty>}
    </section>
    <section className="aa-card">
      <div className="aa-kicker">Separado de los ingresos reales</div><h2>Movimientos PayPal Sandbox</h2>
      <p>Sirven para validar el flujo: no representan dinero ingresado ni se cuentan como pagos de alumnos.</p>
      {f.sandbox ? <>
        <p className="aa-chart-summary"><strong>{money(f.sandbox.totalCents, f.sandbox.currency)}</strong> · {count(f.sandbox.captures)} cobros simulados</p>
        {days.some(d => d.amountCents > 0) ? <>
          <figure className="aa-daily-chart" aria-label="Gráfico de cobros simulados por día; el detalle está debajo">
            {days.map(d => <div key={d.date} title={d.date + ': ' + money(d.amountCents, f.sandbox!.currency)}>
              <span style={{ '--bar': (d.amountCents / max * 100) + '%' } as React.CSSProperties}/><small aria-hidden="true">{Number(d.date.slice(-2))}</small>
            </div>)}
          </figure>
          <details className="aa-chart-detail"><summary>Ver movimientos por día</summary>
            <ul>{movements.items.map(d => <li key={d.date}>{d.date} · {money(d.amountCents, f.sandbox!.currency)} · {count(d.captures)} cobros simulados</li>)}</ul>
            <ListPagination controls={movements.controls} label="días con movimientos" />
          </details>
        </> : <Empty>No se registraron cobros simulados este mes.</Empty>}
      </> : <Empty>Datos de Sandbox no disponibles.</Empty>}
    </section>
  </>;
}
export function Courses({ data }: {data: Insights}) {
  const c = data.courses;
  const calls = useListPagination(c.upcomingCalls ?? [], data.period.month);
  return <>
    <div className="aa-stats">
      <Stat icon={<GraduationCap size={20}/>} label="Alumnos" value={count(c.students)} />
      <Stat icon={<Video size={20}/>} label="Clases agendadas" value={count(c.scheduledCalls)} detail="No incluye entrevistas." />
      <Stat icon={<Video size={20}/>} label="Clases con grabación disponible" value={count(c.recordedCalls)} />
      <Stat icon={<Clock size={20}/>} label="Minutos de grabación disponibles" value={count(c.recordedMinutes)} />
    </div>
    <section className="aa-card">
      <div className="aa-kicker">Clases y seguimiento</div><h2>Próximas videollamadas</h2>
      <p>Las grabaciones retenidas no representan un historial completo de clases realizadas.</p>
      {calls.controls.total ? <><ul className="aa-event-list">
        {calls.items.map(event => <li key={event.id}><Video size={19}/><div><strong>{event.title}</strong><small>{event.teacherName || 'Sin profesor asignado'}</small></div><time dateTime={event.startsAt}>{adminDate(event.startsAt)}</time></li>)}
      </ul><ListPagination controls={calls.controls} label="videollamadas" /></> : <Empty>No hay próximas videollamadas en este período.</Empty>}
    </section>
  </>;
}
export function Teachers({data}: {data: Insights}) {
  const [query, setQuery] = useState('');
  const [metric, setMetric] = useState<'students' | 'scheduledCalls' | 'recordedCalls' | 'recordedMinutes'>('scheduledCalls');
  const rows = useMemo(() => data.teachers.filter(t => t.name.toLocaleLowerCase('es').includes(query.toLocaleLowerCase('es').trim()))
    .sort((a, b) => (b[metric] ?? -1) - (a[metric] ?? -1) || a.name.localeCompare(b.name, 'es')), [data.teachers, metric, query]);
  const max = Math.max(1, ...rows.map(t => t[metric] ?? 0));
  const teachersPage = useListPagination(rows, JSON.stringify([data.period.month, query.trim().toLocaleLowerCase('es'), metric]));
  return <section className="aa-card">
    <div className="aa-kicker">Seguimiento por docente</div><h2>Actividad de profesores</h2>
    <p>Las clases y los minutos realizados solo reflejan grabaciones todavía disponibles.</p>
    <div className="aa-fields">
      <label>Buscar profesor<input type="search" placeholder="Nombre del profesor" value={query} onChange={e => setQuery(e.target.value)}/></label>
      <label>Ordenar por<select value={metric} onChange={e => setMetric(e.target.value as typeof metric)}>
        <option value="scheduledCalls">Clases agendadas</option><option value="recordedCalls">Clases con grabación</option><option value="recordedMinutes">Minutos de grabación</option><option value="students">Alumnos</option>
      </select></label>
    </div>
    {rows.length ? <><ul className="aa-teacher-bars" aria-label="Comparación por profesor">
      {rows.slice(0, 8).map(t => <li key={t.id}><span>{t.name}</span><span className="aa-track" aria-hidden="true"><i style={{width: ((t[metric] ?? 0) / max * 100) + '%'}}/></span><strong>{count(t[metric])}</strong></li>)}
    </ul><div className="aa-table"><table>
      <caption>Datos por profesor del mes</caption><thead><tr><th>Profesor</th><th>Alumnos</th><th>Agendadas</th><th>Con grabación</th><th>Minutos</th></tr></thead>
      <tbody>{teachersPage.items.map(t => <tr key={t.id}><th scope="row">{t.name}</th><td>{count(t.students)}</td><td>{count(t.scheduledCalls)}</td><td>{count(t.recordedCalls)}</td><td>{count(t.recordedMinutes)}</td></tr>)}</tbody>
    </table></div><ListPagination controls={teachersPage.controls} label="profesores" /></> : <Empty>{query.trim() ? 'No encontramos profesores con ese nombre.' : 'No hay profesores registrados en este entorno.'}</Empty>}
  </section>;
}
