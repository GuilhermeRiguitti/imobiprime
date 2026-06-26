'use client';

import type { InputHTMLAttributes } from 'react';
import { useFormState, useFormStatus } from 'react-dom';
import { submitLead, type LeadState } from '@/app/actions';

const initial: LeadState = { ok: false, message: '' };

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

  return (
    <form action={action} className="space-y-3">
      <h3 className="text-lg font-semibold">{title}</h3>
      <input type="hidden" name="tenantId" value={tenantId} />
      {propertyId && <input type="hidden" name="propertyId" value={propertyId} />}

      <Input name="name" placeholder="Seu nome*" required />
      <Input name="email" type="email" placeholder="E-mail" />
      <Input name="phone" placeholder="Telefone / WhatsApp" />
      <textarea
        name="message"
        placeholder="Mensagem"
        rows={3}
        className="w-full rounded-[var(--brand-radius)] border border-black/10 px-3 py-2 text-sm outline-none focus:border-[var(--brand-primary)]"
      />

      <label className="flex items-start gap-2 text-xs text-black/60">
        <input type="checkbox" name="consent" className="mt-0.5" />
        <span>Autorizo o contato sobre imóveis e concordo com a política de privacidade.</span>
      </label>

      {state.message && (
        <p className={`text-sm ${state.ok ? 'text-green-600' : 'text-red-600'}`}>{state.message}</p>
      )}

      <Submit />
    </form>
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
