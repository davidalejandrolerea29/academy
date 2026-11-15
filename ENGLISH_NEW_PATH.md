# English New Path · avance inicial (rama feat/english-new-path-inicial)

Primer entregable de la propuesta comercial (2/11/2026): **landing renovada + acceso al portal**.

## Qué incluye
- `/` → landing pública responsive (mobile-first): hero, programas, metodología, docentes, testimonios,
  FAQ, formulario de consulta/inscripción, botón flotante de WhatsApp y botón "Ingresar al portal".
  Si el usuario ya tiene sesión, `/` lo lleva a `/rooms` (portal).
- `/recuperar-password` y `/restablecer-password?token=…&email=…` → recuperación de contraseña con las
  cuentas existentes (sin duplicar usuarios).
- Login: enlaces "¿Olvidaste tu contraseña?" y "Volver al inicio".
- SEO básico: meta description/OG en `index.html`, título por página, `public/robots.txt`.
- Medición de consultas: el formulario envía `utm_source/utm_medium/utm_campaign`, referrer y zona horaria.

Contenido editable (PROVISORIO hasta recibir material de la academia): `src/content/landing.ts`.

## Requiere backend
Rama `feat/english-new-path-inicial` de `Miguek22/backend_english`:
- `POST /api/v1/public/inquiries`
- `POST /api/v1/auth/forgot-password`, `POST /api/v1/auth/reset-password`
- `GET|PATCH /api/v1/auth/admin/inquiries` (solo Admin)

## Probar en local
```bash
cp .env.example .env   # VITE_API_URL=http://localhost:8000/api/v1, VITE_WHATSAPP_NUMBER opcional
npm install
npm run dev            # http://localhost:5173
```
