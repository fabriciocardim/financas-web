import bcrypt from "bcryptjs";
import { prisma } from "./prisma.js";

const GRUPOS = [
  { ordem: 1, nome: "Renda", tipo: "RENDA" },
  { ordem: 2, nome: "Moradia", tipo: "DESPESA" },
  { ordem: 3, nome: "Transporte", tipo: "DESPESA" },
  { ordem: 4, nome: "Saúde", tipo: "DESPESA" },
  { ordem: 5, nome: "Despesas Recorrentes", tipo: "DESPESA" },
  { ordem: 6, nome: "Diversão", tipo: "DESPESA" },
  { ordem: 7, nome: "Pet", tipo: "DESPESA" },
  { ordem: 8, nome: "Imóveis", tipo: "DESPESA" },
  { ordem: 9, nome: "Presentes", tipo: "DESPESA" },
  { ordem: 10, nome: "Diversos", tipo: "DESPESA" },
  { ordem: 11, nome: "Investimentos", tipo: "DESPESA" },
  { ordem: 12, nome: "Obrigações", tipo: "DESPESA" },
] as const;

type Natureza = "FIXA" | "VARIAVEL" | "EVENTUAL";
type Recorrencia = "MENSAL" | "ANUAL" | "NENHUMA";

interface CategoriaSeed {
  grupoOrdem: number;
  nome: string;
  natureza: Natureza;
  recorrencia: Recorrencia;
}

function cat(grupoOrdem: number, nome: string, natureza: Natureza, recorrencia: Recorrencia = "MENSAL"): CategoriaSeed {
  return { grupoOrdem, nome, natureza, recorrencia };
}

const CATEGORIAS: CategoriaSeed[] = [
  // 1. Renda
  cat(1, "Salários", "FIXA"),
  cat(1, "VR + SS", "FIXA"),
  cat(1, "Outros", "VARIAVEL", "NENHUMA"),
  // 2. Moradia
  cat(2, "Aluguel", "FIXA"),
  cat(2, "Condomínio", "FIXA"),
  cat(2, "IPTU", "FIXA", "ANUAL"),
  cat(2, "Energia Elétrica", "VARIAVEL"),
  cat(2, "Água", "VARIAVEL"),
  cat(2, "Celular", "FIXA"),
  cat(2, "Internet e TV", "FIXA"),
  cat(2, "Empregada e Diarista", "VARIAVEL"),
  cat(2, "Piscina", "FIXA"),
  cat(2, "Manutenção", "EVENTUAL", "NENHUMA"),
  cat(2, "Outros", "VARIAVEL", "NENHUMA"),
  // 3. Transporte
  cat(3, "IPVA/Licenc.", "FIXA", "ANUAL"),
  cat(3, "Combustível", "VARIAVEL"),
  cat(3, "Seguro", "FIXA", "ANUAL"),
  cat(3, "Estacionamento", "VARIAVEL"),
  cat(3, "Lavagem", "VARIAVEL"),
  cat(3, "Manutenção", "EVENTUAL", "NENHUMA"),
  // 4. Saúde
  cat(4, "Seguro Saúde", "FIXA"),
  cat(4, "Médico/Dentista", "VARIAVEL", "NENHUMA"),
  cat(4, "Remédios", "VARIAVEL"),
  cat(4, "Esportes", "FIXA"),
  cat(4, "Seguro de vida", "FIXA", "ANUAL"),
  cat(4, "Outros", "VARIAVEL", "NENHUMA"),
  // 5. Despesas Recorrentes
  cat(5, "Supermercado", "VARIAVEL"),
  cat(5, "Alimentação", "VARIAVEL"),
  cat(5, "Artigos Pessoais", "VARIAVEL"),
  cat(5, "Vestuário", "VARIAVEL", "NENHUMA"),
  cat(5, "Limpeza", "VARIAVEL"),
  cat(5, "Educação/Cursos", "FIXA"),
  cat(5, "Salão e Barbearia", "VARIAVEL"),
  cat(5, "Outros (VR)", "VARIAVEL", "NENHUMA"),
  // 6. Diversão
  cat(6, "Outros", "VARIAVEL", "NENHUMA"),
  cat(6, "Bebidas", "VARIAVEL"),
  cat(6, "Férias e Viagens", "EVENTUAL", "NENHUMA"),
  cat(6, "Eventos", "EVENTUAL", "NENHUMA"),
  cat(6, "Jantares e Saídas", "VARIAVEL"),
  // 7. Pet
  cat(7, "Ração e Petiscos", "VARIAVEL"),
  cat(7, "Veterinário", "VARIAVEL", "NENHUMA"),
  cat(7, "Vacinas e Medicamentos", "EVENTUAL", "ANUAL"),
  cat(7, "Banho e Tosa", "VARIAVEL"),
  cat(7, "Plano de Saúde Pet", "FIXA"),
  cat(7, "Acessórios", "VARIAVEL", "NENHUMA"),
  cat(7, "Outros", "VARIAVEL", "NENHUMA"),
  // 8. Imóveis
  cat(8, "Imóvel 1", "EVENTUAL"),
  cat(8, "Imóvel 2", "EVENTUAL"),
  cat(8, "Imóvel 3", "EVENTUAL"),
  cat(8, "Obra", "EVENTUAL", "NENHUMA"),
  // 9. Presentes
  cat(9, "Aniversários", "EVENTUAL", "NENHUMA"),
  cat(9, "Natal", "EVENTUAL", "ANUAL"),
  cat(9, "Doações", "VARIAVEL", "NENHUMA"),
  cat(9, "Outros", "VARIAVEL", "NENHUMA"),
  // 10. Diversos
  cat(10, "Tarifas Bancárias", "VARIAVEL"),
  cat(10, "Gasto Pessoal", "VARIAVEL"),
  // 11. Investimentos
  cat(11, "Poupança", "VARIAVEL", "NENHUMA"),
  cat(11, "Aplicações", "VARIAVEL", "NENHUMA"),
  cat(11, "Previdência", "FIXA"),
  cat(11, "Faculdade (reserva)", "VARIAVEL", "NENHUMA"),
  // 12. Obrigações
  cat(12, "Empréstimos", "FIXA"),
  cat(12, "Impostos", "EVENTUAL", "ANUAL"),
  cat(12, "Cartão de crédito", "VARIAVEL", "NENHUMA"),
  cat(12, "Contabilidade", "FIXA"),
  cat(12, "DAS", "FIXA"),
  cat(12, "INSS", "FIXA"),
];

