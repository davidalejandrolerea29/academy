/**
 * Contenido de la landing de English New Path.
 *
 * IMPORTANTE: los textos, docentes y testimonios de abajo son PROVISORIOS (placeholders)
 * hasta que la academia entregue el material final aprobado. Se editan acá sin tocar componentes.
 */

export const WHATSAPP_NUMBER: string = import.meta.env.VITE_ENGLISH_STAGING === 'true' ? '' : (import.meta.env.VITE_WHATSAPP_NUMBER as string | undefined) ?? '';

export const buildWhatsAppUrl = (text: string) =>
  `https://wa.me/${WHATSAPP_NUMBER.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;

/** URL del chatbot Pathy que se muestra en el widget flotante de la landing. */
export const PATHY_URL: string =
  (import.meta.env.VITE_PATHY_URL as string | undefined) || 'https://english-new-path-chatbot.vercel.app';

/** Evento que dispara «Consultar» en las tarjetas de programas para preseleccionar el programa en el formulario. */
export const ENP_SELECT_PROGRAM_EVENT = 'enp:select-program';

export const landingContent = {
  brand: 'English New Path',
  tagline: 'Academia de Inglés online',
  hero: {
    title: 'Aprende inglés en vivo, a tu ritmo y desde cualquier lugar',
    subtitle:
      'Clases individuales 1 a 1 en vivo con docentes reales, un plan de aprendizaje personalizado y tu propio portal con clases, materiales y grabaciones.',
    primaryCta: 'Quiero inscribirme',
    secondaryCta: 'Hacer una consulta',
  },
  stats: [
    { value: '100% online', label: 'Clases 1 a 1 en vivo por videollamada' },
    { value: 'Tu horario', label: 'Agenda en tu zona horaria' },
    { value: 'Todos los niveles', label: 'Desde principiante a avanzado' },
  ],
  programs: [
    {
      title: 'Inglés para adultos',
      description: 'Conversación, gramática y vocabulario para el día a día, viajes y trabajo.',
      details: ['Clases individuales 1 a 1', 'Niveles A1 a C1'],
    },
    {
      title: 'Inglés para niños y adolescentes',
      description: 'Clases individuales dinámicas adaptadas a cada edad, con seguimiento para las familias.',
      details: ['Material lúdico', 'Apoyo escolar'],
    },
    {
      title: 'Inglés para negocios',
      description: 'Reuniones, presentaciones, correos y entrevistas laborales en inglés.',
      details: ['Contenido a medida', 'Horarios flexibles'],
    },
    {
      title: 'Preparación de exámenes',
      description: 'Preparación para certificaciones internacionales con simulacros y práctica guiada.',
      details: ['Simulacros', 'Plan de estudio personalizado'],
    },
  ],
  methodology: [
    { title: 'Nivelación inicial', description: 'Evaluamos tu nivel y tus objetivos para diseñar tu plan de aprendizaje personalizado.' },
    { title: 'Clases 1 a 1 en vivo', description: 'Videollamadas individuales con tu docente, chat y pizarra desde tu portal.' },
    { title: 'Práctica entre clases', description: 'Materiales, biblioteca y grabaciones disponibles en tu cuenta.' },
    { title: 'Seguimiento', description: 'Tu docente acompaña tu progreso y te propone objetivos claros.' },
  ],
  /**
   * Visibilidad de secciones con contenido provisorio. Poner en `true` cuando la academia
   * entregue los docentes / testimonios reales (se cargan en `teachers` y `testimonials`).
   */
  showTeachers: false,
  showTestimonials: false,
  /** Diferenciales (sección ubicada después del Hero + Marquee). */
  differentiators: {
    eyebrow: 'Diferenciales',
    title: 'Lo que hace distinto a English New Path',
    subtitle: 'Un portal propio, clases individuales y un plan de aprendizaje diseñado para vos.',
    portal: {
      tags: 'OWN LEARNING PLATFORM · 24/7 ACCESS',
      title: 'Your Learning. Your Space.',
      subtitle: 'A Dedicated Learning Portal',
      text: 'Accedé a tu propio espacio educativo, donde encontrarás tus clases, materiales y recursos de aprendizaje organizados y disponibles desde cualquier lugar.',
      highlights: ['Tus clases y salas de videollamada', 'Materiales y grabaciones', 'Mensajes con tu docente'],
      /** Captura real del portal (datos ficticios de demostración). */
      screenshotUrl: '/media/portal-dashboard.webp',
      screenshotAlt: 'Captura del portal de English New Path: salas de videollamada con datos de demostración',
    },
    oneToOne: {
      tags: 'INDIVIDUAL ATTENTION · TAILORED TEACHING',
      title: 'Designed Around You.',
      subtitle: 'One-to-One Personalised Lessons',
      text: 'Clases individuales con planificación didáctica personalizada, diseñadas de acuerdo con tus objetivos, nivel, necesidades y ritmo de aprendizaje.',
      highlights: ['Tu docente, solo para vos', 'Objetivos y ritmo a tu medida', 'Feedback en cada clase'],
      /**
       * Foto real de una clase online. Cuando la academia la envíe, copiarla a `public/media/`
       * y completar esta línea (ej.: '/media/clase-online.webp'). Vacío = se muestra la tarjeta ilustrativa.
       */
      onlineClassPhotoUrl: '' as string,
      onlineClassPhotoAlt: 'Clase online individual de English New Path',
    },
    plan: {
      tags: 'PLANIFICACIÓN DIDÁCTICA · MÉTODO ESPEJO ESTRUCTURAL',
      title: 'Tu plan de aprendizaje, paso a paso',
      subtitle: 'Método Espejo Estructural',
      text: 'Cada alumno recibe una planificación didáctica personalizada basada en el Método Espejo Estructural: primero construimos el tronco de la oración, luego sumamos las ramas de los tiempos verbales, trabajamos la fonética con espejo articulatorio y consolidamos corrigiendo errores fosilizados.',
      videoUrl: '/media/metodo-espejo-estructural.mp4',
      videoPoster: '/media/metodo-espejo-poster.webp',
      videoCaption: 'Mirá en 90 segundos cómo funciona el Método Espejo Estructural.',
      example: {
        label: 'Ejemplo ilustrativo',
        student: 'Plan de aprendizaje personalizado',
        from: 'B1',
        to: 'B2',
        goal: 'Objetivo: hablar con fluidez en reuniones de trabajo',
        rhythm: '2 clases 1 a 1 por semana · 60 min',
        units: [
          { title: 'Tronco S + V + C', detail: 'Estructura base de la oración', progress: 100, status: 'done' as const },
          { title: 'Ramas: tiempos verbales', detail: 'Presente, pasado y futuro en contexto', progress: 70, status: 'current' as const },
          { title: 'Fonética y espejo articulatorio', detail: 'Pronunciación y ritmo natural', progress: 30, status: 'current' as const },
          { title: 'Consolidación y poda de errores', detail: 'Corrección de fosilización', progress: 0, status: 'next' as const },
        ],
      },
    },
  },
  teachers: [
    { name: 'Docente 1', role: 'Profesora de inglés', bio: 'Breve presentación pendiente de material de la academia.' },
    { name: 'Docente 2', role: 'Profesor de inglés', bio: 'Breve presentación pendiente de material de la academia.' },
    { name: 'Docente 3', role: 'Profesora de inglés', bio: 'Breve presentación pendiente de material de la academia.' },
  ],
  testimonials: [
    { name: 'Alumno/a (testimonio pendiente)', text: 'Testimonio autorizado a cargar cuando la academia lo provea.' },
    { name: 'Alumno/a (testimonio pendiente)', text: 'Testimonio autorizado a cargar cuando la academia lo provea.' },
  ],
  faq: [
    {
      question: '¿Cómo son las clases?',
      answer: 'Son en vivo por videollamada desde nuestro portal. Solo necesitas una computadora o celular con internet.',
    },
    {
      question: '¿En qué horario veo mis clases?',
      answer: 'En el portal verás tus clases en tu propia zona horaria, estés donde estés.',
    },
    {
      question: '¿Puedo reprogramar una clase?',
      answer: 'Sí, según la política de reprogramación de la academia. Te la explicamos al inscribirte.',
    },
    {
      question: '¿Cómo se paga?',
      answer: 'Podrás pagar online desde tu portal. Te contamos las opciones al momento de la inscripción.',
    },
    {
      question: '¿Ya soy alumno, cómo entro?',
      answer: 'Entra a tu portal propio con el botón "Ingresar al portal", usando tu correo y contraseña de siempre. Ahí tienes tus clases, materiales y grabaciones disponibles 24/7. Si olvidaste la contraseña, puedes recuperarla.',
    },
  ],
  programOptions: ['Inglés para adultos', 'Inglés para niños y adolescentes', 'Inglés para negocios', 'Preparación de exámenes', 'No lo sé todavía'],
  levelOptions: ['Principiante', 'Básico', 'Intermedio', 'Avanzado', 'No lo sé'],
};

export type LandingContent = typeof landingContent;
