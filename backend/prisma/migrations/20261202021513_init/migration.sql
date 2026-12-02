-- CreateEnum
CREATE TYPE "OtpType" AS ENUM ('CADASTRO', 'RECUPERACAO');

-- CreateEnum
CREATE TYPE "TipoLancamento" AS ENUM ('RECEITA', 'DESPESA');

-- CreateEnum
CREATE TYPE "FrequenciaAgendamento" AS ENUM ('SEMANAL', 'MENSAL');

-- CreateTable
CREATE TABLE "usuario" (
    "id" SERIAL NOT NULL,
    "nome" VARCHAR(255),
    "email" VARCHAR(255) NOT NULL,
    "senha" VARCHAR(255),
    "dia_do_salario" INTEGER NOT NULL DEFAULT 1,
    "otp_code" VARCHAR(6),
    "otp_expires_at" TIMESTAMP(3),
    "otp_type" "OtpType",
    "verificado" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "usuario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "categoria" (
    "id" SERIAL NOT NULL,
    "id_usuario" INTEGER NOT NULL,
    "nome" VARCHAR(40) NOT NULL,
    "tipo" "TipoLancamento" NOT NULL,
    "limite" DECIMAL(10,2),

    CONSTRAINT "categoria_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transacao" (
    "id" SERIAL NOT NULL,
    "id_usuario" INTEGER NOT NULL,
    "id_categoria" INTEGER,
    "tipo" "TipoLancamento" NOT NULL,
    "descricao" VARCHAR(60),
    "valor" DECIMAL(10,2) NOT NULL,
    "data_hora" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "transacao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "agendamento" (
    "id" SERIAL NOT NULL,
    "id_usuario" INTEGER NOT NULL,
    "id_categoria" INTEGER,
    "tipo" "TipoLancamento" NOT NULL,
    "descricao" VARCHAR(60),
    "valor" DECIMAL(10,2) NOT NULL,
    "frequencia" "FrequenciaAgendamento" NOT NULL,
    "dia_do_mes" INTEGER,
    "dia_da_semana" INTEGER,
    "hora" VARCHAR(5) NOT NULL,
    "ultima_conclusao" TIMESTAMP(3),

    CONSTRAINT "agendamento_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "usuario_email_key" ON "usuario"("email");

-- AddForeignKey
ALTER TABLE "categoria" ADD CONSTRAINT "categoria_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transacao" ADD CONSTRAINT "transacao_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transacao" ADD CONSTRAINT "transacao_id_categoria_fkey" FOREIGN KEY ("id_categoria") REFERENCES "categoria"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agendamento" ADD CONSTRAINT "agendamento_id_usuario_fkey" FOREIGN KEY ("id_usuario") REFERENCES "usuario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agendamento" ADD CONSTRAINT "agendamento_id_categoria_fkey" FOREIGN KEY ("id_categoria") REFERENCES "categoria"("id") ON DELETE SET NULL ON UPDATE CASCADE;
