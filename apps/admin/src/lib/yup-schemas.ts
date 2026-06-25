import * as yup from 'yup';

export const loginSchema = yup.object({
  email: yup.string().required('Informe o e-mail').email('E-mail inválido'),
  password: yup.string().required('Informe a senha'),
});

export type LoginFormValues = yup.InferType<typeof loginSchema>;

export const onboardingSchema = yup.object({
  name: yup.string().required('Informe seu nome'),
  tenantName: yup.string().required('Informe o nome da imobiliária'),
  slug: yup
    .string()
    .required('Informe o endereço (slug)')
    .min(3, 'Mínimo 3 caracteres')
    .max(63, 'Máximo 63 caracteres')
    .matches(/^[a-z0-9-]+$/, 'Use apenas letras minúsculas, números e hífen')
    .test(
      'edges',
      'Não pode começar ou terminar com hífen',
      (v) => !!v && !v.startsWith('-') && !v.endsWith('-'),
    ),
  password: yup.string().required('Crie uma senha').min(8, 'Mínimo 8 caracteres'),
  confirmPassword: yup
    .string()
    .required('Confirme a senha')
    .oneOf([yup.ref('password')], 'As senhas não conferem'),
  primaryColor: yup
    .string()
    .matches(/^#[0-9a-fA-F]{6}$/, 'Cor inválida (ex.: #2563eb)')
    .default('#2563eb'),
});

export type OnboardingFormValues = yup.InferType<typeof onboardingSchema>;
