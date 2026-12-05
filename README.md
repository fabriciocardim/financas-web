# Finanças (web)

Reescrita web (Node.js + React) do app `financas-app` (Kotlin Multiplatform, Android), um controle
financeiro familiar que substitui a planilha `Controle_Financeiro_2026.xlsx`.

Diferente do app original (local-first, sem backend, sync por arquivo entre dois aparelhos), esta versão
usa um backend com banco compartilhado e login — os dois membros da família acessam os mesmos dados pela
web, sem precisar trocar arquivos.

## Escopo desta primeira versão (MVP)

Implementado:

- Login (e-mail/senha) e sessão por cookie.
- Início: painel do fechamento do **mês anterior** (durante o mês corrente os números são parciais, porque
  extrato e fatura só são importados quando o mês fecha) — card de resultado (saldo/receita/despesa do mês
  de referência e comparação em frases com o mês anterior a ele), saldo atual em contas, previsão do
  orçamento do mês corrente (receita/despesa previstas e saldo projetado no fim do mês e até o dia 20), e
  um checklist de fechamento (fatura importada por cartão, lançamentos sem categoria, saldo conferido por
  conta) com o lembrete de backup (7+ dias) quando devido; cada item leva à tela certa já no contexto
  (cartão/competência, mês).
- Cadastros: membros (fixos, 2), contas, cartões, grupos (fixos, seed) e categorias (CRUD completo:
  criar/editar/arquivar/excluir).
- Lançamentos: lançamento rápido (receita/despesa, conta ou cartão, parcelamento), edição, exclusão com
  desfazer, transferência entre contas, transformar lançamento em transferência, filtro por conta, busca,
  navegação por mês com totais.
- Orçamento anual por categoria/mês: aba Padrão + Jan..Dez, "restaurar padrão", "aplicar daqui até
  dezembro"/"a todos os meses", "forçar padrão em todos os meses", "copiar de {ano anterior}", média
  sugerida (3/6/12 meses), busca e filtro "só sem orçamento".
- Dashboard: alternador Mês/Ano, saldo do mês/acumulado/em contas, blocos Receitas/Despesas com
  detalhamento por categoria (com drill-down dos lançamentos), por membro e por conta; dashboard anual por
  grupo/categoria.
- Faturas de cartão: competência de lançamento de cartão calculada por fechamento/vencimento (RN-03), tela
  de fatura por cartão/mês com resumo (total, status ABERTA/FECHADA/PAGA, datas de fechamento e vencimento),
  lista de compras da fatura, "nova compra" e "pagar fatura" (gera lançamento `PAGAMENTO_FATURA`, com
  proteção contra pagamento em duplicidade).
- Patrimônio: bens (ativos) com avaliação mensal, contas e investimentos agregados por titular com saldo
  calculado e conciliação automática (divergência vs. o saldo confirmado do mês anterior), "confirmar
  saldo" e "informar saldo real" (cria lançamento `AJUSTE` quando diverge do calculado), passivos (faturas
  de cartão em aberto, clicáveis para abrir a fatura) e patrimônio líquido.
- Importação de extrato (PDF ou CSV) e fatura de cartão (PDF ou CSV): parsers de extrato para BB, Itaú,
  Nubank, Santander, Bradesco e Inter, mais um parser CSV genérico com mapeamento de colunas memorizado por
  layout; parsers de fatura para BB, Itaú e Nubank (PDF) e XP (CSV); PDF protegido por senha; dedup por
  hash de linha e de arquivo (RN-09); sugestão automática de categoria por regra/histórico/dicionário com
  aprendizado após 3 ocorrências (RN-10/RN-11); detecção de vínculo no extrato (transferência entre contas,
  pagamento de fatura) com confirmação/escolha manual quando ambíguo; agrupamento de parcelas e vínculo de
  estorno à compra original na fatura (R7/R8); avisos de competência e de valor legado migrado da planilha
  na categoria "Cartão de crédito" (RN-16).
- Backup e restauração: tela "Backup" gera e restaura um arquivo `.fsync` cifrado (Argon2id + AES-256-GCM,
  mesmo formato e parâmetros do app original) com todos os dados — compatível nos dois sentidos com o
  backup do app Android: um backup exportado pela web pode ser restaurado no app, e vice-versa. Ao
  restaurar, logins existentes são preservados (mesma senha) para membros que já existiam; membros novos
  (ex.: primeira importação de um backup do app) recebem um login padrão
  `{prefixo-em-minúsculo}@financas.local` / `financas123`.

