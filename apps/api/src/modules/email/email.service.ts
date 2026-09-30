import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Resend } from 'resend';

/**
 * Escapa conteúdo controlado pelo usuário antes de interpolar em templates HTML.
 * Sem isso, um nome de lead como "<a href=...>" viraria HTML ativo no e-mail
 * do dono do tenant (vetor de phishing/HTML injection).
 */
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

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

  /** Convite para usuário NOVO (sem senha): link para aceitar e definir a senha. */
  async sendInviteEmail(to: string, tenantName: string, role: string, acceptUrl: string) {
    const subject = `Você foi convidado para ${tenantName} no ImobiMaster`;
    const html = this.inviteTemplate(tenantName, role, acceptUrl);

    return this.send(to, subject, html);
  }

  /** Aviso para usuário EXISTENTE adicionado a um tenant: basta logar. */
  async sendMemberAddedEmail(to: string, tenantName: string, role: string, loginUrl: string) {
    const subject = `Você agora faz parte de ${tenantName} no ImobiMaster`;
    const html = this.memberAddedTemplate(tenantName, role, loginUrl);

    return this.send(to, subject, html);
  }

  async sendPasswordResetEmail(to: string, resetUrl: string) {
    const subject = 'Redefinição de senha — ImobiMaster';
    const html = this.passwordResetTemplate(resetUrl);

    return this.send(to, subject, html);
  }

  /**
   * LGPD: confirmação do pedido do titular. Vai para o e-mail informado no
   * pedido — é isso que prova que quem pediu é o dono do e-mail.
   */
  async sendPrivacyVerificationEmail(
    to: string,
    tenantName: string,
    typeLabel: string,
    confirmUrl: string,
  ) {
    const subject = `Confirme sua solicitação de dados — ${tenantName}`;
    const html = this.privacyVerificationTemplate(tenantName, typeLabel, confirmUrl);
    return this.send(to, subject, html);
  }

  /** LGPD: avisa o ADMIN do tenant (controlador) de um pedido confirmado. */
  async sendPrivacyRequestNotice(
    to: string,
    tenantName: string,
    typeLabel: string,
    dueAt: Date,
    adminUrl: string,
  ) {
    const subject = `Solicitação LGPD de titular — responder até ${dueAt.toLocaleDateString('pt-BR')}`;
    const html = this.privacyNoticeTemplate(tenantName, typeLabel, dueAt, adminUrl);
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
        ${tenantName ? `<p>Sua conta para <strong>${escapeHtml(tenantName)}</strong> foi criada com sucesso.</p>` : ''}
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
        <h1 style="color: #2563eb;">Conta ativada com sucesso, ${escapeHtml(name)}!</h1>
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
        <p><strong>Nome:</strong> ${escapeHtml(leadName)}</p>
        ${propertyTitle ? `<p><strong>Imóvel de interesse:</strong> ${escapeHtml(propertyTitle)}</p>` : ''}
        <p>Acesse o painel para ver detalhes e entrar em contato.</p>
      </div>
    `;
  }

  private inviteTemplate(tenantName: string, role: string, acceptUrl: string): string {
    return `
      <div style="font-family: Inter, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #2563eb;">Você foi convidado!</h2>
        <p>Você foi convidado para participar de <strong>${escapeHtml(tenantName)}</strong> no ImobiMaster com o cargo <strong>${escapeHtml(role)}</strong>.</p>
        <p>Clique no botão abaixo para aceitar o convite e criar sua senha. O link expira em <strong>7 dias</strong>.</p>
        <a href="${acceptUrl}" style="display:inline-block;background:#2563eb;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:600;">
          Aceitar convite
        </a>
        <p style="color:#6b7280;font-size:12px;margin-top:24px;">
          Se você não esperava este convite, ignore este e-mail.
          <br/>Link: ${acceptUrl}
        </p>
      </div>
    `;
  }

  private memberAddedTemplate(tenantName: string, role: string, loginUrl: string): string {
    return `
      <div style="font-family: Inter, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #2563eb;">Novo acesso liberado</h2>
        <p>Você foi adicionado a <strong>${escapeHtml(tenantName)}</strong> no ImobiMaster com o cargo <strong>${escapeHtml(role)}</strong>.</p>
        <p>Entre com sua conta existente para acessar o painel.</p>
        <a href="${loginUrl}" style="display:inline-block;background:#2563eb;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:600;">
          Acessar painel
        </a>
      </div>
    `;
  }

  private privacyVerificationTemplate(tenantName: string, typeLabel: string, url: string): string {
    return `
      <div style="font-family: Inter, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #2563eb;">Confirme sua solicitação</h2>
        <p>Recebemos um pedido de <strong>${escapeHtml(typeLabel)}</strong> referente aos seus dados pessoais junto a <strong>${escapeHtml(tenantName)}</strong>.</p>
        <p>Para protegermos seus dados, só damos andamento depois que você confirmar que este e-mail é seu. O link expira em <strong>72 horas</strong>.</p>
        <a href="${url}" style="display:inline-block;background:#2563eb;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:600;">
          Confirmar solicitação
        </a>
        <p style="color:#6b7280;font-size:12px;margin-top:24px;">
          Se você não fez este pedido, ignore este e-mail — nada será feito com seus dados.
          <br/>Link: ${url}
        </p>
      </div>
    `;
  }

  private privacyNoticeTemplate(
    tenantName: string,
    typeLabel: string,
    dueAt: Date,
    adminUrl: string,
  ): string {
    return `
      <div style="font-family: Inter, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #2563eb;">Nova solicitação de titular (LGPD)</h2>
        <p>Um titular confirmou um pedido de <strong>${escapeHtml(typeLabel)}</strong> para <strong>${escapeHtml(tenantName)}</strong>.</p>
        <p>Como controladora dos dados, a imobiliária deve responder até <strong>${dueAt.toLocaleDateString('pt-BR')}</strong> (15 dias).</p>
        <a href="${adminUrl}" style="display:inline-block;background:#2563eb;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:600;">
          Ver solicitação
        </a>
      </div>
    `;
  }

  private passwordResetTemplate(resetUrl: string): string {
    return `
      <div style="font-family: Inter, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #2563eb;">Redefinição de senha</h2>
        <p>Recebemos um pedido para redefinir a senha da sua conta. O link expira em <strong>1 hora</strong>.</p>
        <a href="${resetUrl}" style="display:inline-block;background:#2563eb;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:600;">
          Redefinir senha
        </a>
        <p style="color:#6b7280;font-size:12px;margin-top:24px;">
          Se você não pediu a redefinição, ignore este e-mail — sua senha continua a mesma.
          <br/>Link: ${resetUrl}
        </p>
      </div>
    `;
  }
}
