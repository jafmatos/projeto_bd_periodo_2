Atue como um Engenheiro de Software Full-Stack Sênior. Desenvolva um sistema web completo de Gestão Financeira Pessoal, com projetos de **Backend** e **Frontend** totalmente separados, utilizando **Node.js + TypeScript** em ambas as camadas.

---

### 0. RESTRIÇÃO ESTRITA DE ESCOPO (MUITO IMPORTANTE)
* **Não inclua funcionalidades, telas, filtros, automações, exportações, notificações ou campos extras que não estejam especificados nos requisitos (RF001 a RF021), nos Casos de Uso, no DER ou neste prompt.**
* Atenha-se estritamente ao que foi solicitado. Evite "puxadinhos" ou features inventadas por conta própria.

---

### 1. ARQUITETURA E STACK TECNOLÓGICA

Estruture o workspace em duas pastas principais na raiz: `/backend` e `/frontend`.

#### Backend (`/backend`)
* **Runtime & Linguagem:** Node.js com TypeScript (strict mode).
* **Framework HTTP:** Fastify ou Express (com validação de schemas via Zod).
* **Banco de Dados & ORM:** Prisma ORM ou Drizzle ORM configurado com PostgreSQL (ou SQLite para facilitar execução local imediata, mantendo compatibilidade SQL).
* **Autenticação & Segurança:** JWT (Bearer Token), hashing de senhas com `bcrypt`/`argon2`, e serviço de envio de e-mail via Nodemailer (com fallback para log no console em ambiente de desenvolvimento para facilitar testes do código OTP).
* **Agendamentos:** Apenas o suporte aos requisitos RF015 a RF018 (CRUD e status de conclusão na semana/mês atual); não crie rotinas automáticas paralelas não especificadas.

#### Frontend (`/frontend`)
* **Framework & Linguagem:** React (Vite) com TypeScript.
* **Estilização:** Tailwind CSS.
* **Identidade Visual (Obrigatória):**
  * **Tema:** Dark Mode (Fundo principal `#09090B` / `#121214`, superfícies/cards `#18181B` / `#1E1E22`, bordas sutis `#27272A`, textos em `#FAFAFA` e `#A1A1AA`).
  * **Cor Primária:** Laranja vibrante `#f28507` (com variações para hover `#d97706` e estados ativos/focus).
  * **Cores Semânticas:** Verde esmeralda (`#10B981`) para receitas/metas dentro do limite e Vermelho (`#EF4444`) para despesas/estouro de limite.
* **Bibliotecas Recomendadas:** `lucide-react` (ícones), `recharts` (gráficos dos relatórios), `axios` ou `fetch` wrapper com interceptors para o token JWT, `react-router-dom`.

---

### 2. MODELAGEM DO BANCO DE DADOS

Baseie-se no DER fornecido, aplicando apenas os ajustes necessários para atender aos requisitos funcionais:

1. **`usuario`**
   * `id`: INT (PK, Auto Increment)
   * `nome`: VARCHAR(255) (Nullable até a finalização do cadastro)
   * `email`: VARCHAR(255) (Unique, Not Null)
   * `senha`: VARCHAR(255) (Nullable até a finalização do cadastro)
   * `dia_do_salario`: INT (Default `1`, valores de 1 a 31)
   * *Campos auxiliares para autenticação:* `otp_code` (VARCHAR 6, Nullable), `otp_expires_at` (DATETIME, Nullable), `otp_type` (ENUM: `'CADASTRO'`, `'RECUPERACAO'`, Nullable), `verificado` (BOOLEAN, Not Null, Default `false`). Ao concluir a validação em RF002/RF004, `otp_code`, `otp_expires_at` e `otp_type` devem ser limpos (`null`).
   * *(Nota: Não crie coluna de foto/avatar no banco, pois não há requisito para upload ou gestão de avatar.)*

2. **`categoria`**
   * `id`: INT (PK, Auto Increment)
   * `id_usuario`: INT (FK -> `usuario.id`, Cascade Delete)
   * `nome`: VARCHAR(40) (Not Null)
   * `tipo`: ENUM(`'RECEITA'`, `'DESPESA'`)
   * `limite`: DECIMAL(10,2) (Nullable — aplicável apenas quando `tipo === 'DESPESA'`)

