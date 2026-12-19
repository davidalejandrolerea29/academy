import React, { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, BookOpen, Briefcase, CalendarClock, ChevronDown, GraduationCap, LogIn, Menu, Quote,
  Sparkles, Star, Users, Video, X,
} from 'lucide-react';
import logo from '../../assets/logo.png';
import mascota from '../../assets/mascota-aguila.webp';
import { buildWhatsAppUrl, ENP_SELECT_PROGRAM_EVENT, landingContent as c, WHATSAPP_NUMBER } from '../../content/landing';
import { useDocumentMeta } from '../../hooks/useDocumentMeta';
import Differentiators from './Differentiators';
import InquiryForm from './InquiryForm';
import WhatsAppButton from './WhatsAppButton';
import PathyWidget from './PathyWidget';
import { tiltHandlers, useCountUp, useParallax, useRevealAll, useScrolled, useScrollProgress } from './effects';
import './landing.css';

const programIcons = [Users, GraduationCap, Briefcase, BookOpen];

const navLinks = [
  { href: '#diferenciales', label: 'Diferenciales' },
  { href: '#programas', label: 'Programas' },
  { href: '#metodologia', label: 'Metodología' },
  ...(c.showTeachers ? [{ href: '#docentes', label: 'Docentes' }] : []),
  { href: '#preguntas', label: 'Preguntas' },
  { href: '#inscripcion', label: 'Inscripción' },
];

const marqueeWords = ['Speaking', 'Listening', 'Grammar', 'Vocabulary', 'Business English', 'Exam prep', 'Kids & Teens', 'Conversation', 'Pronunciation'];

