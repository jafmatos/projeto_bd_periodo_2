import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const emailDemo = 'demo@gestao.local';
  const existente = await prisma.usuario.findUnique({ where: { email: emailDemo } });

  if (existente) {
    console.log(`[Seed] Usuário ${emailDemo} já existe. Pulando seed.`);
    return;
  }

  const senhaHash = await bcrypt.hash('123456', 10);

  const usuario = await prisma.usuario.create({
    data: {
      nome: 'Usuário Demonstração',
      email: emailDemo,
      senha: senhaHash,
      dia_do_salario: 20,
      verificado: true,
    },
  });

  const catSalario = await prisma.categoria.create({
    data: {
      id_usuario: usuario.id,
      nome: 'Salário',
      tipo: 'RECEITA',
      limite: null,
    },
  });

  const catFreelance = await prisma.categoria.create({
    data: {
      id_usuario: usuario.id,
      nome: 'Freelance',
      tipo: 'RECEITA',
      limite: null,
    },
  });

  const catMoradia = await prisma.categoria.create({
    data: {
      id_usuario: usuario.id,
      nome: 'Moradia',
      tipo: 'DESPESA',
      limite: 2200.0,
    },
  });

  const catAlimentacao = await prisma.categoria.create({
    data: {
      id_usuario: usuario.id,
      nome: 'Alimentação',
      tipo: 'DESPESA',
      limite: 1200.0,
    },
  });

  const catTransporte = await prisma.categoria.create({
    data: {
      id_usuario: usuario.id,
      nome: 'Transporte',
      tipo: 'DESPESA',
      limite: 500.0,
    },
  });

  const agora = new Date();
  const diasAtras = (d: number) => new Date(agora.getTime() - d * 24 * 60 * 60 * 1000);

  await prisma.transacao.createMany({
    data: [
      {
        id_usuario: usuario.id,
        id_categoria: catSalario.id,
        tipo: 'RECEITA',
        descricao: 'Salário mensal',
        valor: 5800.0,
        data_hora: diasAtras(10),
      },
      {
        id_usuario: usuario.id,
        id_categoria: catFreelance.id,
        tipo: 'RECEITA',
        descricao: 'Consultoria web',
        valor: 950.0,
        data_hora: diasAtras(5),
      },
      {
        id_usuario: usuario.id,
        id_categoria: catMoradia.id,
        tipo: 'DESPESA',
        descricao: 'Aluguel e condomínio',
        valor: 1850.0,
        data_hora: diasAtras(8),
      },
      {
        id_usuario: usuario.id,
        id_categoria: catAlimentacao.id,
        tipo: 'DESPESA',
        descricao: 'Supermercado do mês',
        valor: 980.5,
        data_hora: diasAtras(4),
      },
      {
        id_usuario: usuario.id,
        id_categoria: catTransporte.id,
        tipo: 'DESPESA',
        descricao: 'Combustível e manutenção',
        valor: 540.0,
        data_hora: diasAtras(2),
      },
      {
        id_usuario: usuario.id,
        id_categoria: null,
        tipo: 'DESPESA',
        descricao: 'Compra avulsa sem categoria',
        valor: 125.9,
        data_hora: diasAtras(1),
      },
      {
        id_usuario: usuario.id,
        id_categoria: catSalario.id,
        tipo: 'RECEITA',
        descricao: 'Salário ciclo anterior',
        valor: 5800.0,
        data_hora: diasAtras(40),
      },
      {
        id_usuario: usuario.id,
        id_categoria: catMoradia.id,
        tipo: 'DESPESA',
        descricao: 'Aluguel ciclo anterior',
        valor: 1850.0,
        data_hora: diasAtras(38),
      },
      {
        id_usuario: usuario.id,
        id_categoria: catAlimentacao.id,
        tipo: 'DESPESA',
        descricao: 'Mercado ciclo anterior',
        valor: 890.0,
        data_hora: diasAtras(35),
      },
    ],
  });

  await prisma.agendamento.createMany({
    data: [
      {
        id_usuario: usuario.id,
        id_categoria: catMoradia.id,
        tipo: 'DESPESA',
        descricao: 'Internet Fibra',
        valor: 119.9,
        frequencia: 'MENSAL',
        dia_do_mes: 10,
        dia_da_semana: null,
        hora: '09:00',
        ultima_conclusao: null,
      },
      {
        id_usuario: usuario.id,
        id_categoria: catAlimentacao.id,
        tipo: 'DESPESA',
        descricao: 'Feira semanal',
        valor: 150.0,
        frequencia: 'SEMANAL',
        dia_do_mes: null,
        dia_da_semana: 6, // Sábado
        hora: '08:30',
        ultima_conclusao: agora,
      },
      {
        id_usuario: usuario.id,
        id_categoria: catSalario.id,
        tipo: 'RECEITA',
        descricao: 'Adiantamento quinzenal',
        valor: 1500.0,
        frequencia: 'MENSAL',
        dia_do_mes: 20,
        dia_da_semana: null,
        hora: '10:00',
        ultima_conclusao: null,
      },
    ],
  });

  console.log(`[Seed] Concluído! Login demo: ${emailDemo} | Senha: 123456`);
}

main()
  .catch((e) => {
    console.error('[Seed] Erro:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