3. **`transacao`**
   * `id`: INT (PK, Auto Increment)
   * `id_usuario`: INT (FK -> `usuario.id`, Cascade Delete)
   * `id_categoria`: INT (FK -> `categoria.id`, **ON DELETE SET NULL** — conforme RF010)
   * `tipo`: ENUM(`'RECEITA'`, `'DESPESA'`)
   * `descricao`: VARCHAR(60) (Nullable)
   * `valor`: DECIMAL(10,2) (Not Null)
   * `data_hora`: DATETIME (Not Null — armazenado em UTC no banco e exibido/interpretado no fuso horário `America/Sao_Paulo`)

4. **`agendamento`**
   * `id`: INT (PK, Auto Increment)
   * `id_usuario`: INT (FK -> `usuario.id`, Cascade Delete)
   * `id_categoria`: INT (FK -> `categoria.id`, ON DELETE SET NULL, Nullable)
   * `tipo`: ENUM(`'RECEITA'`, `'DESPESA'`) (Not Null)
   * `descricao`: VARCHAR(60) (Nullable)
   * `valor`: DECIMAL(10,2) (Not Null)
   * `frequencia`: ENUM(`'SEMANAL'`, `'MENSAL'`) (Not Null)
   * `dia_do_mes`: INT (Nullable — obrigatório se `MENSAL`, 1 a 31; em meses mais curtos, aplicar clamp para o último dia válido do mês)
   * `dia_da_semana`: INT (Nullable — obrigatório se `SEMANAL`, 0 a 6, onde `0` = Domingo e `6` = Sábado, padrão `Date.getDay()`)
   * `hora`: TIME / VARCHAR(5) (Not Null, formato `HH:mm` 24h, horário local `America/Sao_Paulo`)
   * `ultima_conclusao`: DATETIME (Nullable — para verificar se foi concluído na semana ou mês atual conforme RF016).

---

### 3. REQUISITOS FUNCIONAIS E REGRAS DE NEGÓCIO

Implemente todos os endpoints REST no backend e suas respectivas telas/modais no frontend, seguindo rigorosamente RF001 a RF021:

#### Autenticação e Perfil (RF001 a RF006)
* **RF001 (Início de Cadastro):** Recebe apenas `email`. Se já existir usuário com `verificado === true`, retorna `409 Conflict` ("Este e-mail já está em uso"). Se existir com `verificado === false`, reutiliza o registro sobrescrevendo o OTP anterior. Gera código OTP numérico de 6 dígitos (expiração de 15 min, `otp_type = 'CADASTRO'`) e envia por e-mail (e imprime no console do backend).
* **RF002 (Finalização de Cadastro):** Recebe `email`, `nome`, `senha`, `confirmacao_senha` e `otp`. Valida coincidência das senhas (`400 Bad Request` se divergir) e validade do OTP (`otp_type === 'CADASTRO'`, código igual e `otp_expires_at >= agora`; retorna `401 Unauthorized` se inválido/expirado) antes de ativar o usuário (`verificado = true`) e limpar os campos de OTP (`null`).
* **RF003 (Início de Recuperação de Senha):** Recebe `email`; se o usuário não existir ou não estiver verificado (`verificado === false`), retorna `404 Not Found` ("Não existe uma conta com este e-mail"). Caso contrário, gera OTP de 6 dígitos (expiração de 15 min, `otp_type = 'RECUPERACAO'`), sobrescreve qualquer OTP anterior e envia por e-mail.
* **RF004 (Finalização de Recuperação de Senha):** Recebe `email`, `nova_senha`, `confirmacao_nova_senha` e `otp`. Valida coincidência das senhas (`400`) e validade do OTP (`otp_type === 'RECUPERACAO'`, código igual e não expirado; `401` se inválido/expirado). Atualiza o hash da senha e limpa os campos de OTP (`null`).
* **RF005 (Login):** Se o usuário existir com `verificado === false`, retorna `403 Forbidden` ou `409 Conflict` ("Confirme o e-mail antes de acessar sua conta"). Se `email` não existir ou `senha` estiver incorreta, retorna `401 Unauthorized` ("E-mail ou senha incorretos"). Retorna **JWT Bearer Token** (`Authorization: Bearer <token>`, payload `{ sub: id_usuario, email }`, expiração de **`7d`**). Todas as rotas abaixo exigem autenticação e isolam os dados estritamente pelo `id_usuario` do token.
* **RF006 (Perfil):** Permite editar apenas `nome` e `dia_do_salario` (inteiro de `1` a `31`).

