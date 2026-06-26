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

// ── Branding ────────────────────────────────────────────────────────────────

const HEX = /^#[0-9a-fA-F]{6}$/;

const hex = (def: string) =>
  yup.string().required('Cor obrigatória').matches(HEX, 'Cor inválida (ex.: #2563eb)').default(def);

/** Aceita URL http(s) ou vazio (o editor usa string vazia para "sem valor"). */
const urlOrEmpty = yup
  .string()
  .default('')
  .test('url', 'URL inválida (use http(s)://…)', (v) => !v || /^https?:\/\/.+/i.test(v));

export const brandingSchema = yup.object({
  themeMode: yup.string().oneOf(['light', 'dark', 'auto']).default('light'),

  primaryColor: hex('#2563eb'),
  secondaryColor: hex('#1e293b'),
  accentColor: hex('#0ea5e9'),
  backgroundColor: hex('#ffffff'),
  textColor: hex('#0f172a'),
  buttonColor: hex('#2563eb'),
  buttonTextColor: hex('#ffffff'),
  headerColor: hex('#ffffff'),
  footerColor: hex('#1e293b'),

  fontFamily: yup.string().required('Informe a fonte').default('Inter'),
  headingFontFamily: yup.string().default(''),

  radius: yup.string().oneOf(['none', 'sm', 'md', 'lg', 'xl', 'full']).default('md'),
  headerStyle: yup.string().oneOf(['solid', 'transparent', 'minimal']).default('solid'),

  logoUrl: urlOrEmpty,
  logoDarkUrl: urlOrEmpty,
  faviconUrl: urlOrEmpty,
  ogImageUrl: urlOrEmpty,

  banners: yup
    .array(
      yup.object({
        imageUrl: urlOrEmpty,
        link: urlOrEmpty,
        alt: yup.string().default(''),
      }),
    )
    .default([]),

  socialLinks: yup
    .object({
      instagram: urlOrEmpty,
      facebook: urlOrEmpty,
      whatsapp: yup.string().default(''),
      youtube: urlOrEmpty,
      linkedin: urlOrEmpty,
      x: urlOrEmpty,
      website: urlOrEmpty,
    })
    .default({}),
});

export type BrandingFormValues = yup.InferType<typeof brandingSchema>;
