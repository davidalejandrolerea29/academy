import React from 'react';
import {
  BookOpen, CheckCircle2, Circle, Clock3, GraduationCap, LayoutDashboard, MessageSquare, Mic, MonitorPlay,
  PhoneOff, PlayCircle, Sparkles, Target, Video, Wifi,
} from 'lucide-react';
import { landingContent as c } from '../../content/landing';
import { tiltHandlers } from './effects';

const d = c.differentiators;

const Tags: React.FC<{ text: string; dark?: boolean }> = ({ text, dark }) => (
  <p className={'inline-flex max-w-full items-start gap-2 rounded-2xl px-3 py-1.5 text-[11px] font-bold uppercase leading-snug tracking-[0.16em] sm:rounded-full ' + (dark ? 'bg-white/10 text-amber-300' : 'bg-orange-100 text-orange-700')}>
    <Sparkles className="mt-px h-3.5 w-3.5 flex-shrink-0" /> <span>{text}</span>
  </p>
);

const Highlights: React.FC<{ items: string[]; dark?: boolean }> = ({ items, dark }) => (
  <ul className="mt-6 grid gap-2.5 sm:grid-cols-1">
    {items.map((h) => (
      <li key={h} className={'flex items-center gap-3 text-sm font-medium ' + (dark ? 'text-white/85' : 'text-gray-700')}>
        <CheckCircle2 className="h-5 w-5 flex-shrink-0 text-orange-500" /> {h}
      </li>
    ))}
  </ul>
);

/** Diferencial 1: captura real del portal dentro de un marco de navegador. */
const PortalShot: React.FC = () => (
  <div className="enp-reveal enp-reveal-right relative">
    <div className="absolute -inset-6 rounded-[2.5rem] bg-gradient-to-br from-cyan-200/60 via-white to-orange-200/60 blur-2xl" aria-hidden="true" />
    <div {...tiltHandlers} className="enp-card relative overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-[0_30px_80px_-30px_rgba(10,70,84,.55)]">
      <div className="flex items-center gap-2 border-b border-gray-100 bg-gray-50 px-4 py-2.5">
        <span className="h-3 w-3 rounded-full bg-red-400" /><span className="h-3 w-3 rounded-full bg-amber-400" /><span className="h-3 w-3 rounded-full bg-emerald-400" />
        <span className="ml-3 flex-1 truncate rounded-md bg-white px-3 py-1 text-xs text-gray-500 ring-1 ring-gray-200">portalnewpath.com/rooms</span>
      </div>
      <img src={d.portal.screenshotUrl} alt={d.portal.screenshotAlt} width={1600} height={911} loading="lazy" decoding="async" className="block h-auto w-full" />
    </div>
    <div className="enp-chip absolute -bottom-5 -left-3 flex items-center gap-2 rounded-2xl bg-[#0a4654] px-4 py-2.5 text-xs font-semibold text-white shadow-xl sm:-left-6">
      <Clock3 className="h-4 w-4 text-amber-300" /> Disponible 24/7
    </div>
  </div>
);

