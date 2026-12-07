import { NextRequest, NextResponse } from 'next/server';
import { verifyTeamRequest } from '@/lib/server-auth';

export const dynamic = 'force-dynamic';

// Comprueba si la sesión actual pertenece al equipo autorizado.
export async function GET(req: NextRequest) {
  const auth = await verifyTeamRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  return NextResponse.json({ ok: true, email: auth.email });
}
