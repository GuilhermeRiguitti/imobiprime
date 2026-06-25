'use client';

import * as React from 'react';
import { IMaskInput } from 'react-imask';

import { cn } from '@/lib/utils';

/**
 * Input com máscara (react-imask) no estilo shadcn. Pronto para telefone,
 * CPF/CNPJ, CEP e preço nos formulários de imóvel/lead.
 * Ex.: <MaskedInput mask="(00) 00000-0000" value={v} onAccept={setV} />
 */
export function MaskedInput({
  mask,
  value,
  onAccept,
  className,
  ...props
}: {
  mask: unknown;
  value?: string;
  onAccept?: (value: string) => void;
  className?: string;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  return (
    <IMaskInput
      mask={mask as never}
      value={value}
      onAccept={(val: unknown) => onAccept?.(String(val))}
      className={cn(
        'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...(props as Record<string, unknown>)}
    />
  );
}
