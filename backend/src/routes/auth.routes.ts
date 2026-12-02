import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { enviarEmailOtp } from '../lib/mailer';
import { AppError } from '../middlewares/error.middleware';
import { authMiddleware, signToken } from '../middlewares/auth.middleware';

export const authRouter = Router();
export const perfilRouter = Router();

function gerarOtp(): string {
  return Math.floor(Math.random() * 1_000_000)
    .toString()
    .padStart(6, '0');
}

function sanitizarUsuario(u: {
  id: number;
  nome: string | null;
  email: string;
  dia_do_salario: number;
  verificado: boolean;
}) {
  return {
    id: u.id,
    nome: u.nome,
    email: u.email,
    dia_do_salario: u.dia_do_salario,
    verificado: u.verificado,
  };
}

const iniciarCadastroSchema = z.object({
  email: z.string().trim().toLowerCase().email('E-mail inválido').max(255),
});

const finalizarCadastroSchema = z
  .object({
    email: z.string().trim().toLowerCase().email('E-mail inválido').max(255),
    nome: z.string().trim().min(1, 'Nome é obrigatório').max(255, 'Nome muito longo'),
    senha: z.string().min(6, 'A senha deve ter pelo menos 6 caracteres').max(128),
    confirmacao_senha: z.string().min(1, 'Confirmação de senha é obrigatória'),
    otp: z.string().trim().regex(/^\d{6}$/, 'O código OTP deve conter exatamente 6 dígitos'),
  })
  .refine((data) => data.senha === data.confirmacao_senha, {
    message: 'A senha e a confirmação de senha não coincidem',
    path: ['confirmacao_senha'],
  });

const iniciarRecuperacaoSchema = z.object({
  email: z.string().trim().toLowerCase().email('E-mail inválido').max(255),
});

const finalizarRecuperacaoSchema = z
  .object({
    email: z.string().trim().toLowerCase().email('E-mail inválido').max(255),
    nova_senha: z.string().min(6, 'A nova senha deve ter pelo menos 6 caracteres').max(128),
    confirmacao_nova_senha: z.string().min(1, 'Confirmação de senha é obrigatória'),
    otp: z.string().trim().regex(/^\d{6}$/, 'O código OTP deve conter exatamente 6 dígitos'),
  })
  .refine((data) => data.nova_senha === data.confirmacao_nova_senha, {
    message: 'A nova senha e a confirmação de senha não coincidem',
    path: ['confirmacao_nova_senha'],
  });

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('E-mail inválido').max(255),
  senha: z.string().min(1, 'Senha é obrigatória'),
});

const atualizarPerfilSchema = z
  .object({
    nome: z.string().trim().min(1, 'O nome não pode ser vazio').max(255).optional(),
    dia_do_salario: z
      .number({ invalid_type_error: 'O dia do salário deve ser um número inteiro' })
      .int('O dia do salário deve ser um número inteiro')
      .min(1, 'O dia do salário deve ser entre 1 e 31')
      .max(31, 'O dia do salário deve ser entre 1 e 31')
      .optional(),
  })
  .strict();

// RF001 - Início de Cadastro
authRouter.post('/cadastro/iniciar', async (req, res, next) => {
  try {
    const { email } = iniciarCadastroSchema.parse(req.body);

    const existente = await prisma.usuario.findUnique({ where: { email } });
    if (existente && existente.verificado) {
      throw new AppError('Este e-mail já está em uso', 409);
    }

    const otp = gerarOtp();
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    if (existente) {
      await prisma.usuario.update({
        where: { id: existente.id },
        data: {
          otp_code: otp,
          otp_expires_at: expiresAt,
          otp_type: 'CADASTRO',
        },
      });
    } else {
      await prisma.usuario.create({
        data: {
          email,
          dia_do_salario: 1,
          verificado: false,
          otp_code: otp,
          otp_expires_at: expiresAt,
          otp_type: 'CADASTRO',
        },
      });
    }

    await enviarEmailOtp({ to: email, otp, tipo: 'CADASTRO' });

    res.status(200).json({
      message: 'Código OTP de 6 dígitos enviado para o e-mail informado',
    });
  } catch (err) {
    next(err);
  }
});

