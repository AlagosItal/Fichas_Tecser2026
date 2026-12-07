import { NextRequest } from 'next/server';

/**
 * Verificación del equipo en el servidor.
 *
 * El navegador envía el ID token de Firebase en `Authorization: Bearer <token>`.
 * Se valida con la API pública de Firebase Auth (accounts:lookup), que rechaza
 * tokens falsos o vencidos, y luego se compara el correo con TEAM_EMAILS.
 */

export type TeamAuthResult =
  | { ok: true; email: string }
  | { ok: false; status: 401 | 403 | 500; error: string };

export function getTeamEmails(): string[] {
  return (process.env.TEAM_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export async function verifyTeamRequest(req: NextRequest): Promise<TeamAuthResult> {
  const team = getTeamEmails();
  if (team.length === 0) {
    return { ok: false, status: 500, error: 'El servidor no tiene configurada la variable TEAM_EMAILS.' };
  }

  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  if (!apiKey) {
    return { ok: false, status: 500, error: 'El servidor no tiene configurada la clave de Firebase.' };
  }

  const header = req.headers.get('authorization') || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return { ok: false, status: 401, error: 'Debes iniciar sesión.' };
  }

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: match[1] }),
        cache: 'no-store',
      }
    );
    if (!res.ok) {
      return { ok: false, status: 401, error: 'Sesión inválida o vencida. Vuelve a iniciar sesión.' };
    }
    const data = await res.json();
    const user = data?.users?.[0];
    const email = String(user?.email || '').toLowerCase();
    if (!email || user?.disabled || user?.emailVerified !== true) {
      return { ok: false, status: 401, error: 'Sesión inválida.' };
    }
    if (!team.includes(email)) {
      return { ok: false, status: 403, error: 'Tu cuenta no está autorizada para usar esta función.' };
    }
    return { ok: true, email };
  } catch {
    return { ok: false, status: 500, error: 'No se pudo verificar la sesión. Reintenta en unos segundos.' };
  }
}
