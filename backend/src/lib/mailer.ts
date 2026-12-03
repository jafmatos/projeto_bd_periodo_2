import nodemailer from 'nodemailer';

export interface SendOtpEmailParams {
  to: string;
  otp: string;
  tipo: 'CADASTRO' | 'RECUPERACAO';
}

export async function enviarEmailOtp({ to, otp, tipo }: SendOtpEmailParams): Promise<void> {
  const assunto =
    tipo === 'CADASTRO'
      ? 'Código de confirmação de cadastro - Gestão Financeira'
      : 'Código de recuperação de senha - Gestão Financeira';

  const texto = `Seu código OTP de verificação (${tipo}) é: ${otp}. Este código expira em 15 minutos.`;

  const smtpHost = process.env.SMTP_HOST?.trim();

  // Registra no console em desenvolvimento ou sempre que SMTP não estiver configurado (fallback)
  if (process.env.NODE_ENV !== 'production' || !smtpHost) {
    console.log(`[OTP - ${tipo}] E-mail: ${to} | Código: ${otp}`);
  }

  if (!smtpHost) {
    return;
  }

  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const from = process.env.SMTP_FROM || 'no-reply@gestaofinanceira.local';

  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port,
    secure: port === 465,
    auth: user && pass ? { user, pass } : undefined,
  });

  await transporter.sendMail({
    from,
    to,
    subject: assunto,
    text: texto,
  });
}
