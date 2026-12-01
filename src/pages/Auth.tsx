import React, { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import { Fuel, ShieldCheck, Zap, Gauge, Sparkles, CheckCircle2 } from 'lucide-react';

export const Auth: React.FC = () => {
  const { user, signIn, signUp, loginAsDemo } = useAuth();
  const navigate = useNavigate();

  React.useEffect(() => {
    if (user) {
      navigate('/', { replace: true });
    }
  }, [user, navigate]);

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    if (mode === 'login') {
      const res = await signIn(email, password);
      if (res.error) {
        setError(res.error);
        setLoading(false);
      } else {
        navigate('/');
      }
    } else {
      if (!fullName.trim()) {
        setError('Por favor, informe seu nome completo.');
        setLoading(false);
        return;
      }
      const res = await signUp(email, password, fullName);
      if (res.error) {
        setError(res.error);
        setLoading(false);
      } else {
        navigate('/');
      }
    }
  };

  const handleDemoLogin = async () => {
    setLoading(true);
    await loginAsDemo();
    navigate('/');
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-slate-950 relative overflow-hidden">
      {/* Background glow effects */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-md relative z-10 space-y-6">
        {/* Brand header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-400 text-slate-950 shadow-xl shadow-emerald-500/20 mb-2">
            <Fuel className="w-8 h-8 stroke-[2.5]" />
          </div>
          <h1 className="text-2xl font-black text-white tracking-tight">AutoFuel System</h1>
          <p className="text-xs text-slate-400 max-w-xs mx-auto">
            Plataforma de alta precisão para controle de consumo real de combustível e telemetria veicular.
          </p>
        </div>

        {/* Auth Card */}
        <Card className="p-6 border-slate-800 bg-slate-900/90 shadow-2xl backdrop-blur-xl">
          {/* Tabs */}
          <div className="flex rounded-xl bg-slate-950 p-1 mb-6 border border-slate-800">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all ${
                mode === 'login'
                  ? 'bg-emerald-500 text-slate-950 shadow-md font-bold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Entrar
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all ${
                mode === 'register'
                  ? 'bg-emerald-500 text-slate-950 shadow-md font-bold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Criar Conta
            </button>
          </div>

          {error && (
            <div className="p-3 mb-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <Input
                label="Nome Completo"
                placeholder="Ex: Lucas Silva"
                value={fullName}
                onChange={e => setFullName(e.target.value)}
                required
              />
            )}

            <Input
              label="E-mail"
              type="email"
              placeholder="seu@email.com"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
            />

            <Input
              label="Senha"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              minLength={6}
            />

            <Button type="submit" className="w-full" isLoading={loading}>
              {mode === 'login' ? 'Entrar no AutoFuel' : 'Criar Minha Conta'}
            </Button>
          </form>

          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-800" />
            </div>
            <div className="relative flex justify-center text-[10px] uppercase font-bold tracking-wider">
              <span className="bg-slate-900 px-3 text-slate-500">Ou experimente direto</span>
            </div>
          </div>

          {/* Quick Demo Button */}
          <Button
            type="button"
            variant="outline"
            className="w-full border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/10 gap-2 font-semibold"
            onClick={handleDemoLogin}
            disabled={loading}
          >
            <Sparkles className="w-4 h-4 text-emerald-400" />
            Acessar com Modo Demonstração (1 Clique)
          </Button>
        </Card>

        {/* Feature Pills */}
        <div className="grid grid-cols-3 gap-2 text-center text-[11px] text-slate-400 pt-2">
          <div className="flex flex-col items-center gap-1 p-2 rounded-xl bg-slate-900/50 border border-slate-800/60">
            <Gauge className="w-4 h-4 text-emerald-400" />
            <span>Tanque Cheio</span>
          </div>
          <div className="flex flex-col items-center gap-1 p-2 rounded-xl bg-slate-900/50 border border-slate-800/60">
            <Zap className="w-4 h-4 text-blue-400" />
            <span>GPS ao Vivo</span>
          </div>
          <div className="flex flex-col items-center gap-1 p-2 rounded-xl bg-slate-900/50 border border-slate-800/60">
            <ShieldCheck className="w-4 h-4 text-purple-400" />
            <span>Dados Isolados RLS</span>
          </div>
        </div>
      </div>
    </div>
  );
};
