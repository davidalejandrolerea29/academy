import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen, Briefcase, CalendarClock, ChevronDown, GraduationCap, LogIn, Menu, Quote,
  Users, Video, X,
} from 'lucide-react';
import logo from '../../assets/logo.png';
import { buildWhatsAppUrl, landingContent as c, WHATSAPP_NUMBER } from '../../content/landing';
import { useDocumentMeta } from '../../hooks/useDocumentMeta';
import InquiryForm from './InquiryForm';
import WhatsAppButton from './WhatsAppButton';

const programIcons = [Users, GraduationCap, Briefcase, BookOpen];

const navLinks = [
  { href: '#programas', label: 'Programas' },
  { href: '#metodologia', label: 'Metodología' },
  { href: '#docentes', label: 'Docentes' },
  { href: '#preguntas', label: 'Preguntas' },
  { href: '#inscripcion', label: 'Inscripción' },
];

const SectionTitle: React.FC<{ eyebrow: string; title: string; subtitle?: string }> = ({ eyebrow, title, subtitle }) => (
  <div className="mx-auto mb-10 max-w-2xl text-center">
    <p className="text-sm font-semibold uppercase tracking-wide text-orange-600">{eyebrow}</p>
    <h2 className="mt-2 text-3xl font-extrabold text-gray-900 sm:text-4xl">{title}</h2>
    {subtitle && <p className="mt-3 text-gray-600">{subtitle}</p>}
  </div>
);

