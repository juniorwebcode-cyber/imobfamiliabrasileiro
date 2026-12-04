import { Lock, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { signInAdminWithGoogle, trySignInFirebaseEmail } from '../lib/firebase';
import { LuxuryButton } from './LuxuryPrimitives';
import { BrandMark } from './BrandMark';

interface AdminLoginModalProps {
  onClose: () => void;
  onAuthenticated: (token: string, email: string) => void;
}

export function AdminLoginModal({ onClose, onAuthenticated }: AdminLoginModalProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [needsSetup, setNeedsSetup] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetch('/api/admin/status')
      .then((res) => res.json())
      .then((data: { needsSetup?: boolean }) => {
        if (active) {
          setNeedsSetup(Boolean(data.needsSetup));
          setLoadingStatus(false);
        }
      })
      .catch(() => {
        if (active) setLoadingStatus(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const endpoint = needsSetup ? '/api/admin/bootstrap' : '/api/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        token?: string;
        email?: string;
        error?: string;
        message?: string;
      };

      if (res.status === 409 && data.error === 'SETUP_REQUIRED') {
        setNeedsSetup(true);
        setError('Defina o e-mail e a senha iniciais do administrador para ativar o painel.');
        setSubmitting(false);
        return;
      }

      if (!res.ok || !data.token) {
        throw new Error(data.message || 'Falha na autenticação.');
      }

      // Attempt optional Firebase email sync silently if configured in Console
      void trySignInFirebaseEmail(email.trim(), password);
      onAuthenticated(data.token, data.email || email.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao entrar no painel.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError('');
    setSubmitting(true);
    try {
      const user = await signInAdminWithGoogle();
      const idToken = await user.getIdToken();
      onAuthenticated(idToken, user.email || 'admin');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível concluir o login com o Google.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Acesso Administrativo"
    >
      <div className="bg-white border border-neutral-200 rounded-3xl max-w-md w-full p-6 sm:p-8 space-y-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <BrandMark size={44} />
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9A7422]">
                <Lock className="w-3.5 h-3.5" />
                Painel Administrativo
              </div>
              <h2 className="font-display text-2xl font-bold text-[#0A0B0E]">
                {needsSetup ? 'Ativação Inicial do Administrador' : 'Entrar no Painel'}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar login"
            className="w-9 h-9 rounded-full border border-neutral-200 flex items-center justify-center text-neutral-500 hover:text-[#0A0B0E] hover:bg-neutral-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {needsSetup && !loadingStatus && (
          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-950 leading-relaxed">
            Primeiro acesso detectado neste ambiente sem variáveis de senha definidas. Informe o e-mail e
            a senha desejados para registrar o acesso administrativo com hash seguro.
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="admin-email" className="block text-xs font-semibold text-[#0A0B0E]">
              E-mail administrativo
            </label>
            <input
              id="admin-email"
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="seu-email@dominio.com"
              className="w-full px-4 py-2.5 text-sm border border-neutral-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#C8A24B]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="admin-password" className="block text-xs font-semibold text-[#0A0B0E]">
              Senha
            </label>
            <input
              id="admin-password"
              type="password"
              required
              autoComplete={needsSetup ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-4 py-2.5 text-sm border border-neutral-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#C8A24B]"
            />
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900">
              {error}
            </div>
          )}

          <LuxuryButton
            type="submit"
            disabled={submitting || loadingStatus}
            variant="obsidian"
            className="w-full"
          >
            {submitting
              ? 'Verificando...'
              : needsSetup
                ? 'Ativar e Entrar no Painel'
                : 'Entrar no Painel'}
          </LuxuryButton>
        </form>

        <div className="relative flex items-center justify-center">
          <span className="border-t border-neutral-200 w-full" />
          <span className="px-3 bg-white text-[11px] text-neutral-400 whitespace-nowrap">
            ou via Firebase Auth
          </span>
          <span className="border-t border-neutral-200 w-full" />
        </div>

        <LuxuryButton
          type="button"
          onClick={handleGoogleLogin}
          disabled={submitting}
          variant="outline"
          className="w-full"
        >
          Entrar com Google (Firebase)
        </LuxuryButton>
      </div>
    </div>
  );
}
