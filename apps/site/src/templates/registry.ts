import type { Template } from './types';
import { classicTemplate } from './classic';

/**
 * Registro de templates da vitrine.
 *
 * Para adicionar um template: crie `templates/<nome>/` exportando um `Template`
 * e registre-o aqui. Nenhuma página precisa mudar — elas resolvem o template
 * ativo por `getTemplate()`.
 */
export const TEMPLATES: Record<string, Template> = {
  [classicTemplate.name]: classicTemplate,
};

export const DEFAULT_TEMPLATE = classicTemplate.name;

/** Lista para telas de seleção (admin). */
export const TEMPLATE_OPTIONS = Object.values(TEMPLATES).map(({ name, label, description }) => ({
  name,
  label,
  description,
}));

/**
 * Resolve o template ativo do tenant. Um nome desconhecido — template removido
 * numa versão futura, por exemplo — cai no padrão em vez de derrubar o site.
 */
export function getTemplate(name: string | null | undefined): Template {
  return TEMPLATES[(name ?? '').trim()] ?? TEMPLATES[DEFAULT_TEMPLATE];
}
