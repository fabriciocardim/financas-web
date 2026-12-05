import { PasswordException, PDFParse } from "pdf-parse";

/**
 * Extração de texto de PDF local (sem upload a serviço externo). Porta o contrato de
 * `PdfTextExtractor.kt` (Android, PDFBox) para `pdf-parse` (pdf.js) no Node. pdf.js expõe o motivo
 * exato da falha de senha via `PasswordException.cause.code` (1=NEED_PASSWORD, 2=INCORRECT_PASSWORD,
 * de `PasswordResponses` do próprio pdf.js) — não é preciso inferir pela ausência do parâmetro.
 */
export type PdfExtractionResult =
  | { tipo: "sucesso"; texto: string }
  | { tipo: "senha_necessaria" }
  | { tipo: "senha_incorreta" }
  | { tipo: "falha"; motivo: string };

const NEED_PASSWORD = 1;
const INCORRECT_PASSWORD = 2;

export async function extrairTextoPdf(bytes: Uint8Array, senha?: string): Promise<PdfExtractionResult> {
  const parser = new PDFParse({ data: bytes, password: senha });
  try {
    const resultado = await parser.getText();
    return { tipo: "sucesso", texto: resultado.text };
  } catch (erro) {
    if (erro instanceof PasswordException) {
      const codigo = (erro.cause as { code?: number } | undefined)?.code;
      return codigo === INCORRECT_PASSWORD ? { tipo: "senha_incorreta" } : { tipo: "senha_necessaria" };
    }
    return { tipo: "falha", motivo: erro instanceof Error ? erro.message : "Falha ao ler o PDF" };
  } finally {
    await parser.destroy();
  }
}
