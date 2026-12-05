import { api } from "./client";

export interface ResumoBackup {
  contagemPorTabela: Record<string, number>;
  formatoVersao: number;
  deviceIdOrigem: string;
}

export type Dump = Record<string, Record<string, string | number | null>[]>;

export type RespostaValidacao =
  | { tipo: "valido"; resumo: ResumoBackup; dump: Dump }
  | { tipo: "senha_ou_arquivo_invalido" }
  | { tipo: "versao_nao_suportada" };

function nomeArquivoDoHeader(contentDisposition: string | undefined, fallback: string): string {
  const match = contentDisposition?.match(/filename="([^"]+)"/);
  return match?.[1] ?? fallback;
}

export const backupApi = {
  status: () => api.get<{ ultimoBackupEm: string | null }>("/backup/status").then((r) => r.data),

  exportar: async (senha: string) => {
    const resposta = await api.post("/backup/exportar", { senha }, { responseType: "blob" });
    const nomeArquivo = nomeArquivoDoHeader(resposta.headers["content-disposition"], "financas-backup.fsync");
    return { blob: resposta.data as Blob, nomeArquivo };
  },

  validar: (arquivo: File, senha: string) => {
    const form = new FormData();
    form.append("senha", senha);
    form.append("arquivo", arquivo);
    return api.post<RespostaValidacao>("/backup/validar", form).then((r) => r.data);
  },

  confirmar: (dump: Dump) =>
    api.post<{ contagemPorTabela: Record<string, number> }>("/backup/confirmar", { dump }).then((r) => r.data),
};
