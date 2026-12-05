/**
 * Categoria impressa pelo banco (BB: "Supermercados"; Itaú: "vestuário") → categoria do app, só
 * quando a equivalência é clara. "Saúde", "Serviços", "Outros" e "Outros lançamentos" não têm
 * equivalente único e ficam sem categoria. Nunca devolve "Cartão de crédito" (RN-02/RN-16).
 */

const EQUIVALENTES: Record<string, string> = {
  supermercados: "Supermercado",
  restaurantes: "Jantares e Saídas",
  vestuario: "Vestuário",
  viagem: "Férias e Viagens",
};

function semAcento(texto: string): string {
  return texto
    .replace(/[áàãâ]/g, "a")
    .replace(/[éê]/g, "e")
    .replace(/í/g, "i")
    .replace(/[óôõ]/g, "o")
    .replace(/ú/g, "u")
    .replace(/ç/g, "c")
    .replace(/[ÁÃ]/g, "A")
    .replace(/É/g, "E")
    .replace(/Í/g, "I")
    .replace(/Ó/g, "O")
    .replace(/Ú/g, "U")
    .replace(/Ç/g, "C");
}

export function categoriaDoApp(impressa: string | null, categorias: { id: string; nome: string; arquivada: boolean }[]): string | null {
  if (!impressa) return null;
  const nomeDoApp = EQUIVALENTES[semAcento(impressa).trim().toLowerCase()];
  if (!nomeDoApp) return null;
  const alvo = semAcento(nomeDoApp).toLowerCase();
  return categorias.find((c) => !c.arquivada && semAcento(c.nome).toLowerCase() === alvo)?.id ?? null;
}

export function ehCartaoDeCredito(nome: string): boolean {
  return semAcento(nome).toLowerCase() === semAcento("Cartão de crédito").toLowerCase();
}