/** Diferencial 2: foto real de clase (cuando llegue) o vista ilustrativa de una clase 1 a 1. */
const OneToOneVisual: React.FC = () => {
  const photo = d.oneToOne.onlineClassPhotoUrl;
  if (photo) {
    return (
      <div className="enp-reveal enp-reveal-left relative">
        <div className="enp-frame">
          <img src={photo} alt={d.oneToOne.onlineClassPhotoAlt} loading="lazy" decoding="async" className="aspect-[4/3] w-full object-cover" />
        </div>
      </div>
    );
  }
  return (
    <div className="enp-reveal enp-reveal-left relative" aria-label="Vista ilustrativa de una clase online individual">
      <div className="absolute -inset-6 rounded-[2.5rem] bg-gradient-to-br from-orange-200/60 via-white to-cyan-200/60 blur-2xl" aria-hidden="true" />
      <div {...tiltHandlers} className="enp-card enp-hero-bg relative overflow-hidden rounded-3xl p-4 shadow-[0_30px_80px_-30px_rgba(10,70,84,.6)] sm:p-5">
        <div className="mb-3 flex items-center justify-between text-xs font-semibold text-white/80">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1">
            <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-400 opacity-75" /><span className="relative inline-flex h-2 w-2 rounded-full bg-red-500" /></span>
            Clase 1 a 1 · En vivo
          </span>
          <span className="inline-flex items-center gap-1.5 text-white/60"><Wifi className="h-3.5 w-3.5" /> 60 min</span>
        </div>
        <div className="relative aspect-[4/3] overflow-hidden rounded-2xl sm:aspect-[16/10] bg-gradient-to-br from-[#0f7285] to-[#062a33] ring-1 ring-white/10">
          <div className="enp-grid absolute inset-0 opacity-60" aria-hidden="true" />
          <div className="absolute inset-0 flex flex-col items-center justify-center pt-10 text-center sm:pt-0">
            <div className="relative h-20 w-20 sm:h-24 sm:w-24">
              <div className="absolute inset-0 animate-[spin_8s_linear_infinite] rounded-full bg-[conic-gradient(#e8a838,#22b3c4,#f2832a,#e8a838)] opacity-80" aria-hidden="true" />
              <div className="absolute inset-[3px] flex items-center justify-center rounded-full bg-[#0a4654]"><GraduationCap className="h-9 w-9 text-amber-300 sm:h-10 sm:w-10" /></div>
            </div>
            <p className="mt-3 text-sm font-bold text-white">Tu docente</p>
            <p className="hidden text-xs text-white/60 sm:block">Atención 100% personalizada</p>
          </div>
          <div className="absolute bottom-3 right-3 flex h-[28%] w-[26%] min-w-[84px] flex-col items-center justify-center rounded-xl border border-white/20 bg-[#041f27]/80 text-white backdrop-blur">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-orange-500 to-amber-400 text-xs font-extrabold">Vos</span>
          </div>
          <div className="absolute left-3 top-3 max-w-[62%] rounded-xl bg-white/95 px-3 py-2 text-left shadow-lg">
            <p className="text-[10px] font-bold uppercase tracking-wider text-orange-600">Objetivo de hoy</p>
            <p className="text-xs font-semibold text-[#0a4654]">Past simple en conversación real</p>
          </div>
        </div>
        <div className="mt-4 flex items-center justify-center gap-3">
          {[Mic, Video, MessageSquare, MonitorPlay].map((Icon, i) => (
            <span key={i} className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white ring-1 ring-white/15"><Icon className="h-4 w-4" /></span>
          ))}
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-red-500 text-white"><PhoneOff className="h-4 w-4" /></span>
        </div>
      </div>
      <p className="relative mt-3 text-center text-xs text-gray-400">Vista ilustrativa de una clase individual</p>
    </div>
  );
};

