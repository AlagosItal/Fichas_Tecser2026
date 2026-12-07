'use client';

import React, { useEffect, useState } from 'react';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User
} from 'firebase/auth';
import { Loader2, Lock, LogOut, Sparkles } from 'lucide-react';
import { auth } from '@/lib/firebase';

type Status = 'loading' | 'signedOut' | 'checking' | 'forbidden' | 'ready';

function friendlyError(code: string): string {
  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Se cerró la ventana de Google antes de terminar. Inténtalo de nuevo.';
    case 'auth/unauthorized-domain':
      return 'Este dominio no está autorizado en Firebase (Authentication → Configuración → Dominios autorizados).';
    case 'auth/operation-not-allowed':
      return 'El acceso con Google no está activado en Firebase.';
    case 'auth/network-request-failed':
      return 'Sin conexión. Revisa tu internet e inténtalo de nuevo.';
    case 'auth/user-disabled':
      return 'Esta cuenta está deshabilitada.';
    default:
      return 'No se pudo iniciar sesión. Inténtalo de nuevo.';
  }
}

export async function getAuthHeader(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) return {};
  const token = await user.getIdToken();
  return { Authorization: `Bearer ${token}` };
}

export default function AuthGate({
  children
}: {
  children: (ctx: { user: User; signOut: () => void }) => React.ReactNode;
}) {
  const [status, setStatus] = useState<Status>('loading');
  const [user, setUser] = useState<User | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (!u) {
        setStatus('signedOut');
        return;
      }
      setStatus('checking');
      try {
        const res = await fetch('/api/session', { headers: await getAuthHeader(), cache: 'no-store' });
        if (res.ok) {
          setStatus('ready');
        } else if (res.status === 403) {
          setStatus('forbidden');
        } else {
          const data = await res.json().catch(() => ({}));
          setError(data?.error || 'No se pudo verificar tu sesión.');
          setStatus('signedOut');
          await signOut(auth);
        }
      } catch {
        setError('No se pudo verificar tu sesión. Revisa tu conexión.');
        setStatus('signedOut');
        await signOut(auth);
      }
    });
    return () => unsubscribe();
  }, []);

  const handleGoogleLogin = async () => {
    setError('');
    setBusy(true);
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    try {
      await signInWithPopup(auth, provider);
    } catch (err: any) {
      if (err?.code === 'auth/popup-blocked') {
        // El navegador bloqueó la ventana emergente: usar redirección
        try {
          await signInWithRedirect(auth, provider);
          return;
        } catch (e: any) {
          setError(friendlyError(e?.code || ''));
        }
      } else {
        setError(friendlyError(err?.code || ''));
      }
    } finally {
      setBusy(false);
    }
  };

  if (status === 'loading' || status === 'checking') {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <Loader2 className="w-10 h-10 text-[#c41e24] animate-spin" />
      </div>
    );
  }

  if (status === 'forbidden' && user) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="bg-white rounded-3xl shadow-xl border border-slate-200 p-10 max-w-md w-full text-center">
          <div className="w-14 h-14 bg-slate-800 rounded-2xl flex items-center justify-center mx-auto mb-6">
            <Lock className="text-white w-7 h-7" />
          </div>
          <h1 className="text-xl font-black text-slate-800 uppercase tracking-tight mb-2">Cuenta sin autorización</h1>
          <p className="text-sm text-slate-500 mb-8">
            La cuenta <span className="font-bold text-slate-700">{user.email}</span> no está autorizada para crear ni editar fichas.
          </p>
          <button
            onClick={() => signOut(auth)}
            className="w-full py-4 bg-slate-900 text-white rounded-2xl text-xs font-bold uppercase tracking-widest hover:bg-black transition-all"
          >
            Cerrar sesión
          </button>
        </div>
      </div>
    );
  }

  if (status === 'ready' && user) {
    return <>{children({ user, signOut: () => { void signOut(auth); } })}</>;
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="bg-white rounded-3xl shadow-xl border border-slate-200 p-10 max-w-md w-full">
        <div className="flex items-center gap-3 mb-8">
          <div className="w-10 h-10 bg-[#c41e24] rounded-lg flex items-center justify-center rotate-3 shadow-md">
            <Sparkles className="text-white w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-black text-slate-800 tracking-tighter leading-none uppercase">Fichas Técnicas</h1>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] mt-1">Acceso del equipo Andexport</p>
          </div>
        </div>

        <p className="text-sm text-slate-500 mb-6">Ingresa con tu cuenta de Google autorizada.</p>

        {error && <p role="alert" className="text-sm text-red-600 font-semibold mb-4">{error}</p>}

        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={busy}
          className="w-full py-4 bg-slate-900 text-white rounded-2xl text-xs font-black uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-black disabled:opacity-60 transition-all"
        >
          {busy && <Loader2 className="w-4 h-4 animate-spin" />} Iniciar sesión con Google
        </button>
      </div>
    </div>
  );
}

export function SignOutButton({ onClick, email }: { onClick: () => void; email?: string | null }) {
  return (
    <div className="flex items-center justify-between gap-3 text-[10px] text-slate-400 font-bold uppercase tracking-widest">
      <span className="truncate normal-case tracking-normal text-xs font-medium">{email}</span>
      <button onClick={onClick} className="flex items-center gap-1.5 hover:text-[#c41e24] shrink-0">
        <LogOut className="w-3.5 h-3.5" /> Salir
      </button>
    </div>
  );
}
