'use client';

import { useEffect, useId, useState, type InputHTMLAttributes } from 'react';
import { useFormState, useFormStatus } from 'react-dom';
import { submitLead, type LeadState } from '@/app/actions';

const initial: LeadState = { ok: false, message: '' };
const UTM_KEY = 'im_utm_v1';

/**
 * Captura UTMs da URL de entrada e persiste na sessão — o lead carrega a origem
 * mesmo que o visitante navegue antes de preencher o formulário (doc 11 §3).
 */
function useUtm(): string {
  const [utm, setUtm] = useState('');

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const found: Record<string, string> = {};
      for (const [key, value] of params) {
        if (key.startsWith('utm_') && value) found[key] = value.slice(0, 200);
      }
      if (document.referrer && !document.referrer.includes(window.location.hostname)) {
        found.referrer = document.referrer.slice(0, 300);
      }
      if (Object.keys(found).length > 0) {
        sessionStorage.setItem(UTM_KEY, JSON.stringify(found));
        setUtm(JSON.stringify(found));
      } else {
        setUtm(sessionStorage.getItem(UTM_KEY) ?? '');
      }
    } catch {
      /* storage indisponível */
    }
  }, []);

  return utm;
}

export function LeadForm({
  tenantId,
  propertyId,
  title = 'Tenho interesse',
}: {
  tenantId: string;
  propertyId?: string;
  title?: string;
}) {
  const [state, action] = useFormState(submitLead, initial);
  const utm = useUtm();
  const id = useId();

  return (
    <form action={action} className="space-y-3">
      <h3 className="text-lg font-semibold">{title}</h3>
      <input type="hidden" name="tenantId" value={tenantId} />
      {propertyId && <input type="hidden" name="propertyId" value={propertyId} />}
      <input type="hidden" name="utm" value={utm} />
      {/* Honeypot anti-spam: invisível para humanos; bots preenchem e o lead é descartado. */}
      <div className="absolute -left-[9999px] h-0 w-0 overflow-hidden" aria-hidden="true">
        <label htmlFor={`${id}-website`}>Não preencha este campo</label>
        <input id={`${id}-website`} type="text" name="website" tabIndex={-1} autoComplete="off" />
      </div>

      <Field id={`${id}-name`} label="Nome*">
        <Input id={`${id}-name`} name="name" placeholder="Seu nome" required autoComplete="name" />
      </Field>
      <Field id={`${id}-email`} label="E-mail">
        <Input
          id={`${id}-email`}
          name="email"
          type="email"
          placeholder="voce@email.com"
          autoComplete="email"
        />
      </Field>
      <Field id={`${id}-phone`} label="Telefone / WhatsApp">
        <Input
          id={`${id}-phone`}
          name="phone"
          placeholder="(11) 99999-9999"
          autoComplete="tel"
        />
      </Field>
      <Field id={`${id}-message`} label="Mensagem">
        <textarea
          id={`${id}-message`}
          name="message"
          placeholder="Como podemos ajudar?"
          rows={3}
          className="w-full rounded-[var(--brand-radius)] border border-black/10 px-3 py-2 text-sm outline-none focus:border-[var(--brand-primary)]"
        />
      </Field>

      <label className="flex items-start gap-2 text-xs text-black/60">
        <input type="checkbox" name="consent" className="mt-0.5" />
        <span>Autorizo o contato sobre imóveis e concordo com a política de privacidade.</span>
      </label>

      {state.message && (
        <p role="status" className={`text-sm ${state.ok ? 'text-green-600' : 'text-red-600'}`}>
          {state.message}
        </p>
      )}

      <Submit />
    </form>
  );
}

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="text-xs font-medium text-black/60">
        {label}
      </label>
      {children}
    </div>
  );
}

function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className="w-full rounded-[var(--brand-radius)] border border-black/10 px-3 py-2 text-sm outline-none focus:border-[var(--brand-primary)]"
    />
  );
}

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="w-full rounded-[var(--brand-radius)] bg-[var(--brand-button)] px-4 py-2.5 text-sm font-semibold text-[var(--brand-button-text)] transition hover:opacity-90 disabled:opacity-60"
    >
      {pending ? 'Enviando…' : 'Enviar'}
    </button>
  );
}
