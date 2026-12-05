import { api } from "./client";
import type {
  BancoLayout,
  FormatoDataCsv,
  ItemConfirmacaoExtrato,
  LinhaExtrato,
  RespostaProcessamentoExtrato,
} from "@/types";

export const importacaoExtratoApi = {
  processar: (contaId: string, arquivo: File, senha?: string) => {
    const form = new FormData();
    form.append("contaId", contaId);
    if (senha) form.append("senha", senha);
    form.append("arquivo", arquivo);
    return api.post<RespostaProcessamentoExtrato>("/importacao/extrato/processar", form).then((r) => r.data);
  },

  mapearCsv: (params: {
    contaId: string;
    textoArquivo: string;
    cabecalho: string[];
    indiceData: number;
    indiceDescricao: number;
    indiceValor: number | null;
    indiceDebito: number | null;
    indiceCredito: number | null;
    formatoData: FormatoDataCsv;
  }) => api.post<RespostaProcessamentoExtrato>("/importacao/extrato/mapear-csv", params).then((r) => r.data),

  previewMes: (contaId: string, linhas: LinhaExtrato[], mes?: string) =>
    api
      .post<{ itens: Extract<RespostaProcessamentoExtrato, { tipo: "preview" }>["itens"] }>("/importacao/extrato/preview-mes", {
        contaId,
        linhas,
        mes,
      })
      .then((r) => r.data),

  confirmar: (params: {
    contaId: string;
    banco: BancoLayout;
    hashArquivo: string;
    arquivoNome: string;
    itens: ItemConfirmacaoExtrato[];
  }) =>
    api
      .post<{ importados: number; importacaoId: string | null }>("/importacao/extrato/confirmar", params)
      .then((r) => r.data),
};
