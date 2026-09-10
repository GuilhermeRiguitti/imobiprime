'use client';

import { useEffect, useId, useState, type InputHTMLAttributes } from 'react';
import { useFormState, useFormStatus } from 'react-dom';
import { submitLead, type LeadState } from '@/app/actions';
import { Button, Field, fieldClass } from '@/components/ui';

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
      <h3 className="font-heading text-lg font-bold">{title}</h3>
      <input type="hidden" name="tenantId" value={tenantId} />
      {propertyId && <input type="hidden" name="propertyId" value={propertyId} />}
      <input type="hidden" name="utm" value={utm} />
      {/* Honeypot anti-spam: invisível para humanos; bots preenchem e o lead é descartado. */}
      <div className="absolute -left-[9999px] h-0 w-0 overflow-hidden" aria-hidden="true">
        <label htmlFor={`${id}-website`}>Não preencha este campo</label>
        <input id={`${id}-website`} type="text" name="website" tabIndex={-1} autoComplete="off" />
      </div>

      <Field htmlFor={`${id}-name`} label="Nome*">
        <Input id={`${id}-name`} name="name" placeholder="Seu nome" required autoComplete="name" />
      </Field>
      <Field htmlFor={`${id}-email`} label="E-mail">
        <Input
          id={`${id}-email`}
          name="email"
          type="email"
          placeholder="voce@email.com"
          autoComplete="email"
        />
      </Field>
      <Field htmlFor={`${id}-phone`} label="Telefone / WhatsApp">
        <Input id={`${id}-phone`} name="phone" placeholder="(11) 99999-9999" autoComplete="tel" />
      </Field>
      <Field htmlFor={`${id}-message`} label="Mensagem">
        <textarea
          id={`${id}-message`}
          name="message"
          placeholder="Como podemos ajudar?"
          rows={4}
          className={fieldClass}
        />
      </Field>

      <label className="flex items-start gap-2 text-xs text-fg-muted">
        <input type="checkbox" name="consent" className="mt-0.5" />
        <span>Autorizo o contato sobre imóveis e concordo com a política de privacidade.</span>
      </label>

      {state.message && (
        <p role="status" className={`text-sm ${state.ok ? 'text-success' : 'text-danger'}`}>
          {state.message}
        </p>
      )}

      <Submit />
    </form>
  );
}

function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={fieldClass} />;
}

function Submit() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} className="w-full">
      {pending ? 'Enviando…' : 'Enviar'}
    </Button>
  );
}