#### Categorias (RF007 a RF010)
* **RF007 (Cadastro):** Informa `tipo` (`RECEITA` ou `DESPESA`), `nome` (máx. 40 chars) e `limite` (opcional, aplicável apenas quando `tipo === 'DESPESA'`).
* **RF008 (Listagem):** Lista apenas as categorias do usuário, mostrando tipo, nome e limite formatado.
* **RF009 (Atualização):** Edita tipo, nome e limite (respeitando ownership). Se a categoria já possuir transações ou agendamentos vinculados, a alteração de `tipo` deve ser bloqueada; se não houver vínculos e mudar de `DESPESA` para `RECEITA`, `limite` deve ser definido como `null`.
* **RF010 (Remoção):** Exige modal de confirmação no frontend. Ao remover, transações vinculadas **não** são excluídas, apenas têm `id_categoria` definido como `null` ("Sem categoria").

#### Transações (RF011 a RF014)
* **RF011 (Cadastro):** Informa `tipo` (`RECEITA`/`DESPESA`), `id_categoria` (opcional; se informada, o backend deve validar se `categoria.tipo === transacao.tipo`), `valor`, `data_hora` e `descricao` (máx. 60 chars).
* **RF012 (Listagem):** Lista transações ordenadas por `data_hora DESC` (mais recentes primeiro). Filtros opcionais combináveis: `id_categoria`, `data_inicio`, `data_fim` e `busca` (pesquisa textual na descrição).
* **RF013 (Atualização):** Edita todos os campos validando compatibilidade entre `tipo` e `id_categoria`.
* **RF014 (Remoção):** Modal de confirmação + exclusão validando ownership.

#### Agendamentos Recorrentes (RF015 a RF018)
* **RF015 (Cadastro):** Informa `tipo` (`RECEITA`/`DESPESA`), `valor`, `descricao` (máx. 60 chars), `id_categoria` (opcional; se informada, o backend deve validar se `categoria.tipo === agendamento.tipo`), `frequencia` (`SEMANAL` ou `MENSAL`) e `hora`. Condicional: exige `dia_da_semana` se `SEMANAL`, ou `dia_do_mes` se `MENSAL`.
* **RF016 (Listagem e Conclusão):** Exibe tipo, categoria, descrição, valor previsto, frequência, dia correspondente, horário e status indicando se o agendamento **foi concluído na semana atual** (para semanais: domingo a sábado) ou **no mês atual** (para mensais: mês calendário corrente, do dia 1 ao último dia do mês). Disponibilize também a ação/endpoint `PATCH /agendamentos/:id/concluir` na listagem para marcar como concluído no ciclo vigente, atualizando `ultima_conclusao = agora` e criando automaticamente a `transacao` correspondente (`tipo`, `id_categoria`, `descricao`, `valor`, `data_hora = agora`).
* **RF017 (Atualização):** Edita os dados (incluindo `tipo`) validando compatibilidade entre `tipo` e `id_categoria`, regras condicionais de frequência e ownership.
* **RF018 (Remoção):** Modal de confirmação + exclusão validando ownership.

#### Relatórios Financeiros e Regra de Período Financeiro (RF019 a RF021)
* **Cálculo do Período Financeiro Baseado no Dia do Salário (`dia_do_salario`):**
  * O período financeiro do usuário é sempre delimitado pelo `dia_do_salario` cadastrado no perfil do usuário (padrão `1` se não informado).
  * **Regra de intervalo:** Dada uma data de referência (por padrão, a data/hora atual), se o dia do mês da data de referência for **menor** que `dia_do_salario`, o ciclo atual começou no `dia_do_salario` do **mês anterior**; se o dia do mês for **maior ou igual** a `dia_do_salario`, o ciclo atual começou no `dia_do_salario` do **mês corrente**. O término do período ocorre no dia imediatamente anterior ao próximo `dia_do_salario`, às `23:59:59.999Z`, e o início ocorre às `00:00:00.000Z`.
  * **Exemplo prático obrigatório:** Se `dia_do_salario = 20` e a data de referência for `01/12/2026` (dia `01` < `20`), o período financeiro começa em **`20/11/2026 00:00:00.000Z`** e termina em **`19/12/2026 23:59:59.999Z`**.
  * **Borda de meses curtos:** Caso `dia_do_salario` seja maior que o último dia de um mês específico (ex.: dia `30` ou `31` em fevereiro), faça clamp para o último dia válido daquele mês.
  * Permita navegar mês a mês (ciclo atual, ciclo anterior, etc.) na UI e aceitar parâmetros de período/mês de referência na API.

