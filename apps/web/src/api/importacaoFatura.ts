import { api } from "./client";
import type { FaturaLida, ItemConfirmacaoFatura, RespostaProcessamentoFatura } from "@/types";

export const importacaoFaturaApi = {
  processar: (cartaoId: string, arquivo: File, senha?: string) => {
    const form = new FormData();
    form.append("cartaoId", cartaoId);
    if (senha) form.append("senha", senha);
    form.append("arquivo", arquivo);
    return api.post<RespostaProcessamentoFatura>("/importacao/fatura/processar", form).then((r) => r.data);
  },

  mudarCompetenciaCsv: (params: { cartaoId: string; textoCsv: string; arquivoNome: string; competencia: string }) =>
    api.post<RespostaProcessamentoFatura>("/importacao/fatura/mudar-competencia-csv", params).then((r) => r.data),

  confirmar: (params: {
    cartaoId: string;
    hashArquivo: string;
    arquivoNome: string;
    fatura: FaturaLida;
    itens: ItemConfirmacaoFatura[];
  }) =>
    api
      .post<{ importados: number; importacaoId: string | null; competencia: string }>("/importacao/fatura/confirmar", params)
      .then((r) => r.data),

  desfazer: (importacaoId: string) => api.post(`/importacao/fatura/${importacaoId}/desfazer`).then((r) => r.data),
};
