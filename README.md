# Fichas Técnicas Andexport

App Next.js que genera fichas técnicas con IA (Gemini), las guarda en Firestore y las exporta a PDF.

- **Editor** (`/`): solo para el equipo autorizado (inicio de sesión con Google; solo entran las cuentas del equipo).
- **Vista pública** (`/ver/<código>`): los clientes abren la ficha sin cuenta.
- **IA** (`/api/generate`): exige sesión del equipo y lee los enlaces pegados antes de consultar a Gemini.

## Variables de entorno

Ver `.env.example`. En Vercel: `NEXT_PUBLIC_FIREBASE_*`, `GEMINI_API_KEY` y `TEAM_EMAILS`
(correos separados por coma; deben ser los mismos de `firestore.rules`).

## Puesta en marcha del inicio de sesión (orden importante)

1. Firebase → Authentication: activar el proveedor *Google* (sin correo/contraseña) y revisar *Configuración → Dominios autorizados* (dominio de producción y de las vistas previas de Vercel). No hace falta crear usuarios: la lista del equipo se controla con `TEAM_EMAILS` y `firestore.rules`.
2. Vercel: agregar `TEAM_EMAILS` (Production y Preview).
3. Publicar este código y comprobar que ambas personas pueden entrar y guardar.
4. **Solo después**: publicar `firestore.rules` en Firebase. Si se publican antes, la versión anterior de la app deja de guardar.

Al cambiar el equipo, actualizar `TEAM_EMAILS` en Vercel **y** la lista en `firestore.rules`.

## Desarrollo

```
npm install
cp .env.example .env.local   # completar valores
npm run dev
```