Fora desta primeira versão (planejado para fases seguintes, ver `/tmp` do levantamento de domínio ou pedir
que seja retomado): estorno de lançamento de cartão fora do fluxo de importação de fatura, fechamento de
mês com conciliação (checklist CK-01, uma tela separada — a conciliação de saldo por conta em si já está
implementada dentro de Patrimônio), alertas de padrão (CK-02), sugestões de orçamento (CK-03), "dividir
lançamento em várias categorias", "recategorizar em lote" e dívidas com amortização (Price/SAC) (nunca
existiram de fato no app original, apesar de descritos na PRD).

## Stack

- **Backend** (`apps/api`): Node.js, TypeScript, Express, Prisma + SQLite, Zod, JWT em cookie httpOnly.
- **Frontend** (`apps/web`): React, TypeScript, Vite, Tailwind CSS, TanStack Query, React Router.

## Como rodar

Pré-requisito: Node.js 20+.

```bash
npm install
```

### Backend

```bash
cd apps/api
cp .env.example .env   # ajuste JWT_SECRET em produção
npx prisma migrate dev
npm run seed            # cria grupos/categorias/2 membros + 2 usuários de login
npm run dev              # http://localhost:4000
```

Usuários criados pelo seed (troque a senha depois de logar):

- `membro1@financas.local` / `financas123`
- `membro2@financas.local` / `financas123`

### Frontend

```bash
cd apps/web
npm run dev               # http://localhost:5173 (proxy para a API em /api)
```

Abra `http://localhost:5173`, faça login com um dos usuários acima.

### Backup e restauração

Dentro do app, a tela "Backup" (link no menu lateral) permite exportar um arquivo `.fsync` cifrado com
todos os dados (senha à sua escolha) e restaurar a partir de um arquivo `.fsync` — seja um backup gerado
pela própria web, seja um backup exportado da tela "Backup" do app Android original: o formato é
compatível nos dois sentidos. Restaurar substitui todos os dados atuais pelos do arquivo.

### Importar dados reais do app original (.fsync) via linha de comando

Alternativa à tela "Backup" acima, útil para a primeira carga de dados sem precisar logar antes: se você
tem um backup exportado do app Android original (arquivo `.fsync`), pode importar seus dados reais
(membros, contas, cartões, categorias, lançamentos, orçamento) no lugar dos dados de exemplo do seed:

```bash
cd apps/api
FSYNC_PASSWORD='senha-usada-ao-exportar-o-backup' npm run import:fsync -- /caminho/para/arquivo.fsync
```

**Atenção:** isso apaga lançamentos, orçamento, cadastros e usuários de login atuais antes de importar
(mesmo efeito do "restaurar backup" no app original — substitui tudo). Para cada membro importado é
criado um login `{prefixo-em-minúsculo}@financas.local`, com a senha `financas123` (ou o valor da
variável `IMPORT_LOGIN_PASSWORD`, se definida); troque a senha depois de entrar. Dados fora do escopo do
MVP (ativos, dívidas, histórico de importações de extrato/fatura, conciliação) não são importados — só
cadastros, lançamentos e orçamento.

### Build de produção

```bash
npm run build   # roda build do backend (tsc) e do frontend (vite build), na raiz do monorepo
```

## Estrutura

```
apps/
  api/            API Express + Prisma
    prisma/       schema.prisma + migrations
    src/
      routes/     um router por domínio (auth, contas, cartoes, categorias, lancamentos, orcamento,
                  dashboard, importacao-extrato, importacao-fatura, backup)
      lib/        regras de negócio puras (money, competência, orçamento, dashboard) + auth
        importacao/  parsers de extrato/fatura por banco, detecção de layout, dedup, parcelamento,
                     detecção de vínculo — portados do Kotlin original
        backup-crypto.ts, backup-snapshot.ts  cifra/decifra e dump/restore do .fsync
      seed.ts      grupos/categorias/membros/usuários iniciais
  web/            SPA React
    src/
      api/        clientes HTTP por domínio
      pages/      uma pasta por tela (lancamentos, orcamento, dashboard, contas, cartoes, categorias,
                  importacao, backup)
      components/ componentes compartilhados (Modal, CampoValor com máscara, SeletorMes, ...)
      context/    autenticação e toast/undo
```

## Notas de fidelidade ao app original

O comportamento de negócio (sinal de valores, competência de cartão, regras RN-12 de orçamento, fórmulas
do dashboard etc.) foi extraído do código-fonte Kotlin real do `financas-app`, não da documentação (PRD e
roadmap estavam desatualizados em alguns pontos — por exemplo, duas funcionalidades descritas na PRD
("dividir lançamento em categorias" e "recategorizar em lote") nunca chegaram a ser implementadas no app
original, e não foram replicadas aqui por não terem uma referência real de comportamento).
