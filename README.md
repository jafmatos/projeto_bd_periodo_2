# Sistema de Gestão Financeira Pessoal

Aplicação web completa para controle de finanças pessoais (receitas, despesas, categorias com limites de orçamento, agendamentos recorrentes e relatórios financeiros baseados no dia do salário), estruturada em camadas independentes de **Backend** (`/backend`), **Frontend** (`/frontend`) e banco de dados relacional **PostgreSQL**, totalmente containerizada com **Docker e Docker Compose**.

---

## Sumário da Arquitetura

* **`/backend`**: Node.js + TypeScript (`strict`), Express, validação com Zod, Prisma ORM, autenticação JWT (`Bearer`, expiração de 7 dias), hashing de senhas com `bcrypt` e envio de código OTP via Nodemailer (com fallback automático no console em ambiente local).
* **`/frontend`**: React + Vite + TypeScript, Tailwind CSS (Dark Mode com identidade `#f28507`), gráficos interativos com Recharts, ícones Lucide e servidor Nginx com proxy reverso para `/api/`.
* **Banco de Dados**: PostgreSQL 16 (`postgres:16-alpine`), modelado conforme o DER ([db_diagram.pdf](./db_diagram.pdf)) e o script SQL de referência ([db.sql](./db.sql)).

---

## Pré-requisitos

Para executar todo o sistema sem precisar instalar Node.js ou banco de dados localmente, basta ter instalado:

* **Docker** (v20.10+)
* **Docker Compose** (`docker compose` v2+)

---

## Como Executar com Docker (Passo a Passo)

### 1. Volumes e Persistência de Dados
O arquivo [`docker-compose.yml`](./docker-compose.yml) já declara o volume nomeado `gf_postgres_data` para persistir os dados do PostgreSQL automaticamente na primeira execução — **não é necessário criar o volume manualmente**.

> **Opcional:** Caso queira criar um volume externo manualmente ou verificar os volumes criados pelo Docker:
> ```bash
> docker volume ls | grep gf_postgres_data
> ```

### 2. Construir e Subir os Containers
Na raiz deste diretório (onde está o `docker-compose.yml`), execute:

```bash
docker compose up -d --build
```

**O que acontece automaticamente ao subir:**
1. O container **`gf_postgres`** inicia o banco `gestao_financeira` e aguarda aprovação no `healthcheck`.
2. O container **`gf_backend`** aplica todas as *migrations* do Prisma (`npx prisma migrate deploy`), executa o *seed* inicial idempotente (`npm run seed`) e inicia a API na porta `3001`.
3. O container **`gf_frontend`** compila a aplicação React/Vite e sobe o Nginx servindo a interface na porta `5173`.

### 3. Acessar a Aplicação

* **Frontend (Interface Web):** [http://localhost:5173](http://localhost:5173)
* **Backend (Healthcheck da API):** [http://localhost:3001/api/health](http://localhost:3001/api/health)
* **PostgreSQL (acesso externo opcional):** `localhost:5435` (`usuário: postgres` | `senha: postgres` | `banco: gestao_financeira`)

---

## Acesso Rápido e Testes de OTP

### Conta de Demonstração (Criada Automaticamente pelo Seed)
Você pode entrar imediatamente usando os dados populados pelo *seed*:
* **E-mail:** `demo@gestao.local`
* **Senha:** `123456`

### Como consultar o código OTP (Cadastro e Recuperação de Senha)
Em ambiente de desenvolvimento (sem servidor SMTP configurado), todo código OTP de 6 dígitos gerado nos fluxos de **Cadastro (RF001)** e **Recuperação de Senha (RF003)** é impresso diretamente nos logs do container do backend. Para visualizá-lo em tempo real:

```bash
docker compose logs -f backend
```

Exemplo de saída no log:
```text
[OTP - CADASTRO] E-mail: usuario@exemplo.com | Código: 482910
```

*(Caso deseje envio real por SMTP, basta preencher as variáveis `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` e `SMTP_FROM` no ambiente do `docker-compose.yml` ou no arquivo `backend/.env` — veja [`backend/.env.example`](./backend/.env.example).)*

---

## Comandos Úteis de Gerenciamento Docker

```bash
# Verificar status e saúde dos containers
docker compose ps

# Acompanhar logs de todos os serviços
docker compose logs -f

# Parar os containers (mantendo os dados salvos no volume gf_postgres_data)
docker compose down

# Parar os containers E APAGAR o volume do banco (reseta tudo do zero)
docker compose down -v
```

---

## Executando os Testes Automatizados (Opcional)

O projeto conta com 26 testes automatizados (9 testes unitários das regras de período financeiro/`dia_do_salario` e 17 testes ponta a ponta cobrindo fluxos otimistas e de erro de RF001 a RF021).

Com o banco do Docker rodando (`docker compose up -d db`) e Node.js instalado na máquina host:

```bash
cd backend
cp -n .env.example .env
npm install
npm test
```

---

## Deploy Gratuito em 1 Clique (Render Blueprint)

O repositório inclui o arquivo [`render.yaml`](./render.yaml) para publicar **PostgreSQL + Backend + Frontend** juntos na mesma plataforma gratuitamente:

1. Crie uma conta em [render.com](https://render.com) conectada ao seu GitHub.
2. No painel do Render, clique em **New + → Blueprint**.
3. Selecione este repositório (`projeto_bd_periodo_2`) e clique em **Apply**.
4. O Render provisionará automaticamente o banco `gf-postgres`, o serviço `gf-backend` (aplicando migrations e seed) e o site `gf-frontend` já integrado à URL da API.

---

## Estrutura de Pastas

```text
.
├── docker-compose.yml      # Orquestração dos serviços (db, backend, frontend) e volume
├── db.sql                  # Script SQL relacional de referência do modelo de dados
├── db_diagram.pdf          # Diagrama Entidade-Relacionamento (DER) atualizado
├── backend/                # API REST Node.js + TypeScript + Express + Prisma + Zod
│   ├── Dockerfile
│   ├── docker-entrypoint.sh
│   ├── .env.example
│   ├── prisma/             # Schema Prisma, migrations SQL e script de seed
│   ├── src/                # Rotas, middlewares, utilitários e servidor HTTP
│   └── tests/              # Testes unitários e ponta a ponta (Vitest + Supertest)
└── frontend/               # SPA React + Vite + TypeScript + Tailwind CSS + Recharts
    ├── Dockerfile
    ├── nginx.conf
    ├── .env.example
    └── src/                # Páginas, componentes, contextos e formatação
```
