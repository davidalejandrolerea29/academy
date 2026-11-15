/**
 * Contenido de la landing de English New Path.
 *
 * IMPORTANTE: los textos, docentes y testimonios de abajo son PROVISORIOS (placeholders)
 * hasta que la academia entregue el material final aprobado. Se editan acá sin tocar componentes.
 */

export const WHATSAPP_NUMBER: string = (import.meta.env.VITE_WHATSAPP_NUMBER as string | undefined) ?? '';

export const buildWhatsAppUrl = (text: string) =>
  `https://wa.me/${WHATSAPP_NUMBER.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;

export const landingContent = {
  brand: 'English New Path',
  tagline: 'Academia de Inglés online',
  hero: {
    title: 'Aprende inglés en vivo, a tu ritmo y desde cualquier lugar',
    subtitle:
      'Clases online con docentes reales, grupos reducidos o clases individuales, materiales y grabaciones disponibles en tu portal.',
    primaryCta: 'Quiero inscribirme',
    secondaryCta: 'Hacer una consulta',
  },
  stats: [
    { value: '100% online', label: 'Clases en vivo por videollamada' },
    { value: 'Tu horario', label: 'Agenda en tu zona horaria' },
    { value: 'Todos los niveles', label: 'Desde principiante a avanzado' },
  ],
  programs: [
    {
      title: 'Inglés para adultos',
      description: 'Conversación, gramática y vocabulario para el día a día, viajes y trabajo.',
      details: ['Grupos reducidos o individuales', 'Niveles A1 a C1'],
    },
    {
      title: 'Inglés para niños y adolescentes',
      description: 'Clases dinámicas adaptadas a cada edad, con seguimiento para las familias.',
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
    { title: 'Nivelación inicial', description: 'Evaluamos tu nivel para ubicarte en el grupo o plan correcto.' },
    { title: 'Clases en vivo', description: 'Videollamadas con tu docente, chat y pizarra desde el portal.' },
    { title: 'Práctica entre clases', description: 'Materiales, biblioteca y grabaciones disponibles en tu cuenta.' },
    { title: 'Seguimiento', description: 'Tu docente acompaña tu progreso y te propone objetivos claros.' },
  ],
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
      answer: 'Usa el botón "Ingresar al portal" con tu correo y contraseña de siempre. Si la olvidaste, puedes recuperarla.',
    },
  ],
  programOptions: ['Inglés para adultos', 'Inglés para niños y adolescentes', 'Inglés para negocios', 'Preparación de exámenes', 'No lo sé todavía'],
  levelOptions: ['Principiante', 'Básico', 'Intermedio', 'Avanzado', 'No lo sé'],
};

export type LandingContent = typeof landingContent;
