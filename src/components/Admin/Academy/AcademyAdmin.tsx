import { useEffect, useState } from 'react';
import { Banknote, CalendarDays, GraduationCap, LayoutDashboard, Users, Video } from 'lucide-react';
import { NavLink, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../../contexts/AuthContext';
import { adminRequest, Insights } from '../../../services/stageAdmin';
import Agenda from './agenda';
import { Courses, Finances, Teachers } from './insights';
import './academy-admin.css';

export const academySections = [
  { path: '/admin/entrevistas', label: 'Entrevistas', icon: Video, description: 'Consultá las primeras entrevistas de tus alumnos sin mezclarlas con sus clases.' },
  { path: '/admin/calendario', label: 'Calendario', icon: CalendarDays, description: 'Una agenda para separar entrevistas, clases agendadas y horarios ya transcurridos.' },
  { path: '/admin/finanzas', label: 'Finanzas', icon: Banknote, description: 'Seguimiento mensual de ingresos, pagos y vencimientos.' },
  { path: '/admin/cursadas', label: 'Cursadas', icon: GraduationCap, description: 'Acompañá las clases agendadas y la actividad con registro.' },
  { path: '/admin/profesores', label: 'Profesores', icon: Users, description: 'Compará el trabajo de cada docente dentro del período actual.' },
];

function InsightsPanel({token, path}: {token:string;path:string}) {
  const [result, setResult] = useState<{data?: Insights; error?: string; forReload: number}>();
  const [reload, setReload] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    adminRequest<Insights>(token, '/insights', {signal: controller.signal})
      .then(data => { if (!controller.signal.aborted) {
        if (!data.period || !data.finances || !data.courses || !Array.isArray(data.teachers)) throw new Error('No pudimos leer las métricas.');
        setResult({data, forReload: reload});
      } })
      .catch(e => { if (!controller.signal.aborted) setResult({error: e.message, forReload: reload}); });
    return () => controller.abort();
  }, [token, reload]);
  const current = result?.forReload === reload ? result : undefined;
  if (current?.error) return <section className="aa-card"><p className="aa-failure" role="alert">{current.error}</p><button type="button" className="aa-outline" onClick={() => setReload(reload+1)}>Reintentar</button></section>;
  if (!current?.data) return <section className="aa-card" role="status">Cargando métricas…</section>;
  const data = current.data;
  const month = new Date(data.period.month + '-01T12:00:00Z');
  return <>
    <div className="aa-period"><span>Período actual · {Number.isFinite(month.getTime()) ? new Intl.DateTimeFormat('es-AR', { month:'long',year:'numeric',timeZone:'UTC' }).format(month) : 'Sin fecha'} · Horarios de Argentina (UTC−3)</span>
      <button type="button" className="aa-outline" onClick={() => setReload(reload+1)}>Actualizar</button>
    </div>
    {path === '/admin/finanzas' ? <Finances data={data}/> : path === '/admin/cursadas' ? <Courses data={data}/> : <Teachers data={data}/>}
  </>;
}
export default function AcademyAdmin() {
  const { currentUser } = useAuth();
  const { pathname } = useLocation();
  const path = pathname.replace(/\/$/, '');
  const active = academySections.find(s => s.path === path);
  if (!active || !currentUser?.token || currentUser.role?.description !== 'Admin') return <Navigate to="/rooms" replace />;
  return <div className="aa-page" key={currentUser.id}>
    <header className="aa-hero"><div className="aa-kicker"><LayoutDashboard size={16}/> English New Path · Administración</div>
      <h1>{active.label}</h1><p>{active.description}</p><span className="aa-staging">Entorno de testing · Solo personal autorizado</span>
    </header>
    <nav className="aa-tabs" aria-label="Módulos de academia">
      {academySections.map(item => <NavLink end to={item.path} key={item.path}><item.icon size={17} aria-hidden="true"/>{item.label}</NavLink>)}
    </nav>
    {path === '/admin/entrevistas' || path === '/admin/calendario' ?
      <Agenda key={path} token={currentUser.token} mode={path === '/admin/entrevistas' ? 'interviews' : 'agenda'}/> :
      <InsightsPanel token={currentUser.token} path={path}/>}
  </div>;
}
