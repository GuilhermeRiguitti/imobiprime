import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Resend } from 'resend';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly resend: Resend | null;
  private readonly from: string;

  constructor(private readonly config: ConfigService) {
    const apiKey = config.get<string>('resend.apiKey', '');
    this.from = config.get<string>('resend.from', 'noreply@imobimaster.com.br');
    this.resend = apiKey ? new Resend(apiKey) : null;

    if (!apiKey) {
      this.logger.warn('RESEND_API_KEY não configurado — e-mails serão logados apenas');
    }
  }

  async sendOnboardingEmail(to: string, onboardingUrl: string, tenantName?: string) {
    const subject = 'Bem-vindo ao ImobiMaster! Ative sua conta';
    const html = this.onboardingTemplate(onboardingUrl, tenantName);

    return this.send(to, subject, html);
  }

  async sendWelcomeEmail(to: string, name: string, loginUrl: string) {
    const subject = 'Sua conta ImobiMaster está ativa!';
    const html = this.welcomeTemplate(name, loginUrl);

    return this.send(to, subject, html);
  }

  async sendLeadNotification(to: string, leadName: string, propertyTitle?: string) {
    const subject = `Novo lead: ${leadName}`;
    const html = this.leadNotificationTemplate(leadName, propertyTitle);

    return this.send(to, subject, html);
  }

  private async send(to: string, subject: string, html: string) {
    if (!this.resend) {
      this.logger.log(`[EMAIL MOCK] Para: ${to} | Assunto: ${subject}`);
      return;
    }

    try {
      const { error } = await this.resend.emails.send({
        from: this.from,
        to,
        subject,
        html,
      });
      if (error) {
        this.logger.error(`Erro ao enviar e-mail para ${to}: ${error.message}`);
      }
    } catch (err) {
      this.logger.error(`Falha ao enviar e-mail para ${to}`, err);
    }
  }

  private onboardingTemplate(url: string, tenantName?: string): string {
    return `
      <div style="font-family: Inter, sans-serif; max-width: 600px; margin: 0 auto;">
        <h1 style="color: #2563eb;">Bem-vindo ao ImobiMaster!</h1>
        ${tenantName ? `<p>Sua conta para <strong>${tenantName}</strong> foi criada com sucesso.</p>` : ''}
        <p>Clique no botão abaixo para ativar sua conta e configurar sua imobiliária.</p>
        <p>Este link expira em <strong>72 horas</strong>.</p>
        <a href="${url}" style="display:inline-block;background:#2563eb;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:600;">
          Ativar minha conta
        </a>
        <p style="color:#6b7280;font-size:12px;margin-top:24px;">
          Se você não solicitou esta conta, ignore este e-mail.
          <br/>Link: ${url}
        </p>
      </div>
    `;
  }

  private welcomeTemplate(name: string, loginUrl: string): string {
    return `
      <div style="font-family: Inter, sans-serif; max-width: 600px; margin: 0 auto;">
        <h1 style="color: #2563eb;">Conta ativada com sucesso, ${name}!</h1>
        <p>Seu site e painel administrativo estão prontos para uso.</p>
        <a href="${loginUrl}" style="display:inline-block;background:#2563eb;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:600;">
          Acessar painel
        </a>
      </div>
    `;
  }

  private leadNotificationTemplate(leadName: string, propertyTitle?: string): string {
    return `
      <div style="font-family: Inter, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #2563eb;">Novo lead recebido</h2>
        <p><strong>Nome:</strong> ${leadName}</p>
        ${propertyTitle ? `<p><strong>Imóvel de interesse:</strong> ${propertyTitle}</p>` : ''}
        <p>Acesse o painel para ver detalhes e entrar em contato.</p>
      </div>
    `;
  }
}