// RF002 - Finalização de Cadastro
authRouter.post('/cadastro/finalizar', async (req, res, next) => {
  try {
    const { email, nome, senha, otp } = finalizarCadastroSchema.parse(req.body);

    const usuario = await prisma.usuario.findUnique({ where: { email } });
    if (!usuario) {
      throw new AppError('Código OTP inválido ou expirado', 401);
    }

    if (usuario.verificado) {
      throw new AppError('Este e-mail já está em uso', 409);
    }

    const agora = new Date();
    if (
      usuario.otp_type !== 'CADASTRO' ||
      !usuario.otp_code ||
      usuario.otp_code !== otp ||
      !usuario.otp_expires_at ||
      usuario.otp_expires_at < agora
    ) {
      throw new AppError('Código OTP inválido ou expirado', 401);
    }

    const senhaHash = await bcrypt.hash(senha, 10);

    const atualizado = await prisma.usuario.update({
      where: { id: usuario.id },
      data: {
        nome,
        senha: senhaHash,
        verificado: true,
        otp_code: null,
        otp_expires_at: null,
        otp_type: null,
      },
    });

    const token = signToken(atualizado.id, atualizado.email);

    res.status(201).json({
      message: 'Cadastro finalizado com sucesso',
      token,
      usuario: sanitizarUsuario(atualizado),
    });
  } catch (err) {
    next(err);
  }
});

// RF003 - Início de Recuperação de Senha
authRouter.post('/recuperacao/iniciar', async (req, res, next) => {
  try {
    const { email } = iniciarRecuperacaoSchema.parse(req.body);

    const usuario = await prisma.usuario.findUnique({ where: { email } });
    if (!usuario || !usuario.verificado) {
      throw new AppError('Não existe uma conta com este e-mail', 404);
    }

    const otp = gerarOtp();
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    await prisma.usuario.update({
      where: { id: usuario.id },
      data: {
        otp_code: otp,
        otp_expires_at: expiresAt,
        otp_type: 'RECUPERACAO',
      },
    });

    await enviarEmailOtp({ to: email, otp, tipo: 'RECUPERACAO' });

    res.status(200).json({
      message: 'Código OTP de recuperação enviado para o e-mail informado',
    });
  } catch (err) {
    next(err);
  }
});

// RF004 - Finalização de Recuperação de Senha
authRouter.post('/recuperacao/finalizar', async (req, res, next) => {
  try {
    const { email, nova_senha, otp } = finalizarRecuperacaoSchema.parse(req.body);

    const usuario = await prisma.usuario.findUnique({ where: { email } });
    if (!usuario || !usuario.verificado) {
      throw new AppError('Código OTP inválido ou expirado', 401);
    }

    const agora = new Date();
    if (
      usuario.otp_type !== 'RECUPERACAO' ||
      !usuario.otp_code ||
      usuario.otp_code !== otp ||
      !usuario.otp_expires_at ||
      usuario.otp_expires_at < agora
    ) {
      throw new AppError('Código OTP inválido ou expirado', 401);
    }

    const senhaHash = await bcrypt.hash(nova_senha, 10);

    await prisma.usuario.update({
      where: { id: usuario.id },
      data: {
        senha: senhaHash,
        otp_code: null,
        otp_expires_at: null,
        otp_type: null,
      },
    });

    res.status(200).json({
      message: 'Senha atualizada com sucesso',
    });
  } catch (err) {
    next(err);
  }
});

// RF005 - Login
authRouter.post('/login', async (req, res, next) => {
  try {
    const { email, senha } = loginSchema.parse(req.body);

    const usuario = await prisma.usuario.findUnique({ where: { email } });
    if (usuario && !usuario.verificado) {
      throw new AppError('Confirme o e-mail antes de acessar sua conta', 403);
    }

    if (!usuario || !usuario.senha) {
      throw new AppError('E-mail ou senha incorretos', 401);
    }

    const senhaValida = await bcrypt.compare(senha, usuario.senha);
    if (!senhaValida) {
      throw new AppError('E-mail ou senha incorretos', 401);
    }

    const token = signToken(usuario.id, usuario.email);

    res.status(200).json({
      token,
      usuario: sanitizarUsuario(usuario),
    });
  } catch (err) {
    next(err);
  }
});

// RF006 - Perfil (Consulta e Atualização de nome e dia_do_salario)
perfilRouter.use(authMiddleware);

perfilRouter.get('/', async (req, res, next) => {
  try {
    const usuario = await prisma.usuario.findUnique({
      where: { id: req.userId! },
    });
    if (!usuario) {
      throw new AppError('Usuário não encontrado', 404);
    }
    res.status(200).json({ usuario: sanitizarUsuario(usuario) });
  } catch (err) {
    next(err);
  }
});

perfilRouter.put('/', async (req, res, next) => {
  try {
    const dados = atualizarPerfilSchema.parse(req.body);

    const usuario = await prisma.usuario.findUnique({
      where: { id: req.userId! },
    });
    if (!usuario) {
      throw new AppError('Usuário não encontrado', 404);
    }

    const atualizado = await prisma.usuario.update({
      where: { id: req.userId! },
      data: {
        ...(dados.nome !== undefined ? { nome: dados.nome } : {}),
        ...(dados.dia_do_salario !== undefined ? { dia_do_salario: dados.dia_do_salario } : {}),
      },
    });

    res.status(200).json({
      message: 'Perfil atualizado com sucesso',
      usuario: sanitizarUsuario(atualizado),
    });
  } catch (err) {
    next(err);
  }
});
