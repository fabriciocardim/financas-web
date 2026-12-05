import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { backupApi, type Dump, type ResumoBackup } from "@/api/backup";
import { Modal } from "@/components/Modal";
import { useToast } from "@/context/ToastContext";

function formatarData(iso: string): string {
  return new Date(iso).toLocaleDateString("pt-BR");
}

export function BackupPage() {
  const toast = useToast();
  const { data: status, refetch: refetchStatus } = useQuery({ queryKey: ["backup-status"], queryFn: backupApi.status });

  const [senhaExportar, setSenhaExportar] = useState("");
  const [erroExportar, setErroExportar] = useState<string | null>(null);
  const [exportando, setExportando] = useState(false);

  const [arquivo, setArquivo] = useState<File | null>(null);
  const [senhaRestaurar, setSenhaRestaurar] = useState("");
  const [erroRestaurar, setErroRestaurar] = useState<string | null>(null);
  const [validando, setValidando] = useState(false);
  const [validado, setValidado] = useState<{ resumo: ResumoBackup; dump: Dump } | null>(null);
  const [restaurando, setRestaurando] = useState(false);
  const [restauracaoConcluida, setRestauracaoConcluida] = useState(false);

  async function exportar() {
    if (!senhaExportar.trim()) {
      setErroExportar("Informe uma senha para exportar o backup");
      return;
    }
    setExportando(true);
    setErroExportar(null);
    try {
      const { blob, nomeArquivo } = await backupApi.exportar(senhaExportar);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = nomeArquivo;
      a.click();
      URL.revokeObjectURL(url);
      setSenhaExportar("");
      refetchStatus();
      toast.mostrar("Backup exportado com sucesso.");
    } catch {
      setErroExportar("Não foi possível exportar o backup.");
    } finally {
      setExportando(false);
    }
  }

  async function validar() {
    if (!arquivo || !senhaRestaurar.trim()) return;
    setValidando(true);
    setErroRestaurar(null);
    try {
      const resposta = await backupApi.validar(arquivo, senhaRestaurar);
      if (resposta.tipo === "senha_ou_arquivo_invalido") {
        setErroRestaurar("Arquivo inválido, corrompido ou senha incorreta");
      } else if (resposta.tipo === "versao_nao_suportada") {
        setErroRestaurar("Este backup foi feito por uma versão mais nova — atualize o app para restaurá-lo");
      } else {
        setValidado({ resumo: resposta.resumo, dump: resposta.dump });
      }
    } catch {
      setErroRestaurar("Não foi possível ler o arquivo.");
    } finally {
      setValidando(false);
    }
  }

  async function confirmarRestauracao() {
    if (!validado) return;
    setRestaurando(true);
    try {
      await backupApi.confirmar(validado.dump);
      setValidado(null);
      setArquivo(null);
      setSenhaRestaurar("");
      setRestauracaoConcluida(true);
      toast.mostrar("Backup restaurado com sucesso.");
    } catch {
      setErroRestaurar("Não foi possível restaurar o backup.");
      setValidado(null);
    } finally {
      setRestaurando(false);
    }
  }

  const totalEntidades = validado ? Object.values(validado.resumo.contagemPorTabela).reduce((a, b) => a + b, 0) : 0;

  return (
    <div className="max-w-xl space-y-6 pb-10">
      <h1 className="text-lg font-semibold text-slate-900">Backup</h1>

      <section className="space-y-3 rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
        <h2 className="text-base font-medium text-slate-900">Exportar backup</h2>
        <p className="text-sm text-slate-500">
          {status?.ultimoBackupEm ? `Último backup: ${formatarData(status.ultimoBackupEm)}` : "Nenhum backup ainda"}
        </p>
        <p className="text-xs text-slate-400">
          Gera um arquivo cifrado (.fsync) com todos os dados — compatível com o backup do app original, pode ser
          restaurado em qualquer um dos dois.
        </p>
        <div>
          <input
            type="password"
            value={senhaExportar}
            onChange={(e) => {
              setSenhaExportar(e.target.value);
              setErroExportar(null);
            }}
            placeholder="Senha do backup"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
          />
          {erroExportar && <p className="mt-1 text-xs text-red-600">{erroExportar}</p>}
        </div>
        <button
          onClick={exportar}
          disabled={exportando}
          className="rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
        >
          {exportando ? "Exportando..." : "Exportar backup"}
        </button>
      </section>

      <section className="space-y-3 rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-100">
        <h2 className="text-base font-medium text-slate-900">Restaurar backup</h2>
        <p className="text-xs text-amber-700">
          Restaurar substitui TODOS os dados atuais pelos do arquivo. Dados não salvos no backup serão perdidos.
        </p>

        <input
          type="file"
          accept=".fsync,*/*"
          onChange={(e) => {
            setArquivo(e.target.files?.[0] ?? null);
            setErroRestaurar(null);
            setRestauracaoConcluida(false);
          }}
          className="block w-full text-sm text-slate-600"
        />

        {arquivo && (
          <>
            <input
              type="password"
              value={senhaRestaurar}
              onChange={(e) => {
                setSenhaRestaurar(e.target.value);
                setErroRestaurar(null);
              }}
              placeholder="Senha do backup"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            />
            {erroRestaurar && <p className="text-xs text-red-600">{erroRestaurar}</p>}
            <button
              onClick={validar}
              disabled={validando || !senhaRestaurar.trim()}
              className="rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
            >
              {validando ? "Validando..." : "Validar"}
            </button>
          </>
        )}

        {restauracaoConcluida && <p className="text-sm text-emerald-700">Backup restaurado com sucesso.</p>}
      </section>

      {validado && (
        <Modal
          title="Confirmar restauração"
          onClose={() => setValidado(null)}
          footer={
            <>
              <button onClick={() => setValidado(null)} className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">
                Cancelar
              </button>
              <button
                onClick={confirmarRestauracao}
                disabled={restaurando}
                className="rounded-lg bg-red-600 px-3 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
              >
                {restaurando ? "Restaurando..." : "Restaurar"}
              </button>
            </>
          }
        >
          <p className="text-sm text-slate-700">
            Isso vai substituir TODOS os dados atuais pelos deste backup. Dados não salvos neste arquivo serão
            perdidos.
          </p>
          <p className="text-sm text-slate-500">Entidades no arquivo: {totalEntidades}</p>
        </Modal>
      )}
    </div>
  );
}
