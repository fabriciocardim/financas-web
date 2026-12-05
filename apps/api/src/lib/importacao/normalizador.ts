/**
 * Normaliza uma descrição de lançamento para fins de comparação (RN-10): remove datas, números de
 * parcela, códigos de autorização e sufixos de cidade conhecida.
 */

const DATA_OU_PARCELA = /\b\d{1,2}[/-]\d{1,2}([/-]\d{2,4})?\b/g;
const CODIGO_LONGO = /\b\d{4,}\b/g;
const ESPACOS = /\s+/g;

// As ~10 maiores capitais brasileiras — lista fixa, pragmática, não exaustiva; cidades com nome
// mais longo primeiro, para não cortar pela metade.
const CIDADES = [
  "SAO PAULO",
  "RIO DE JANEIRO",
  "BRASILIA",
  "SALVADOR",
  "FORTALEZA",
  "BELO HORIZONTE",
  "MANAUS",
  "CURITIBA",
  "RECIFE",
  "PORTO ALEGRE",
].sort((a, b) => b.length - a.length);

// O banco trunca a descrição pra caber numa coluna de largura fixa, cortando os últimos
// caracteres (ex.: "FABRICIO" -> "FABRICI", "COELBA" -> "COELB"). Tolera até 2 caracteres
// cortados, exigindo um prefixo de pelo menos 4 caracteres pra evitar falso positivo.
const TRUNCAMENTO_MAXIMO_CORTE = 2;
const TRUNCAMENTO_PREFIXO_MINIMO = 4;

export function normalizar(descricao: string): string {
  let texto = descricao.toUpperCase();
  texto = texto.replace(DATA_OU_PARCELA, "");
  texto = texto.replace(CODIGO_LONGO, "");
  texto = removerSufixoDeCidade(texto.trim());
  return texto.replace(ESPACOS, " ").trim();
}

function removerSufixoDeCidade(texto: string): string {
  for (const cidade of CIDADES) {
    if (texto.endsWith(cidade)) {
      return texto.slice(0, texto.length - cidade.length);
    }
  }
  return texto;
}

/**
 * `texto` contém `referencia` (nome de Membro, palavra-chave de categorização) mesmo que o banco
 * tenha truncado o fim da descrição — casa também um prefixo de `referencia` com até
 * TRUNCAMENTO_MAXIMO_CORTE caracteres cortados do final, desde que o prefixo resultante tenha pelo
 * menos TRUNCAMENTO_PREFIXO_MINIMO caracteres.
 */
export function contemTolerandoTruncamento(texto: string, referencia: string): boolean {
  const textoMaiusculo = texto.toUpperCase();
  const referenciaMaiuscula = referencia.toUpperCase();
  if (textoMaiusculo.includes(referenciaMaiuscula)) return true;
  for (let corte = 1; corte <= TRUNCAMENTO_MAXIMO_CORTE; corte++) {
    const tamanho = referenciaMaiuscula.length - corte;
    if (tamanho < TRUNCAMENTO_PREFIXO_MINIMO) break;
    if (textoMaiusculo.includes(referenciaMaiuscula.slice(0, tamanho))) return true;
  }
  return false;
}
