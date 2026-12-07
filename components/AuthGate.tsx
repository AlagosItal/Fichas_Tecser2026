'use client';

import React, { useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  type User
} from 'firebase/auth';
import { Loader2, Lock, LogOut, Sparkles } from 'lucide-react';
import { auth } from '@/lib/firebase';

type Status = 'loading' | 'signedOut' | 'checking' | 'forbidden' | 'ready';

function friendlyError(code: string): string {
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/invalid-email':
      return 'Correo o contraseña incorrectos.';
    case 'auth/too-many-requests':
      return 'Demasiados intentos. Espera unos minutos o restablece tu contraseña.';
    case 'auth/user-disabled':
      return 'Esta cuenta está deshabilitada.';
    case 'auth/network-request-failed':
      return 'Sin conexión. Revisa tu internet e inténtalo de nuevo.';
    case 'auth/operation-not-allowed':
      return 'El acceso con correo y contraseña no está activado en Firebase.';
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
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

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

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setBusy(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      setPassword('');
    } catch (err: any) {
      setError(friendlyError(err?.code || ''));
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async () => {
    setError('');
    setInfo('');
    if (!email.trim()) {
      setError('Escribe tu correo y vuelve a presionar "Olvidé mi contraseña".');
      return;
    }
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch {
      /* Por seguridad no se revela si el correo existe. */
    }
    setInfo('Si el correo está registrado, recibirás un mensaje para crear una nueva contraseña.');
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
      <form
        onSubmit={handleLogin}
        className="bg-white rounded-3xl shadow-xl border border-slate-200 p-10 max-w-md w-full"
      >
        <div className="flex items-center gap-3 mb-8">
          <div className="w-10 h-10 bg-[#c41e24] rounded-lg flex items-center justify-center rotate-3 shadow-md">
            <Sparkles className="text-white w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-black text-slate-800 tracking-tighter leading-none uppercase">Fichas Técnicas</h1>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] mt-1">Acceso del equipo Andexport</p>
          </div>
        </div>

        <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-2 pl-1">Correo</label>
        <input
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full p-4 mb-5 bg-slate-50 border border-slate-200 rounded-2xl text-sm outline-none focus:ring-4 focus:ring-[#c41e24]/10 focus:border-[#c41e24]"
        />

        <label className="block text-xs font-bold text-slate-500 uppercase tracking-widest mb-2 pl-1">Contraseña</label>
        <input
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full p-4 mb-5 bg-slate-50 border border-slate-200 rounded-2xl text-sm outline-none focus:ring-4 focus:ring-[#c41e24]/10 focus:border-[#c41e24]"
        />

        {error && <p role="alert" className="text-sm text-red-600 font-semibold mb-4">{error}</p>}
        {info && <p role="status" className="text-sm text-emerald-700 font-semibold mb-4">{info}</p>}

        <button
          type="submit"
          disabled={busy}
          className="w-full py-4 bg-[#c41e24] text-white rounded-2xl text-xs font-black uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-[#a81a1f] disabled:opacity-60 transition-all"
        >
          {busy && <Loader2 className="w-4 h-4 animate-spin" />} Ingresar
        </button>
        <button
          type="button"
          onClick={handleReset}
          className="w-full mt-4 text-xs font-bold text-slate-400 hover:text-slate-600 uppercase tracking-widest"
        >
          Olvidé mi contraseña
        </button>
      </form>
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