const LandingPage: React.FC = () => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useDocumentMeta(
    `${c.brand} · ${c.tagline}`,
    'Clases de inglés online en vivo para adultos, niños, empresas y exámenes. Consultá e inscribite en English New Path.',
  );

  return (
    <div className="min-h-screen bg-white text-gray-800">
      {/* Navegación */}
      <header className="sticky top-0 z-30 border-b border-gray-100 bg-white/95 backdrop-blur">
        <nav className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <a href="#inicio" className="flex items-center gap-2">
            <img src={logo} alt="Logo English New Path" className="h-10 w-10 object-contain" />
            <span className="font-bold text-gray-900">{c.brand}</span>
          </a>
          <div className="hidden items-center gap-6 md:flex">
            {navLinks.map((l) => (
              <a key={l.href} href={l.href} className="text-sm font-medium text-gray-600 hover:text-orange-600">{l.label}</a>
            ))}
            <Link
              to="/login"
              className="flex items-center gap-2 rounded-md bg-orange-600 px-4 py-2 text-sm font-medium text-white hover:bg-orange-700"
            >
              <LogIn className="h-4 w-4" /> Ingresar al portal
            </Link>
          </div>
          <button
            type="button"
            className="rounded-md p-2 text-gray-700 md:hidden"
            aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
          >
            {menuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </nav>
        {menuOpen && (
          <div className="border-t border-gray-100 bg-white px-4 pb-4 md:hidden">
            {navLinks.map((l) => (
              <a key={l.href} href={l.href} onClick={() => setMenuOpen(false)} className="block py-2 text-gray-700">{l.label}</a>
            ))}
            <Link to="/login" className="mt-2 flex items-center justify-center gap-2 rounded-md bg-orange-600 px-4 py-2 font-medium text-white">
              <LogIn className="h-4 w-4" /> Ingresar al portal
            </Link>
          </div>
        )}
      </header>

      <main>
        {/* Hero */}
        <section id="inicio" className="bg-gradient-to-b from-orange-50 to-white">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 md:grid-cols-2 md:py-20">
            <div>
              <p className="mb-3 inline-block rounded-full bg-orange-100 px-3 py-1 text-xs font-semibold text-orange-700">{c.tagline}</p>
              <h1 className="text-4xl font-extrabold leading-tight text-gray-900 sm:text-5xl">{c.hero.title}</h1>
              <p className="mt-4 text-lg text-gray-600">{c.hero.subtitle}</p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <a href="#inscripcion" className="rounded-md bg-orange-600 px-6 py-3 text-center font-medium text-white hover:bg-orange-700">{c.hero.primaryCta}</a>
                {WHATSAPP_NUMBER ? (
                  <a
                    href={buildWhatsAppUrl('Hola English New Path, tengo una consulta.')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-md border border-gray-300 px-6 py-3 text-center font-medium text-gray-700 hover:bg-gray-50"
                  >
                    {c.hero.secondaryCta}
                  </a>
                ) : (
                  <a href="#inscripcion" className="rounded-md border border-gray-300 px-6 py-3 text-center font-medium text-gray-700 hover:bg-gray-50">{c.hero.secondaryCta}</a>
                )}
              </div>
              <p className="mt-4 text-sm text-gray-500">
                ¿Ya eres alumno? <Link to="/login" className="font-medium text-orange-600 hover:underline">Ingresa al portal</Link>
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-3 md:grid-cols-1">
              {c.stats.map((s, i) => {
                const Icon = [Video, CalendarClock, GraduationCap][i] ?? Video;
                return (
                  <div key={s.value} className="flex items-center gap-4 rounded-xl bg-white p-5 shadow">
                    <Icon className="h-8 w-8 flex-shrink-0 text-orange-600" />
                    <div>
                      <p className="font-bold text-gray-900">{s.value}</p>
                      <p className="text-sm text-gray-600">{s.label}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Programas */}
        <section id="programas" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <SectionTitle eyebrow="Programas" title="Un plan para cada objetivo" />
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {c.programs.map((p, i) => {
              const Icon = programIcons[i % programIcons.length];
              return (
                <article key={p.title} className="flex flex-col rounded-xl border border-gray-100 p-6 shadow-sm hover:shadow-md">
                  <Icon className="h-8 w-8 text-orange-600" />
                  <h3 className="mt-4 text-lg font-semibold text-gray-900">{p.title}</h3>
                  <p className="mt-2 flex-1 text-sm text-gray-600">{p.description}</p>
                  <ul className="mt-4 space-y-1 text-sm text-gray-500">
                    {p.details.map((d) => <li key={d}>• {d}</li>)}
                  </ul>
                </article>
              );
            })}
          </div>
        </section>

        {/* Metodología */}
        <section id="metodologia" className="bg-gray-50 py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <SectionTitle eyebrow="Metodología" title="Cómo aprendes con nosotros" />
            <ol className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {c.methodology.map((m, i) => (
                <li key={m.title} className="rounded-xl bg-white p-6 shadow-sm">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-orange-600 font-bold text-white">{i + 1}</span>
                  <h3 className="mt-4 font-semibold text-gray-900">{m.title}</h3>
                  <p className="mt-2 text-sm text-gray-600">{m.description}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Docentes */}
        <section id="docentes" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <SectionTitle eyebrow="Docentes" title="Profesores que te acompañan" />
          <div className="grid gap-6 sm:grid-cols-3">
            {c.teachers.map((t) => (
              <article key={t.name} className="rounded-xl border border-gray-100 p-6 text-center shadow-sm">
                <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-orange-100 text-2xl font-bold text-orange-700">
                  {t.name.charAt(0)}
                </div>
                <h3 className="mt-4 font-semibold text-gray-900">{t.name}</h3>
                <p className="text-sm text-orange-600">{t.role}</p>
                <p className="mt-2 text-sm text-gray-600">{t.bio}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Testimonios */}
        <section className="bg-orange-600 py-16 text-white">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <h2 className="mb-10 text-center text-3xl font-extrabold">Lo que dicen nuestros alumnos</h2>
            <div className="grid gap-6 md:grid-cols-2">
              {c.testimonials.map((t, i) => (
                <figure key={i} className="rounded-xl bg-white/10 p-6">
                  <Quote className="h-6 w-6 opacity-70" />
                  <blockquote className="mt-3">{t.text}</blockquote>
                  <figcaption className="mt-4 text-sm font-semibold opacity-90">{t.name}</figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        {/* Preguntas frecuentes */}
        <section id="preguntas" className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
          <SectionTitle eyebrow="Preguntas frecuentes" title="Resolvemos tus dudas" />
          <div className="divide-y divide-gray-200 rounded-xl border border-gray-200">
            {c.faq.map((f, i) => (
              <div key={f.question}>
                <button
                  type="button"
                  className="flex w-full items-center justify-between px-5 py-4 text-left font-medium text-gray-900"
                  aria-expanded={openFaq === i}
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                >
                  {f.question}
                  <ChevronDown className={`h-5 w-5 flex-shrink-0 transition-transform ${openFaq === i ? 'rotate-180' : ''}`} />
                </button>
                {openFaq === i && <p className="px-5 pb-4 text-gray-600">{f.answer}</p>}
              </div>
            ))}
          </div>
        </section>

        {/* Inscripción / consulta */}
        <section id="inscripcion" className="bg-gray-50 py-16">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 md:grid-cols-2">
            <div>
              <p className="text-sm font-semibold uppercase tracking-wide text-orange-600">Inscripción</p>
              <h2 className="mt-2 text-3xl font-extrabold text-gray-900 sm:text-4xl">Empieza tu nuevo camino con el inglés</h2>
              <p className="mt-4 text-gray-600">
                Déjanos tus datos y te contactamos para hacer la nivelación y coordinar tus horarios. Si ya eres alumno,
                entra al portal con tu cuenta de siempre.
              </p>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <Link to="/login" className="flex items-center justify-center gap-2 rounded-md border border-orange-600 px-5 py-2.5 font-medium text-orange-700 hover:bg-orange-50">
                  <LogIn className="h-4 w-4" /> Ingresar al portal
                </Link>
                <Link to="/recuperar-password" className="px-2 py-2.5 text-center text-sm text-gray-600 hover:underline">
                  ¿Olvidaste tu contraseña?
                </Link>
              </div>
            </div>
            <InquiryForm />
          </div>
        </section>
      </main>

      <footer className="border-t border-gray-200 py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-sm text-gray-500 sm:flex-row sm:px-6">
          <p>© {new Date().getFullYear()} {c.brand} · {c.tagline}</p>
          <div className="flex gap-4">
            <Link to="/login" className="hover:text-orange-600">Portal de alumnos</Link>
            {WHATSAPP_NUMBER && (
              <a href={buildWhatsAppUrl('Hola English New Path')} target="_blank" rel="noopener noreferrer" className="hover:text-orange-600">WhatsApp</a>
            )}
          </div>
        </div>
      </footer>

      <WhatsAppButton />
    </div>
  );
};

export default LandingPage;
