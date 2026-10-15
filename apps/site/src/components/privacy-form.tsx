'use client';

import { useId, type InputHTMLAttributes } from 'react';
import { useFormState, useFormStatus } from 'react-dom';
import {
  confirmPrivacyRequest,
  submitPrivacyRequest,
  type PrivacyState,
} from '@/app/privacidade/actions';
import { Button, Field, fieldClass } from '@/components/ui';

const initial: PrivacyState = { ok: false, message: '' };

const OPTIONS = [
  { value: 'ACCESS', label: 'Saber quais dados vocês têm sobre mim' },
  { value: 'CORRECTION', label: 'Corrigir meus dados' },
  { value: 'DELETION', label: 'Excluir meus dados' },
  { value: 'CONSENT_REVOCATION', label: 'Não quero mais receber contato' },
  { value: 'PORTABILITY', label: 'Receber uma cópia dos meus dados' },
];

/** Comportamento (não aparência): fica fora dos templates, como o LeadForm. */
export function PrivacyRequestForm() {
  const [state, action] = useFormState(submitPrivacyRequest, initial);
  const id = useId();

  if (state.ok) {
    return (
      <p role="status" className="rounded-brand bg-surface-muted p-4 text-sm text-success">
        {state.message}
      </p>
    );
  }

  return (
    <form action={action} className="space-y-4">
      <div className="absolute -left-[9999px] h-0 w-0 overflow-hidden" aria-hidden="true">
        <label htmlFor={`${id}-website`}>Não preencha este campo</label>
        <input id={`${id}-website`} type="text" name="website" tabIndex={-1} autoComplete="off" />
      </div>

      <Field htmlFor={`${id}-type`} label="O que você precisa?*">
        <select id={`${id}-type`} name="type" required defaultValue="" className={fieldClass}>
          <option value="" disabled>
            Escolha uma opção
          </option>
          {OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </Field>
      <Field htmlFor={`${id}-email`} label="E-mail*">
        <Input
          id={`${id}-email`}
          name="email"
          type="email"
          required
          placeholder="o mesmo que você usou no contato"
          autoComplete="email"
        />
      </Field>
      <Field htmlFor={`${id}-name`} label="Nome">
        <Input id={`${id}-name`} name="name" autoComplete="name" />
      </Field>
      <Field htmlFor={`${id}-details`} label="Detalhes">
        <textarea
          id={`${id}-details`}
          name="details"
          rows={4}
          placeholder="Ex.: qual dado corrigir e o valor certo"
          className={fieldClass}
        />
      </Field>

      {state.message && (
        <p role="alert" className="text-sm text-danger">
          {state.message}
        </p>
      )}
      <Submit label="Enviar solicitação" pendingLabel="Enviando…" />
    </form>
  );
}

/**
 * Confirmação por botão, não ao abrir a página: scanners de link de e-mail
 * (Outlook Safe Links, antivírus) abrem URLs sozinhos e confirmariam o pedido
 * sem o titular.
 */
export function ConfirmPrivacyForm({ token }: { token: string }) {
  const [state, action] = useFormState(confirmPrivacyRequest, initial);

  if (state.message) {
    return (
      <p
        role={state.ok ? 'status' : 'alert'}
        className={`rounded-brand bg-surface-muted p-4 text-sm ${state.ok ? 'text-success' : 'text-danger'}`}
      >
        {state.message}
      </p>
    );
  }

  return (
    <form action={action}>
      <input type="hidden" name="token" value={token} />
      <Submit label="Confirmar minha solicitação" pendingLabel="Confirmando…" />
    </form>
  );
}

function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={fieldClass} />;
}

function Submit({ label, pendingLabel }: { label: string; pendingLabel: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} className="w-full">
      {pending ? pendingLabel : label}
    </Button>
  );
}
