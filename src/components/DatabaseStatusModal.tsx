import React, { useState, useEffect } from 'react';
import { Modal } from './ui/Modal';
import { Button } from './ui/Button';
import { Badge } from './ui/Badge';
import { checkSupabaseConnection } from '@/lib/supabase';
import { Database, CheckCircle2, AlertTriangle, Copy, ExternalLink, RefreshCw } from 'lucide-react';

interface DatabaseStatusModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DatabaseStatusModal: React.FC<DatabaseStatusModalProps> = ({ isOpen, onClose }) => {
  const [checking, setChecking] = useState(false);
  const [status, setStatus] = useState<{ connected: boolean; tablesExist: boolean; error?: string }>({
    connected: true,
    tablesExist: false,
  });
  const [copied, setCopied] = useState(false);

  const verify = async () => {
    setChecking(true);
    const result = await checkSupabaseConnection();
    setStatus(result);
    setChecking(false);
  };

  useEffect(() => {
    if (isOpen) {
      verify();
    }
  }, [isOpen]);

  const handleCopySql = async () => {
    try {
      // Fetch or use schema
      const res = await fetch('/supabase/schema.sql');
      const text = res.ok ? await res.text() : '-- Veja o arquivo supabase/schema.sql na raiz do projeto';
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Conexão com Banco de Dados Supabase" size="lg">
      <div className="space-y-5">
        <div className="flex items-center justify-between p-4 rounded-xl bg-slate-950/60 border border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-white">Supabase PostgreSQL</p>
              <p className="text-xs text-slate-400">cicdgeswdewaugcgwyyo.supabase.co</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {status.tablesExist ? (
              <Badge variant="success" className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" /> Tabelas Prontas
              </Badge>
            ) : (
              <Badge variant="warning" className="flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" /> Modo Local / Sem Tabelas
              </Badge>
            )}
            <Button size="icon" variant="ghost" onClick={verify} isLoading={checking} title="Verificar novamente">
              <RefreshCw className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {!status.tablesExist ? (
          <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-300 space-y-2">
            <p className="font-semibold text-amber-200 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              Tabelas ainda não criadas no projeto Supabase remoto
            </p>
            <p className="text-slate-300 leading-relaxed">
              O aplicativo está funcionando 100% no modo local com persistência offline e cálculo em tempo real.
              Para habilitar o salvamento em nuvem no Supabase, copie o script SQL abaixo e execute-o no painel do Supabase.
            </p>
          </div>
        ) : (
          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-300 space-y-1">
            <p className="font-semibold text-emerald-200 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              Tabelas PostgreSQL e Políticas RLS ativas
            </p>
            <p className="text-slate-300">
              Todas as operações estão sincronizadas diretamente com a sua instância do Supabase.
            </p>
          </div>
        )}

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
              Script de Migração SQL (supabase/schema.sql)
            </label>
            <Button size="sm" variant="outline" onClick={handleCopySql} className="gap-1.5">
              <Copy className="w-3.5 h-3.5" />
              {copied ? 'Copiado!' : 'Copiar SQL'}
            </Button>
          </div>
          <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 text-xs text-slate-400 font-mono overflow-x-auto max-h-40">
            <code>
              {`-- Tabelas criadas pelo script:
- profiles (perfis de usuário)
- vehicles (veículos com referências de consumo)
- fuel_stations (postos com coordenadas)
- refuelings (abastecimentos completos e parciais)
- trips (viagens manuais e GPS)
- gps_points (pontos de geolocalização com precisão)
- consumption_cycles (ciclos tanque-cheio a tanque-cheio)`}
            </code>
          </div>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-slate-800">
          <a
            href="https://supabase.com/dashboard/project/cicdgeswdewaugcgwyyo/sql"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1 font-medium"
          >
            Abrir SQL Editor no Supabase <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <Button onClick={onClose} size="sm">
            Fechar
          </Button>
        </div>
      </div>
    </Modal>
  );
};
