import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Modal } from "@/components/Modal";
import { CampoValor } from "@/components/CampoValor";
import { useMembros } from "@/hooks/useCadastros";
import { ativosApi } from "@/api/ativos";
import type { Ativo, TipoAtivo } from "@/types";

const TIPOS: { valor: TipoAtivo; rotulo: string }[] = [
  { valor: "IMOVEL", rotulo: "Imóvel" },
  { valor: "VEICULO", rotulo: "Veículo" },
  { valor: "BEM_MOVEL", rotulo: "Bem móvel" },
  { valor: "OUTRO", rotulo: "Outro" },
];

function sugerirAvaliacao(ativo: Ativo, avaliacoes: { competencia: string; valorCentavos: number }[], mes: string) {
  const maisRecente = avaliacoes
    .filter((a) => a.competencia <= mes)
    .sort((a, b) => (a.competencia < b.competencia ? 1 : -1))[0];
  return maisRecente ? maisRecente.valorCentavos : ativo.valorAquisicaoCentavos;
}

export function AtivoFormModal({ ativo, mes, onClose }: { ativo: Ativo | null; mes: string; onClose: () => void }) {
  const queryClient = useQueryClient();
  const { data: membros = [] } = useMembros();
  const { data: avaliacoes = [] } = useQuery({
    queryKey: ["ativos", ativo?.id, "avaliacoes"],
    queryFn: () => ativosApi.avaliacoes(ativo!.id),
    enabled: !!ativo,
  });

  const [tipo, setTipo] = useState<TipoAtivo>(ativo?.tipo ?? "BEM_MOVEL");
  const [nome, setNome] = useState(ativo?.nome ?? "");
  const [titularId, setTitularId] = useState(ativo?.titularId ?? "");
  const [valorAquisicaoCentavos, setValorAquisicaoCentavos] = useState(ativo?.valorAquisicaoCentavos ?? 0);
  const [dataAquisicao, setDataAquisicao] = useState(ativo?.dataAquisicao.slice(0, 10) ?? new Date().toISOString().slice(0, 10));
  const [avaliacaoCentavos, setAvaliacaoCentavos] = useState(0);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (ativo) setAvaliacaoCentavos(sugerirAvaliacao(ativo, avaliacoes, mes));
  }, [ativo, avaliacoes, mes]);

  async function invalidar() {
    await queryClient.invalidateQueries({ queryKey: ["ativos"] });
    await queryClient.invalidateQueries({ queryKey: ["patrimonio-resumo"] });
  }

  async function salvar() {
    setErro(null);
    if (!nome.trim() || !titularId) return setErro("Preencha nome e titular");
    setSalvando(true);
    try {
      if (ativo) {
        await ativosApi.atualizar(ativo.id, { nome, titularId });
        await ativosApi.salvarAvaliacao(ativo.id, mes, avaliacaoCentavos);
      } else {
        await ativosApi.criar({ tipo, nome, titularId, valorAquisicaoCentavos, dataAquisicao: `${dataAquisicao}T00:00:00.000Z` });
      }
      await invalidar();
      onClose();
    } catch {
      setErro("Não foi possível salvar.");
    } finally {
      setSalvando(false);
    }
  }

  async function arquivar() {
    if (!ativo) return;
    setSalvando(true);
    try {
      await ativosApi.arquivar(ativo.id);
      await invalidar();
      onClose();
    } catch {
      setErro("Não foi possível arquivar.");
      setSalvando(false);
    }
  }

  return (
    <Modal
      title={ativo ? "Editar bem" : "Novo bem"}
      onClose={onClose}
      footer={
        <>
          {ativo && (
            <button
              onClick={arquivar}
              disabled={salvando}
              className="mr-auto rounded-lg px-4 py-2 text-sm text-despesa hover:bg-red-50"
            >
              Arquivar
            </button>
          )}
          <button onClick={onClose} className="rounded-lg px-4 py-2 text-sm text-slate-500 hover:bg-slate-100">
            Cancelar
          </button>
          <button
            onClick={salvar}
            disabled={salvando}
            className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
          >
            {salvando ? "Salvando…" : ativo ? "Salvar avaliação" : "Criar"}
          </button>
        </>
      }
    >
      <div>
        <label className="mb-1 block text-xs font-medium text-slate-500">Tipo</label>
        <select
          value={tipo}
          onChange={(e) => setTipo(e.target.value as TipoAtivo)}
          disabled={!!ativo}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50 disabled:text-slate-400"
        >
          {TIPOS.map((t) => (
            <option key={t.valor} value={t.valor}>
              {t.rotulo}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-slate-500">Nome</label>
        <input
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-slate-500">Titular</label>
        <select
          value={titularId}
          onChange={(e) => setTitularId(e.target.value)}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
        >
          <option value="" disabled>
            Selecione
          </option>
          {membros.map((m) => (
            <option key={m.id} value={m.id}>
              {m.nome}
            </option>
          ))}
        </select>
      </div>

      {!ativo && (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">Valor de aquisição</label>
            <CampoValor valorCentavos={valorAquisicaoCentavos} onChange={setValorAquisicaoCentavos} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">Data de aquisição</label>
            <input
              type="date"
              value={dataAquisicao}
              onChange={(e) => setDataAquisicao(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>
      )}

      {ativo && (
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500">Avaliação do mês</label>
          <CampoValor valorCentavos={avaliacaoCentavos} onChange={setAvaliacaoCentavos} />
        </div>
      )}

      {erro && <p className="text-sm text-despesa">{erro}</p>}
    </Modal>
  );
}