/** Diferencial 3: ejemplo ilustrativo de plan de aprendizaje personalizado. */
const PlanCard: React.FC = () => {
  const ex = d.plan.example;
  return (
    <div className="enp-reveal relative mt-8 rounded-3xl bg-white p-5 text-gray-800 shadow-[0_30px_80px_-30px_rgba(0,0,0,.6)] sm:p-6" style={{ '--rd': '150ms' } as React.CSSProperties}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-orange-600">{ex.student}</p>
          <p className="mt-1 flex items-center gap-2 text-2xl font-extrabold text-[#0a4654]">
            {ex.from} <span className="text-base text-orange-500">→</span> {ex.to}
          </p>
        </div>
        <span className="rounded-full border border-dashed border-gray-300 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-gray-500">{ex.label}</span>
      </div>
      <div className="mt-4 grid gap-2 text-sm text-gray-600 sm:grid-cols-2">
        <p className="flex items-start gap-2"><Target className="mt-0.5 h-4 w-4 flex-shrink-0 text-orange-500" />{ex.goal}</p>
        <p className="flex items-start gap-2"><Clock3 className="mt-0.5 h-4 w-4 flex-shrink-0 text-orange-500" />{ex.rhythm}</p>
      </div>
      <ol className="mt-5 space-y-3">
        {ex.units.map((u, i) => (
          <li key={u.title} className={'rounded-2xl border p-3 ' + (u.status === 'current' ? 'border-orange-200 bg-orange-50/60' : 'border-gray-100 bg-gray-50/60')}>
            <div className="flex items-center gap-3">
              {u.status === 'done'
                ? <CheckCircle2 className="h-5 w-5 flex-shrink-0 text-emerald-500" />
                : u.status === 'current'
                  ? <PlayCircle className="h-5 w-5 flex-shrink-0 text-orange-500" />
                  : <Circle className="h-5 w-5 flex-shrink-0 text-gray-300" />}
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-[#0a4654]">Unidad {i + 1} · {u.title}</p>
                <p className="text-xs text-gray-500">{u.detail}</p>
              </div>
              <span className="text-xs font-bold text-gray-500">{u.progress}%</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-gray-200">
              <div className="h-full rounded-full bg-gradient-to-r from-[#22b3c4] via-amber-400 to-orange-500" style={{ width: u.progress + '%' }} />
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
};

const PhoneVideo: React.FC = () => (
  <div className="enp-reveal enp-reveal-zoom relative mx-auto w-full max-w-[300px] lg:max-w-[330px]">
    <div className="enp-halo" aria-hidden="true" />
    <div className="relative rounded-[2.75rem] bg-[#0b1f26] p-2.5 shadow-[0_40px_90px_-25px_rgba(0,0,0,.8)] ring-1 ring-white/15">
      <div className="absolute left-1/2 top-2.5 z-10 h-5 w-24 -translate-x-1/2 rounded-b-2xl bg-[#0b1f26]" aria-hidden="true" />
      <div className="relative aspect-[9/16] overflow-hidden rounded-[2.2rem] bg-black">
        <video
          className="absolute inset-0 h-full w-full object-contain"
          src={d.plan.videoUrl}
          poster={d.plan.videoPoster}
          controls
          playsInline
          preload="metadata"
          aria-label="Video: Método Espejo Estructural"
        />
      </div>
    </div>
    <p className="relative mt-4 text-center text-sm text-white/70">{d.plan.videoCaption}</p>
  </div>
);

const Differentiators: React.FC = () => (
  <section id="diferenciales" className="relative scroll-mt-20 overflow-hidden bg-gradient-to-b from-white via-[#f3fafb] to-white py-20">
    <div className="enp-orb left-[-8rem] top-40 h-72 w-72 bg-cyan-200/50" aria-hidden="true" />
    <div className="enp-orb right-[-8rem] top-[45%] h-72 w-72 bg-orange-200/50" style={{ animationDelay: '-5s' }} aria-hidden="true" />
    <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
      <div className="enp-reveal mx-auto mb-16 max-w-2xl text-center">
        <p className="inline-flex items-center gap-2 rounded-full bg-orange-100 px-3 py-1 text-xs font-bold uppercase tracking-widest text-orange-700"><Sparkles className="h-3.5 w-3.5" /> {d.eyebrow}</p>
        <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-[#0a4654] sm:text-5xl">{d.title}</h2>
        <p className="mt-4 text-gray-600">{d.subtitle}</p>
      </div>

      {/* 1 · Portal propio */}
      <div className="grid items-center gap-12 md:grid-cols-[.9fr_1.1fr] lg:gap-16">
        <div className="enp-reveal enp-reveal-left">
          <Tags text={d.portal.tags} />
          <h3 className="mt-4 text-3xl font-extrabold tracking-tight text-[#0a4654] sm:text-4xl">{d.portal.title}</h3>
          <p className="mt-1 flex items-center gap-2 text-lg font-semibold text-orange-600"><LayoutDashboard className="h-5 w-5" /> {d.portal.subtitle}</p>
          <p className="mt-4 text-gray-600">{d.portal.text}</p>
          <Highlights items={d.portal.highlights} />
        </div>
        <PortalShot />
      </div>

      {/* 2 · Clases individuales */}
      <div className="mt-24 grid items-center gap-12 md:grid-cols-[1.05fr_.95fr] lg:gap-16">
        <div className="order-2 md:order-1"><OneToOneVisual /></div>
        <div className="enp-reveal enp-reveal-right order-1 md:order-2">
          <Tags text={d.oneToOne.tags} />
          <h3 className="mt-4 text-3xl font-extrabold tracking-tight text-[#0a4654] sm:text-4xl">{d.oneToOne.title}</h3>
          <p className="mt-1 flex items-center gap-2 text-lg font-semibold text-orange-600"><GraduationCap className="h-5 w-5" /> {d.oneToOne.subtitle}</p>
          <p className="mt-4 text-gray-600">{d.oneToOne.text}</p>
          <Highlights items={d.oneToOne.highlights} />
        </div>
      </div>

      {/* 3 · Planificación didáctica + video del Método Espejo Estructural */}
      <div className="enp-hero-bg relative mt-24 overflow-hidden rounded-[2rem] px-5 py-12 text-white sm:px-10 lg:px-14">
        <div className="enp-grid absolute inset-0" aria-hidden="true" />
        <div className="relative grid items-center gap-12 lg:grid-cols-[1.2fr_.8fr]">
          <div>
            <div className="enp-reveal">
              <Tags text={d.plan.tags} dark />
              <h3 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">{d.plan.title}</h3>
              <p className="mt-1 flex items-center gap-2 text-lg font-semibold text-amber-300"><BookOpen className="h-5 w-5" /> {d.plan.subtitle}</p>
              <p className="mt-4 text-white/75">{d.plan.text}</p>
            </div>
            <PlanCard />
          </div>
          <PhoneVideo />
        </div>
      </div>
    </div>
  </section>
);

export default Differentiators;
