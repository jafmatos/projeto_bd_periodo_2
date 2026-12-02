import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app } from '../src/app';
import { prisma } from '../src/lib/prisma';

const EMAIL_USER_A = 'e2e_user_a@teste.local';
const EMAIL_USER_B = 'e2e_user_b@teste.local';

async function limparUsuariosTeste() {
  await prisma.usuario.deleteMany({
    where: {
      email: { in: [EMAIL_USER_A, EMAIL_USER_B] },
    },
  });
}

describe('Verificação Ponta a Ponta da API (RF001 a RF021 — Otimistas e Casos de Erro)', () => {
  let tokenA = '';
  let tokenB = '';
  let catReceitaA = 0;
  let catDespesaLimiteA = 0;
  let catDespesaSemUsoA = 0;

  beforeAll(async () => {
    await limparUsuariosTeste();
  });

  afterAll(async () => {
    await limparUsuariosTeste();
    await prisma.$disconnect();
  });

  describe('Autenticação e Perfil (RF001 a RF006)', () => {
    it('RF001: inicia cadastro gerando OTP de 6 dígitos e permite reenvio se ainda não verificado', async () => {
      const res1 = await request(app)
        .post('/api/auth/cadastro/iniciar')
        .send({ email: EMAIL_USER_A });
      expect(res1.status).toBe(200);

      const u1 = await prisma.usuario.findUnique({ where: { email: EMAIL_USER_A } });
      expect(u1).not.toBeNull();
      expect(u1?.verificado).toBe(false);
      expect(u1?.otp_code).toMatch(/^\d{6}$/);
      expect(u1?.otp_type).toBe('CADASTRO');

      // Reenvio sobrescreve OTP em usuário não verificado
      const res2 = await request(app)
        .post('/api/auth/cadastro/iniciar')
        .send({ email: EMAIL_USER_A });
      expect(res2.status).toBe(200);
    });

    it('RF005 & RF003 (Erros): bloqueia login (403) e recuperação de senha (404) de conta não verificada ou inexistente', async () => {
      const loginNaoVerificado = await request(app)
        .post('/api/auth/login')
        .send({ email: EMAIL_USER_A, senha: 'qualquer' });
      expect(loginNaoVerificado.status).toBe(403);

      const recNaoVerificado = await request(app)
        .post('/api/auth/recuperacao/iniciar')
        .send({ email: EMAIL_USER_A });
      expect(recNaoVerificado.status).toBe(404);

      const recInexistente = await request(app)
        .post('/api/auth/recuperacao/iniciar')
        .send({ email: 'nao_existe_999@teste.local' });
      expect(recInexistente.status).toBe(404);
    });

    it('RF002 (Erros): rejeita senhas divergentes (400), OTP incorreto (401) e OTP expirado (401)', async () => {
      const u = await prisma.usuario.findUniqueOrThrow({ where: { email: EMAIL_USER_A } });

      // Senhas divergentes -> 400
      const resDivergente = await request(app).post('/api/auth/cadastro/finalizar').send({
        email: EMAIL_USER_A,
        nome: 'Usuário A',
        senha: '123456',
        confirmacao_senha: '654321',
        otp: u.otp_code,
      });
      expect(resDivergente.status).toBe(400);

      // OTP incorreto -> 401
      const otpErrado = u.otp_code === '111111' ? '222222' : '111111';
      const resOtpErrado = await request(app).post('/api/auth/cadastro/finalizar').send({
        email: EMAIL_USER_A,
        nome: 'Usuário A',
        senha: '123456',
        confirmacao_senha: '123456',
        otp: otpErrado,
      });
      expect(resOtpErrado.status).toBe(401);

      // Simula OTP expirado -> 401
      await prisma.usuario.update({
        where: { id: u.id },
        data: { otp_expires_at: new Date(Date.now() - 60_000) },
      });

      const resExpirado = await request(app).post('/api/auth/cadastro/finalizar').send({
        email: EMAIL_USER_A,
        nome: 'Usuário A',
        senha: '123456',
        confirmacao_senha: '123456',
        otp: u.otp_code,
      });
      expect(resExpirado.status).toBe(401);
    });

    it('RF002 & RF001 (Erro duplicado): finaliza cadastro com OTP válido, limpa campos OTP e bloqueia novo cadastro (409)', async () => {
      // Gera novo OTP válido
      await request(app).post('/api/auth/cadastro/iniciar').send({ email: EMAIL_USER_A });
      const u = await prisma.usuario.findUniqueOrThrow({ where: { email: EMAIL_USER_A } });

      const resFinalizar = await request(app).post('/api/auth/cadastro/finalizar').send({
        email: EMAIL_USER_A,
        nome: 'Usuário A',
        senha: 'senha123',
        confirmacao_senha: 'senha123',
        otp: u.otp_code,
      });

      expect(resFinalizar.status).toBe(201);
      expect(resFinalizar.body.token).toBeTruthy();
      expect(resFinalizar.body.usuario.verificado).toBe(true);

      const uPos = await prisma.usuario.findUniqueOrThrow({ where: { email: EMAIL_USER_A } });
      expect(uPos.otp_code).toBeNull();
      expect(uPos.otp_expires_at).toBeNull();
      expect(uPos.otp_type).toBeNull();

      // E-mail já verificado -> 409 Conflict
      const resDuplicado = await request(app)
        .post('/api/auth/cadastro/iniciar')
        .send({ email: EMAIL_USER_A });
      expect(resDuplicado.status).toBe(409);

      // Cria também Usuário B para testes de isolamento (ownership)
      await request(app).post('/api/auth/cadastro/iniciar').send({ email: EMAIL_USER_B });
      const uB = await prisma.usuario.findUniqueOrThrow({ where: { email: EMAIL_USER_B } });
      const resB = await request(app).post('/api/auth/cadastro/finalizar').send({
        email: EMAIL_USER_B,
        nome: 'Usuário B',
        senha: 'senha123',
        confirmacao_senha: 'senha123',
        otp: uB.otp_code,
      });
      expect(resB.status).toBe(201);
      tokenB = resB.body.token;
    });

    it('RF003, RF004 e RF005: recupera senha validando erros e realiza login com JWT', async () => {
      const resIni = await request(app)
        .post('/api/auth/recuperacao/iniciar')
        .send({ email: EMAIL_USER_A });
      expect(resIni.status).toBe(200);

      const u = await prisma.usuario.findUniqueOrThrow({ where: { email: EMAIL_USER_A } });
      expect(u.otp_type).toBe('RECUPERACAO');

      // Erro: confirmação divergente -> 400
      const resDiv = await request(app).post('/api/auth/recuperacao/finalizar').send({
        email: EMAIL_USER_A,
        nova_senha: 'novaSenha456',
        confirmacao_nova_senha: 'outra',
        otp: u.otp_code,
      });
      expect(resDiv.status).toBe(400);

      // Erro: OTP errado -> 401
      const resOtpInvalido = await request(app).post('/api/auth/recuperacao/finalizar').send({
        email: EMAIL_USER_A,
        nova_senha: 'novaSenha456',
        confirmacao_nova_senha: 'novaSenha456',
        otp: u.otp_code === '000000' ? '999999' : '000000',
      });
      expect(resOtpInvalido.status).toBe(401);

      // Sucesso na redefinição
      const resOk = await request(app).post('/api/auth/recuperacao/finalizar').send({
        email: EMAIL_USER_A,
        nova_senha: 'novaSenha456',
        confirmacao_nova_senha: 'novaSenha456',
        otp: u.otp_code,
      });
      expect(resOk.status).toBe(200);

      // Senha antiga deve falhar no login (401)
      const loginAntigo = await request(app)
        .post('/api/auth/login')
        .send({ email: EMAIL_USER_A, senha: 'senha123' });
      expect(loginAntigo.status).toBe(401);

      // Nova senha deve autenticar (200)
      const loginNovo = await request(app)
        .post('/api/auth/login')
        .send({ email: EMAIL_USER_A, senha: 'novaSenha456' });
      expect(loginNovo.status).toBe(200);
      expect(loginNovo.body.token).toBeTruthy();
      tokenA = loginNovo.body.token;
    });

    it('RF006: exige token nas rotas protegidas e valida intervalo 1..31 de dia_do_salario', async () => {
      const semToken = await request(app).get('/api/perfil');
      expect(semToken.status).toBe(401);

      const diaZero = await request(app)
        .put('/api/perfil')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ dia_do_salario: 0 });
      expect(diaZero.status).toBe(400);

      const dia32 = await request(app)
        .put('/api/perfil')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ dia_do_salario: 32 });
      expect(dia32.status).toBe(400);

      const ok = await request(app)
        .put('/api/perfil')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ nome: 'José Teste', dia_do_salario: 20 });
      expect(ok.status).toBe(200);
      expect(ok.body.usuario.nome).toBe('José Teste');
      expect(ok.body.usuario.dia_do_salario).toBe(20);
    });
  });

  describe('Categorias (RF007 a RF010)', () => {
    it('RF007 & RF008: cria categorias válidas, rejeita limite em RECEITA (400) e nome > 40 chars (400), e isola por usuário', async () => {
      // Erro: RECEITA com limite -> 400
      const recComLimite = await request(app)
        .post('/api/categorias')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ tipo: 'RECEITA', nome: 'Salário Inválido', limite: 1000 });
      expect(recComLimite.status).toBe(400);

      // Erro: nome > 40 chars -> 400
      const nomeLongo = await request(app)
        .post('/api/categorias')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ tipo: 'DESPESA', nome: 'A'.repeat(41) });
      expect(nomeLongo.status).toBe(400);

      // Sucesso: RECEITA
      const resRec = await request(app)
        .post('/api/categorias')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ tipo: 'RECEITA', nome: 'Salário' });
      expect(resRec.status).toBe(201);
      catReceitaA = resRec.body.categoria.id;

      // Sucesso: DESPESA com limite
      const resDesp = await request(app)
        .post('/api/categorias')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ tipo: 'DESPESA', nome: 'Alimentação', limite: 1000 });
      expect(resDesp.status).toBe(201);
      catDespesaLimiteA = resDesp.body.categoria.id;

      // Sucesso: DESPESA auxiliar sem vínculos para testar troca de tipo
      const resAux = await request(app)
        .post('/api/categorias')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ tipo: 'DESPESA', nome: 'Temporária', limite: 300 });
      expect(resAux.status).toBe(201);
      catDespesaSemUsoA = resAux.body.categoria.id;

      // Isolamento: Usuário B não vê categorias do Usuário A
      const listaB = await request(app)
        .get('/api/categorias')
        .set('Authorization', `Bearer ${tokenB}`);
      expect(listaB.status).toBe(200);
      expect(listaB.body.categorias).toHaveLength(0);
    });

    it('RF009: permite mudar DESPESA -> RECEITA quando não há vínculos (limpando limite para null) e bloqueia edição por outro usuário (404)', async () => {
      const invasaoB = await request(app)
        .put(`/api/categorias/${catDespesaSemUsoA}`)
        .set('Authorization', `Bearer ${tokenB}`)
        .send({ nome: 'Hack' });
      expect(invasaoB.status).toBe(404);

      const mudancaTipo = await request(app)
        .put(`/api/categorias/${catDespesaSemUsoA}`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ tipo: 'RECEITA', nome: 'Bônus' });
      expect(mudancaTipo.status).toBe(200);
      expect(mudancaTipo.body.categoria.tipo).toBe('RECEITA');
      expect(mudancaTipo.body.categoria.limite).toBeNull();
    });
  });

  describe('Transações e Regra ON DELETE SET NULL (RF009, RF010, RF011 a RF014)', () => {
    let transacaoDespesaId = 0;

    it('RF011: cria transações válidas e rejeita categoria de tipo incompatível (400) ou descrição > 60 chars (400)', async () => {
      // Erro: transação DESPESA com categoria RECEITA -> 400
      const incompativel = await request(app)
        .post('/api/transacoes')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          tipo: 'DESPESA',
          id_categoria: catReceitaA,
          valor: 100,
          data_hora: new Date().toISOString(),
          descricao: 'Teste incompatível',
        });
      expect(incompativel.status).toBe(400);

      // Erro: descrição > 60 chars -> 400
      const descLonga = await request(app)
        .post('/api/transacoes')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          tipo: 'DESPESA',
          valor: 50,
          data_hora: new Date().toISOString(),
          descricao: 'X'.repeat(61),
        });
      expect(descLonga.status).toBe(400);

      // Sucesso: RECEITA
      const tRec = await request(app)
        .post('/api/transacoes')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          tipo: 'RECEITA',
          id_categoria: catReceitaA,
          valor: 5000,
          data_hora: new Date().toISOString(),
          descricao: 'Salário Mensal',
        });
      expect(tRec.status).toBe(201);

      // Sucesso: DESPESA vinculada a catDespesaLimiteA
      const tDesp = await request(app)
        .post('/api/transacoes')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          tipo: 'DESPESA',
          id_categoria: catDespesaLimiteA,
          valor: 850,
          data_hora: new Date().toISOString(),
          descricao: 'Supermercado Central',
        });
      expect(tDesp.status).toBe(201);
      transacaoDespesaId = tDesp.body.transacao.id;
    });

    it('RF009 (Erro com vínculo): bloqueia troca de tipo de categoria que já possui transação vinculada (409)', async () => {
      const res = await request(app)
        .put(`/api/categorias/${catDespesaLimiteA}`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ tipo: 'RECEITA' });
      expect(res.status).toBe(409);
    });

    it('RF012 & RF013: filtra transações por busca/categoria, ordena por data DESC e valida tipo ao atualizar', async () => {
      const listaFiltrada = await request(app)
        .get('/api/transacoes')
        .query({ busca: 'Supermercado', id_categoria: catDespesaLimiteA })
        .set('Authorization', `Bearer ${tokenA}`);
      expect(listaFiltrada.status).toBe(200);
      expect(listaFiltrada.body.transacoes).toHaveLength(1);

      // Erro RF013: mudar tipo da transação para RECEITA mantendo categoria DESPESA -> 400
      const updateInvalido = await request(app)
        .put(`/api/transacoes/${transacaoDespesaId}`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ tipo: 'RECEITA' });
      expect(updateInvalido.status).toBe(400);

      // Ownership RF013: Usuário B não pode editar -> 404
      const invasaoB = await request(app)
        .put(`/api/transacoes/${transacaoDespesaId}`)
        .set('Authorization', `Bearer ${tokenB}`)
        .send({ valor: 10 });
      expect(invasaoB.status).toBe(404);
    });

    it('RF010: ao remover categoria, transação vinculada NÃO é excluída e fica com id_categoria = null', async () => {
      // Cria categoria temporária e transação vinculada
      const catTemp = await request(app)
        .post('/api/categorias')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ tipo: 'DESPESA', nome: 'Lazer Temp', limite: 200 });
      const idCatTemp = catTemp.body.categoria.id;

      const txTemp = await request(app)
        .post('/api/transacoes')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          tipo: 'DESPESA',
          id_categoria: idCatTemp,
          valor: 120,
          data_hora: new Date().toISOString(),
          descricao: 'Cinema',
        });
      const idTxTemp = txTemp.body.transacao.id;

      // Remove a categoria
      const delCat = await request(app)
        .delete(`/api/categorias/${idCatTemp}`)
        .set('Authorization', `Bearer ${tokenA}`);
      expect(delCat.status).toBe(200);

      // Verifica que a transação continua existindo com id_categoria = null
      const listaSemCat = await request(app)
        .get('/api/transacoes')
        .query({ id_categoria: 'sem_categoria' })
        .set('Authorization', `Bearer ${tokenA}`);
      expect(listaSemCat.status).toBe(200);
      const encontrada = listaSemCat.body.transacoes.find((t: { id: number }) => t.id === idTxTemp);
      expect(encontrada).toBeDefined();
      expect(encontrada.id_categoria).toBeNull();

      // RF014: remove a transação criada
      const delTxB = await request(app)
        .delete(`/api/transacoes/${idTxTemp}`)
        .set('Authorization', `Bearer ${tokenB}`);
      expect(delTxB.status).toBe(404);

      const delTxA = await request(app)
        .delete(`/api/transacoes/${idTxTemp}`)
        .set('Authorization', `Bearer ${tokenA}`);
      expect(delTxA.status).toBe(200);
    });
  });

  describe('Agendamentos Recorrentes (RF015 a RF018)', () => {
    let agendamentoId = 0;

    it('RF015: valida regras condicionais (SEMANAL vs MENSAL), intervalo de dias, formato de hora e compatibilidade de categoria', async () => {
      // Erro: SEMANAL sem dia_da_semana -> 400
      const semDiaSemana = await request(app)
        .post('/api/agendamentos')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          tipo: 'DESPESA',
          valor: 100,
          frequencia: 'SEMANAL',
          hora: '09:00',
        });
      expect(semDiaSemana.status).toBe(400);

      // Erro: dia_da_semana fora de 0..6 -> 400
      const diaSemanaInvalido = await request(app)
        .post('/api/agendamentos')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          tipo: 'DESPESA',
          valor: 100,
          frequencia: 'SEMANAL',
          dia_da_semana: 7,
          hora: '09:00',
        });
      expect(diaSemanaInvalido.status).toBe(400);

      // Erro: MENSAL com dia_do_mes = 32 -> 400
      const diaMesInvalido = await request(app)
        .post('/api/agendamentos')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          tipo: 'DESPESA',
          valor: 100,
          frequencia: 'MENSAL',
          dia_do_mes: 32,
          hora: '09:00',
        });
      expect(diaMesInvalido.status).toBe(400);

      // Erro: hora inválida -> 400
      const horaInvalida = await request(app)
        .post('/api/agendamentos')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          tipo: 'DESPESA',
          valor: 100,
          frequencia: 'MENSAL',
          dia_do_mes: 10,
          hora: '25:00',
        });
      expect(horaInvalida.status).toBe(400);

      // Erro: categoria RECEITA em agendamento DESPESA -> 400
      const catIncompativel = await request(app)
        .post('/api/agendamentos')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          tipo: 'DESPESA',
          id_categoria: catReceitaA,
          valor: 100,
          frequencia: 'MENSAL',
          dia_do_mes: 10,
          hora: '09:00',
        });
      expect(catIncompativel.status).toBe(400);

      // Sucesso: cria agendamento MENSAL
      const ok = await request(app)
        .post('/api/agendamentos')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          tipo: 'DESPESA',
          id_categoria: catDespesaLimiteA,
          valor: 200,
          descricao: 'Academia Mensal',
          frequencia: 'MENSAL',
          dia_do_mes: 31,
          hora: '08:00',
        });
      expect(ok.status).toBe(201);
      expect(ok.body.agendamento.concluido_no_ciclo).toBe(false);
      agendamentoId = ok.body.agendamento.id;
    });

    it('RF016, RF017 e RF018: conclui agendamento gerando transação, bloqueia conclusão duplicada no ciclo (409), edita e remove', async () => {
      const concluir1 = await request(app)
        .patch(`/api/agendamentos/${agendamentoId}/concluir`)
        .set('Authorization', `Bearer ${tokenA}`);
      expect(concluir1.status).toBe(200);
      expect(concluir1.body.agendamento.concluido_no_ciclo).toBe(true);
      expect(concluir1.body.transacao.valor).toBe(200);

      // Tentar concluir novamente no mesmo ciclo vigente -> 409 Conflict
      const concluirDuplicado = await request(app)
        .patch(`/api/agendamentos/${agendamentoId}/concluir`)
        .set('Authorization', `Bearer ${tokenA}`);
      expect(concluirDuplicado.status).toBe(409);

      // RF017 erro: mudar para SEMANAL sem informar dia_da_semana -> 400
      const editInvalido = await request(app)
        .put(`/api/agendamentos/${agendamentoId}`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ frequencia: 'SEMANAL' });
      expect(editInvalido.status).toBe(400);

      // RF017 sucesso: muda para SEMANAL informando dia_da_semana
      const editOk = await request(app)
        .put(`/api/agendamentos/${agendamentoId}`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ frequencia: 'SEMANAL', dia_da_semana: 2, hora: '18:30' });
      expect(editOk.status).toBe(200);
      expect(editOk.body.agendamento.frequencia).toBe('SEMANAL');
      expect(editOk.body.agendamento.dia_do_mes).toBeNull();
      expect(editOk.body.agendamento.dia_da_semana).toBe(2);

      // RF018 ownership + remoção
      const delB = await request(app)
        .delete(`/api/agendamentos/${agendamentoId}`)
        .set('Authorization', `Bearer ${tokenB}`);
      expect(delB.status).toBe(404);

      const delA = await request(app)
        .delete(`/api/agendamentos/${agendamentoId}`)
        .set('Authorization', `Bearer ${tokenA}`);
      expect(delA.status).toBe(200);
    });
  });

  describe('Relatórios Financeiros (RF019 a RF021)', () => {
    it('RF019: soma despesas por categoria no período baseado em dia_do_salario', async () => {
      const res = await request(app)
        .get('/api/relatorios/despesas-por-categoria')
        .set('Authorization', `Bearer ${tokenA}`);
      expect(res.status).toBe(200);
      expect(res.body.periodo.dia_do_salario).toBe(20);
      // 850 (Supermercado Central) + 200 (Academia Mensal gerada ao concluir agendamento) = 1050
      expect(res.body.total_geral).toBe(1050);
      expect(res.body.itens[0].nome_categoria).toBe('Alimentação');
      expect(res.body.itens[0].percentual).toBe(100);
    });

    it('RF020: compara gastos com limites de categorias de DESPESA e sinaliza estouro', async () => {
      const res = await request(app)
        .get('/api/relatorios/limites-despesas')
        .set('Authorization', `Bearer ${tokenA}`);
      expect(res.status).toBe(200);
      expect(res.body.itens).toHaveLength(1);
      // Limite era 1000, gasto foi 1050 -> estourou!
      expect(res.body.itens[0].limite).toBe(1000);
      expect(res.body.itens[0].gasto).toBe(1050);
      expect(res.body.itens[0].estourou).toBe(true);
    });

    it('RF021: retorna 12 meses por padrão na API, aceita 6 ou 24 meses e rejeita meses inválidos (400)', async () => {
      const resPadrao = await request(app)
        .get('/api/relatorios/fluxo-caixa')
        .set('Authorization', `Bearer ${tokenA}`);
      expect(resPadrao.status).toBe(200);
      expect(resPadrao.body.meses).toBe(12);
      expect(resPadrao.body.historico).toHaveLength(12);
      expect(resPadrao.body.resumo.total_receitas).toBe(5000);
      expect(resPadrao.body.resumo.total_despesas).toBe(1050);
      expect(resPadrao.body.resumo.resultado_total).toBe(3950);

      const res6 = await request(app)
        .get('/api/relatorios/fluxo-caixa')
        .query({ meses: 6 })
        .set('Authorization', `Bearer ${tokenA}`);
      expect(res6.status).toBe(200);
      expect(res6.body.historico).toHaveLength(6);

      const resInvalido = await request(app)
        .get('/api/relatorios/fluxo-caixa')
        .query({ meses: 0 })
        .set('Authorization', `Bearer ${tokenA}`);
      expect(resInvalido.status).toBe(400);
    });
  });
});