Crie uma página de Relatórios com navegação por 3 abas e gráficos visuais (Recharts) + tabelas detalhadas:
* **RF019 (Despesa por Categoria):** Soma todas as despesas no período financeiro selecionado agrupadas por categoria (incluindo "Sem categoria"). Padrão: período financeiro atual baseado no `dia_do_salario`. Exibir gráfico de rosca/pizza e lista percentual.
* **RF020 (Limites e Despesas):** Considera apenas categorias de `DESPESA` que possuem `limite > 0` configurado. Compara o total gasto no período financeiro selecionado contra o limite cadastrado, exibindo barras de progresso (usando `#f28507` para alerta próximo ao limite e vermelho ao ultrapassar). Padrão: período financeiro atual baseado no `dia_do_salario`.
* **RF021 (Fluxo de Caixa):** Calcula para o mês atual e os $N$ meses anteriores o `total_receitas`, `total_despesas` e `resultado_total` (`receitas - despesas`). Padrão da API: **12 meses** (conforme RF021), mas o frontend deve oferecer seletor rápido para **6, 12 ou 24 meses** (conforme Caso de Uso). Exibir gráfico de barras agrupadas/linha.

---

### 4. DIRETRIZES DE UI/UX (FRONTEND)

* **Layout:** Sidebar fixa à esquerda (colapsável no mobile) com navegação para: *Relatórios*, *Transações*, *Agendamentos*, *Categorias* e *Perfil*.
* **Avatar Fictício (Apenas Visual):** Como não existem requisitos para upload, armazenamento ou alteração de foto de perfil, exiba um **avatar fictício puramente visual** na interface (por exemplo, um círculo estilizado com iniciais do usuário ou ícone ilustrativo fictício em `#f28507` / dark mode). Ele deve ser apenas decorativo/visual, sem criar funcionalidade de upload de imagem, crop, galeria ou campo extra no banco de dados.
* **Feedback Visual:** Toasts de sucesso/erro em todas as operações, estados de loading (skeletons/spinners na cor `#f28507`), formatação monetária em Real Brasileiro (`R$ 1.234,56`) e datas no padrão `DD/MM/YYYY HH:mm` (exibindo também o intervalo do período financeiro ativo, ex.: `20/11/2026 a 19/12/2026`).
* **Telas Públicas:** Login, Cadastro em 2 etapas (E-mail -> Validação OTP + Dados) e Recuperação de Senha em 2 etapas (E-mail -> Validação OTP + Nova Senha) com visual moderno centralizado em dark mode.

---

### 5. ENTREGA ESPERADA

1. Crie toda a estrutura de diretórios e arquivos do `/backend` e `/frontend` estritamente dentro do escopo especificado.
2. Gere arquivos `.env.example` bem documentados em ambos os projetos.
3. Implemente migrations, testes unitários para a função de cálculo do período financeiro baseado em `dia_do_salario` e um script de `seed` opcional para facilitar a visualização imediata.
4. **Verificação Obrigatória Ponta a Ponta (Casos Otimistas e de Erro):** Ao concluir a implementação, teste e exercite todas as funcionalidades do sistema (RF001 a RF021), validando tanto os **fluxos otimistas (sucesso)** quanto os **casos de erro esperados** (ex.: cadastro com e-mail já verificado, OTP inválido/expirado, login sem verificação ou senha incorreta, incompatibilidade de `tipo` entre categoria e transação/agendamento, tentativa de alterar `tipo` de categoria com vínculos, valores fora de intervalo em `dia_do_salario`/`dia_do_mes`/`dia_da_semana` e isolamento por usuário/ownership). Caso encontre qualquer falha ou comportamento incorreto, **corrija-o automaticamente e valide novamente antes de finalizar a entrega**.
5. Ao finalizar, forneça um resumo claro dos comandos para rodar o backend e o frontend localmente.