const SectionTitle: React.FC<{ eyebrow: string; title: string; subtitle?: string; dark?: boolean }> = ({ eyebrow, title, subtitle, dark }) => (
  <div className="enp-reveal mx-auto mb-12 max-w-2xl text-center">
    <p className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-widest ${dark ? 'bg-white/10 text-amber-300' : 'bg-orange-100 text-orange-700'}`}>
      <Sparkles className="h-3.5 w-3.5" /> {eyebrow}
    </p>
    <h2 className={`mt-4 text-3xl font-extrabold tracking-tight sm:text-5xl ${dark ? 'text-white' : 'text-[#0a4654]'}`}>{title}</h2>
    {subtitle && <p className={`mt-4 ${dark ? 'text-white/70' : 'text-gray-600'}`}>{subtitle}</p>}
  </div>
);

const Counter: React.FC<{ to: number; suffix?: string; prefix?: string }> = ({ to, suffix = '', prefix = '' }) => {
  const { ref, value } = useCountUp(to);
  return <span ref={ref}>{prefix}{value}{suffix}</span>;
};

/** Partículas con posiciones fijas (deterministas, sin layout shift). */
const Particles: React.FC = () => {
  const items = useMemo(() => Array.from({ length: 18 }, (_, i) => ({
    left: `${(i * 53) % 100}%`, s: `${3 + (i % 4) * 2}px`, d: `${10 + (i % 6) * 2.5}s`, delay: `${(i * 0.9) % 12}s`, x: `${((i % 5) - 2) * 30}px`,
  })), []);
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {items.map((p, i) => (
        <span key={i} className="enp-particle" style={{ left: p.left, '--s': p.s, '--d': p.d, '--delay': p.delay, '--x': p.x } as React.CSSProperties} />
      ))}
    </div>
  );
};

const LandingPage: React.FC = () => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const mascotRef = useParallax<HTMLDivElement>(14);
  const scrolled = useScrolled(20);
  useRevealAll(rootRef);
  useScrollProgress(progressRef);

  useDocumentMeta(
    `${c.brand} · ${c.tagline}`,
    'Clases de inglés online individuales 1 a 1 en vivo, con portal propio y plan de aprendizaje personalizado. Consultá e inscribite en English New Path.',
  );

  const titleWords = c.hero.title.split(' ');

  return (
    <div ref={rootRef} className="enp min-h-screen bg-white text-gray-800">
      <div ref={progressRef} className="enp-progress" aria-hidden="true" />

      {/* Navegación */}
      <header className={`fixed inset-x-0 top-0 z-40 transition-all duration-500 ${scrolled ? 'bg-[#041f27]/80 shadow-lg shadow-black/20 backdrop-blur-xl' : 'bg-transparent'}`}>
        <nav className={`mx-auto flex max-w-6xl items-center justify-between px-4 transition-all duration-500 sm:px-6 ${scrolled ? 'py-2' : 'py-4'}`}>
          <a href="#inicio" className="group flex items-center gap-2">
            <img src={logo} alt="Logo English New Path" width={40} height={40} className="h-10 w-10 rounded-full object-contain ring-2 ring-white/20 transition-transform duration-500 group-hover:rotate-[360deg]" />
            <span className="font-bold text-white">{c.brand}</span>
          </a>
          <div className="hidden items-center gap-7 md:flex">
            {navLinks.map((l) => (
              <a key={l.href} href={l.href} className="enp-navlink text-sm font-medium text-white/80 transition-colors hover:text-white">{l.label}</a>
            ))}
            <Link to="/login" className="enp-btn enp-btn-primary enp-shimmer flex items-center gap-2 rounded-full px-5 py-2 text-sm font-semibold">
              <LogIn className="h-4 w-4" /> Ingresar al portal
            </Link>
          </div>
          <button
            type="button"
            className="rounded-md p-2 text-white md:hidden"
            aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
          >
            {menuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </nav>
        <div className={`grid transition-all duration-500 md:hidden ${menuOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}>
          <div className="overflow-hidden">
            <div className="border-t border-white/10 bg-[#041f27]/95 px-4 pb-4 backdrop-blur-xl">
              {navLinks.map((l) => (
                <a key={l.href} href={l.href} onClick={() => setMenuOpen(false)} className="block py-2.5 text-white/90">{l.label}</a>
              ))}
              <Link to="/login" className="enp-btn enp-btn-primary mt-2 flex items-center justify-center gap-2 rounded-full px-4 py-2.5 font-semibold">
                <LogIn className="h-4 w-4" /> Ingresar al portal
              </Link>
            </div>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section id="inicio" className="enp-hero-bg relative overflow-hidden text-white">
          <div className="enp-grid absolute inset-0" aria-hidden="true" />
          <div className="enp-orb left-[-6rem] top-24 h-72 w-72 bg-cyan-400/40" aria-hidden="true" />
          <div className="enp-orb bottom-[-4rem] right-[-4rem] h-80 w-80 bg-orange-500/40" style={{ animationDelay: '-6s' }} aria-hidden="true" />
          <Particles />

          <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 pb-20 pt-28 sm:px-6 md:grid-cols-[1.1fr_.9fr] md:pb-28 md:pt-36">
            <div>
              <p className="enp-reveal mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-1.5 text-xs font-semibold text-amber-200 backdrop-blur">
                <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-300 opacity-75" /><span className="relative inline-flex h-2 w-2 rounded-full bg-amber-300" /></span>
                {c.tagline}
              </p>
              <h1 className="text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-6xl">
                {titleWords.map((w, i) => {
                  const highlight = /^(vivo,?|ritmo)$/i.test(w);
                  return (
                    <React.Fragment key={i}>
                      <span className={`enp-word ${highlight ? 'enp-gradient-text' : ''}`} style={{ '--wd': `${150 + i * 70}ms` } as React.CSSProperties}>{w}</span>{' '}
                    </React.Fragment>
                  );
                })}
              </h1>
              <p className="enp-reveal mt-6 max-w-xl text-lg text-white/75" style={{ '--rd': '500ms' } as React.CSSProperties}>{c.hero.subtitle}</p>
              <div className="enp-reveal mt-9 flex flex-col gap-3 sm:flex-row" style={{ '--rd': '650ms' } as React.CSSProperties}>
                <a href="#inscripcion" className="enp-btn enp-btn-primary enp-shimmer enp-pulse group inline-flex items-center justify-center gap-2 rounded-full px-7 py-3.5 font-bold">
                  {c.hero.primaryCta} <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
                </a>
                <a
                  href={WHATSAPP_NUMBER ? buildWhatsAppUrl('Hola English New Path, tengo una consulta.') : '#inscripcion'}
                  {...(WHATSAPP_NUMBER ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                  className="enp-btn inline-flex items-center justify-center rounded-full border border-white/25 bg-white/5 px-7 py-3.5 font-semibold text-white backdrop-blur hover:bg-white/15"
                >
                  {c.hero.secondaryCta}
                </a>
              </div>
              <p className="enp-reveal mt-5 text-sm text-white/60" style={{ '--rd': '800ms' } as React.CSSProperties}>
                ¿Ya eres alumno? <Link to="/login" className="font-semibold text-amber-300 hover:underline">Ingresa al portal</Link>
                {import.meta.env.VITE_ENGLISH_STAGING === 'true' && <>
                  {' · '}<Link to="/registro-prueba" className="font-semibold text-amber-300 hover:underline">Crear cuenta de alumno</Link>
                </>}
              </p>
            </div>

            {/* Mascota */}
            <div className="relative mx-auto w-full max-w-[280px] sm:max-w-[330px] md:max-w-[320px] lg:max-w-[350px]">
              <div ref={mascotRef} className="will-change-transform">
                <div className="enp-float relative">
                  <div className="enp-halo" aria-hidden="true" />
                  <div className="enp-ring -inset-6" aria-hidden="true" />
                  <div className="enp-ring -inset-12 opacity-60" style={{ animationDirection: 'reverse' }} aria-hidden="true" />
                  <div className="enp-frame">
                    <img src={mascota} alt="Mascota de English New Path: un águila con gorra y buzo New Path" width={640} height={1197} {...({ fetchpriority: "high" } as Record<string, string>)} decoding="async" className="aspect-[640/1197]" />
                    <div className="enp-shine" aria-hidden="true" />
                  </div>
                  <div className="enp-bubble absolute -left-4 top-8 rounded-2xl rounded-bl-sm bg-white px-4 py-2.5 text-sm font-bold text-[#0a4654] shadow-xl sm:-left-14">
                    Hi! Let&apos;s practice! <span aria-hidden="true">👋</span>
                  </div>
                  <div className="enp-chip enp-glass absolute -right-3 bottom-24 flex items-center gap-2 rounded-2xl px-3 py-2 text-xs font-semibold text-white shadow-xl sm:-right-10" style={{ animationDelay: '-2s' }}>
                    <Video className="h-4 w-4 text-amber-300" /> {c.stats[0]?.value}
                  </div>
                  <div className="enp-chip enp-glass absolute -left-3 bottom-8 flex items-center gap-2 rounded-2xl px-3 py-2 text-xs font-semibold text-white shadow-xl sm:-left-12" style={{ animationDelay: '-3.5s' }}>
                    <CalendarClock className="h-4 w-4 text-cyan-300" /> {c.stats[1]?.value}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Stats */}
          <div className="relative mx-auto -mt-4 max-w-6xl px-4 pb-16 sm:px-6">
            <div className="grid gap-4 sm:grid-cols-3">
              {c.stats.map((s, i) => {
                const Icon = [Video, CalendarClock, GraduationCap][i] ?? Video;
                return (
                  <div key={s.value} {...tiltHandlers} className="enp-card enp-glass enp-reveal flex items-center gap-4 rounded-2xl p-5" style={{ '--rd': `${i * 120}ms` } as React.CSSProperties}>
                    <div className="enp-icon flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-amber-400 shadow-lg shadow-orange-500/30">
                      <Icon className="h-6 w-6 text-white" />
                    </div>
                    <div>
                      <p className="text-2xl font-extrabold text-white">{i === 0 && s.value.startsWith('100%') ? <><Counter to={100} suffix="%" /> online</> : s.value}</p>
                      <p className="text-sm text-white/65">{s.label}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Ola inferior */}
          <svg className="relative block h-12 w-full text-white sm:h-20" viewBox="0 0 1440 80" preserveAspectRatio="none" aria-hidden="true">
            <path fill="currentColor" d="M0,48 C240,88 480,8 720,32 C960,56 1200,80 1440,40 L1440,80 L0,80 Z" />
          </svg>
        </section>

        {/* Marquee */}
        <div className="enp-marquee overflow-hidden border-y border-orange-100 bg-white py-5" aria-hidden="true">
          <div className="enp-marquee-track">
            {[...marqueeWords, ...marqueeWords].map((w, i) => (
              <span key={i} className="mx-6 inline-flex items-center gap-6 whitespace-nowrap text-xl font-extrabold uppercase tracking-wider text-[#0a4654]/80 sm:text-2xl">
                {w} <Star className="h-5 w-5 fill-amber-400 text-amber-400" />
              </span>
            ))}
          </div>
        </div>

        {/* Diferenciales: portal propio, clases individuales y planificación didáctica */}
        <Differentiators />

        {/* Programas */}
        <section id="programas" className="relative mx-auto max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6">
          <SectionTitle eyebrow="Programas" title="Un plan para cada objetivo" />
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {c.programs.map((p, i) => {
              const Icon = programIcons[i % programIcons.length];
              return (
                <article
                  key={p.title}
                  {...tiltHandlers}
                  className="enp-card enp-reveal group flex flex-col overflow-hidden rounded-3xl border border-gray-100 bg-white p-6 shadow-[0_10px_40px_-15px_rgba(10,70,84,.25)] hover:border-orange-200 hover:shadow-[0_25px_50px_-15px_rgba(242,131,42,.35)]"
                  style={{ '--rd': `${i * 110}ms` } as React.CSSProperties}
                >
                  <div className="absolute -right-10 -top-10 h-28 w-28 rounded-full bg-gradient-to-br from-cyan-100 to-orange-100 opacity-70 transition-transform duration-500 group-hover:scale-150" aria-hidden="true" />
                  <div className="enp-icon relative flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0f7285] to-[#0a4654] shadow-lg shadow-cyan-900/20">
                    <Icon className="h-6 w-6 text-white" />
                  </div>
                  <h3 className="relative mt-5 text-lg font-bold text-[#0a4654]">{p.title}</h3>
                  <p className="relative mt-2 flex-1 text-sm text-gray-600">{p.description}</p>
                  <ul className="relative mt-4 space-y-1.5 text-sm text-gray-500">
                    {p.details.map((d) => (
                      <li key={d} className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-orange-500" />{d}</li>
                    ))}
                  </ul>
                  <a
                    href="#inscripcion"
                    onClick={() => window.dispatchEvent(new CustomEvent(ENP_SELECT_PROGRAM_EVENT, { detail: p.title }))}
                    className="relative mt-5 inline-flex items-center gap-1 text-sm font-semibold text-orange-600"
                  >
                    Consultar <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </a>
                </article>
              );
            })}
          </div>
        </section>

        {/* Metodología */}
        <section id="metodologia" className="enp-hero-bg relative scroll-mt-20 overflow-hidden py-20 text-white">
          <div className="enp-grid absolute inset-0" aria-hidden="true" />
          <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
            <SectionTitle eyebrow="Metodología" title="Cómo aprendes con nosotros" dark />
            <div className="enp-reveal relative">
              <div className="enp-step-line absolute left-[12.5%] right-[12.5%] top-7 hidden h-0.5 bg-gradient-to-r from-cyan-300 via-amber-300 to-orange-400 lg:block" aria-hidden="true" />
              <ol className="relative grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {c.methodology.map((m, i) => (
                  <li key={m.title} {...tiltHandlers} className="enp-card enp-glass enp-reveal rounded-3xl p-6 text-center" style={{ '--rd': `${200 + i * 150}ms` } as React.CSSProperties}>
                    <span className="enp-icon relative mx-auto -mt-1 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-orange-500 to-amber-400 text-xl font-extrabold text-white shadow-lg shadow-orange-500/40 ring-4 ring-[#0a4654]">
                      {i + 1}
                    </span>
                    <h3 className="mt-5 font-bold text-white">{m.title}</h3>
                    <p className="mt-2 text-sm text-white/70">{m.description}</p>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        {/* Docentes (oculto hasta tener material real: c.showTeachers) */}
        {c.showTeachers && (
        <section id="docentes" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6">
          <SectionTitle eyebrow="Docentes" title="Profesores que te acompañan" />
          <div className="grid gap-6 sm:grid-cols-3">
            {c.teachers.map((t, i) => (
              <article key={t.name} {...tiltHandlers} className="enp-card enp-reveal group rounded-3xl border border-gray-100 bg-white p-7 text-center shadow-[0_10px_40px_-15px_rgba(10,70,84,.25)]" style={{ '--rd': `${i * 120}ms` } as React.CSSProperties}>
                <div className="relative mx-auto h-24 w-24">
                  <div className="absolute inset-0 animate-[spin_8s_linear_infinite] rounded-full bg-[conic-gradient(#e8a838,#22b3c4,#f2832a,#e8a838)] opacity-80" aria-hidden="true" />
                  <div className="absolute inset-[3px] flex items-center justify-center rounded-full bg-gradient-to-br from-[#0f7285] to-[#0a4654] text-3xl font-extrabold text-white transition-transform duration-500 group-hover:scale-95">
                    {t.name.charAt(0)}
                  </div>
                </div>
                <h3 className="mt-5 font-bold text-[#0a4654]">{t.name}</h3>
                <p className="text-sm font-semibold text-orange-600">{t.role}</p>
                <p className="mt-2 text-sm text-gray-600">{t.bio}</p>
              </article>
            ))}
          </div>
        </section>
        )}

        {/* Testimonios (oculto hasta tener material real: c.showTestimonials) */}
        {c.showTestimonials && (
        <section className="relative overflow-hidden bg-gradient-to-br from-orange-500 via-orange-600 to-amber-500 py-20 text-white">
          <div className="enp-orb left-1/4 top-0 h-64 w-64 bg-white/30" aria-hidden="true" />
          <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
            <h2 className="enp-reveal mb-12 text-center text-3xl font-extrabold sm:text-5xl">Lo que dicen nuestros alumnos</h2>
            <div className="grid gap-6 md:grid-cols-2">
              {c.testimonials.map((t, i) => (
                <figure key={i} {...tiltHandlers} className={`enp-card enp-glass enp-reveal ${i % 2 ? 'enp-reveal-right' : 'enp-reveal-left'} rounded-3xl p-7`} style={{ '--rd': `${i * 150}ms` } as React.CSSProperties}>
                  <Quote className="enp-icon h-8 w-8 opacity-80" />
                  <blockquote className="mt-4 text-lg">{t.text}</blockquote>
                  <figcaption className="mt-5 text-sm font-semibold opacity-90">{t.name}</figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
        )}

        {/* Preguntas frecuentes */}
        <section id="preguntas" className="mx-auto max-w-3xl scroll-mt-20 px-4 py-20 sm:px-6">
          <SectionTitle eyebrow="Preguntas frecuentes" title="Resolvemos tus dudas" />
          <div className="space-y-3">
            {c.faq.map((f, i) => {
              const open = openFaq === i;
              return (
                <div key={f.question} className={`enp-reveal overflow-hidden rounded-2xl border transition-all duration-300 ${open ? 'border-orange-300 bg-orange-50/60 shadow-lg shadow-orange-500/10' : 'border-gray-200 bg-white hover:border-orange-200'}`} style={{ '--rd': `${i * 80}ms` } as React.CSSProperties}>
                  <button
                    type="button"
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-semibold text-[#0a4654]"
                    aria-expanded={open}
                    onClick={() => setOpenFaq(open ? null : i)}
                  >
                    {f.question}
                    <span className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full transition-all duration-300 ${open ? 'rotate-180 bg-orange-500 text-white' : 'bg-gray-100 text-gray-600'}`}>
                      <ChevronDown className="h-5 w-5" />
                    </span>
                  </button>
                  <div className={`enp-faq-body ${open ? 'open' : ''}`}>
                    <div><p className="px-5 pb-5 text-gray-600">{f.answer}</p></div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Inscripción / consulta */}
        <section id="inscripcion" className="relative scroll-mt-20 overflow-hidden bg-gradient-to-b from-[#f3fafb] to-white py-20">
          <div className="enp-orb right-0 top-10 h-72 w-72 bg-cyan-200/60" aria-hidden="true" />
          <div className="relative mx-auto grid max-w-6xl items-start gap-10 px-4 sm:px-6 md:grid-cols-2">
            <div className="enp-reveal enp-reveal-left">
              <p className="inline-flex items-center gap-2 rounded-full bg-orange-100 px-3 py-1 text-xs font-bold uppercase tracking-widest text-orange-700"><Sparkles className="h-3.5 w-3.5" /> Inscripción</p>
              <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-[#0a4654] sm:text-5xl">Empieza tu <span className="enp-gradient-text">nuevo camino</span> con el inglés</h2>
              <p className="mt-4 text-gray-600">
                Déjanos tus datos y te contactamos para hacer la nivelación y coordinar tus horarios. Si ya eres alumno,
                entra al portal con tu cuenta de siempre.
              </p>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <Link to="/login" className="enp-btn flex items-center justify-center gap-2 rounded-full border-2 border-orange-500 px-5 py-2.5 font-semibold text-orange-700 hover:bg-orange-50">
                  <LogIn className="h-4 w-4" /> Ingresar al portal
                </Link>
                <Link to="/recuperar-password" className="px-2 py-2.5 text-center text-sm text-gray-600 hover:underline">
                  ¿Olvidaste tu contraseña?
                </Link>
              </div>
              <div className="relative mt-10 hidden w-48 md:block">
                <div className="enp-float">
                  <div className="enp-frame !rounded-full"><img src={mascota} alt="" width={640} height={1197} loading="lazy" decoding="async" className="aspect-square !rounded-full object-cover object-top" /></div>
                </div>
              </div>
            </div>
            <div className="enp-reveal enp-reveal-right relative rounded-2xl shadow-[0_30px_80px_-30px_rgba(10,70,84,.45)]">
              <InquiryForm />
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-[#041f27] py-10 text-white/60">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-sm sm:flex-row sm:px-6">
          <div className="flex items-center gap-3">
            <img src={logo} alt="" width={32} height={32} className="h-8 w-8 rounded-full" />
            <p>© {new Date().getFullYear()} {c.brand} · {c.tagline}</p>
          </div>
          <div className="flex gap-5">
            <Link to="/login" className="enp-navlink hover:text-white">Portal de alumnos</Link>
            {WHATSAPP_NUMBER && (
              <a href={buildWhatsAppUrl('Hola English New Path')} target="_blank" rel="noopener noreferrer" className="enp-navlink hover:text-white">WhatsApp</a>
            )}
          </div>
        </div>
      </footer>

      <WhatsAppButton />
      <PathyWidget />
    </div>
  );
};

export default LandingPage;