async function main() {
  console.log("Seed: grupos...");
  const grupoIdPorOrdem = new Map<number, string>();
  for (const g of GRUPOS) {
    const grupo = await prisma.grupo.upsert({
      where: { id: `seed-grupo-${g.ordem}` },
      create: { id: `seed-grupo-${g.ordem}`, nome: g.nome, tipo: g.tipo, ordem: g.ordem },
      update: { nome: g.nome, tipo: g.tipo, ordem: g.ordem },
    });
    grupoIdPorOrdem.set(g.ordem, grupo.id);
  }

  console.log("Seed: categorias...");
  for (const c of CATEGORIAS) {
    const grupoId = grupoIdPorOrdem.get(c.grupoOrdem)!;
    const existente = await prisma.categoria.findUnique({
      where: { nome_grupoId: { nome: c.nome, grupoId } },
    });
    if (existente) {
      await prisma.categoria.update({
        where: { id: existente.id },
        data: { natureza: c.natureza, recorrencia: c.recorrencia },
      });
    } else {
      await prisma.categoria.create({
        data: { nome: c.nome, grupoId, natureza: c.natureza, recorrencia: c.recorrencia },
      });
    }
  }

  console.log("Seed: membros e usuários...");
  const membro1 = await prisma.membro.upsert({
    where: { id: "seed-membro-1" },
    create: { id: "seed-membro-1", nome: "Membro 1", prefixo: "1" },
    update: {},
  });
  const membro2 = await prisma.membro.upsert({
    where: { id: "seed-membro-2" },
    create: { id: "seed-membro-2", nome: "Membro 2", prefixo: "2" },
    update: {},
  });

  const senhaPadrao = process.env.SEED_PASSWORD ?? "financas123";
  const passwordHash = await bcrypt.hash(senhaPadrao, 10);

  for (const [membro, email] of [
    [membro1, "membro1@financas.local"],
    [membro2, "membro2@financas.local"],
  ] as const) {
    await prisma.user.upsert({
      where: { membroId: membro.id },
      create: { email, passwordHash, membroId: membro.id },
      update: {},
    });
  }

  console.log("\nSeed concluído.");
  console.log("Usuários criados (troque a senha depois de logar):");
  console.log(`  membro1@financas.local / ${senhaPadrao}`);
  console.log(`  membro2@financas.local / ${senhaPadrao}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
