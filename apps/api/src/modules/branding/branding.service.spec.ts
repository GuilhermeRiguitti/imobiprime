import { compactText } from './branding.service';

describe('compactText', () => {
  it('apara os textos e descarta os vazios', () => {
    expect(
      compactText({ heroTitle: '  Imóveis no Centro ', heroSubtitle: '   ', aboutText: '' }),
    ).toEqual({
      heroTitle: 'Imóveis no Centro',
    });
  });

  it('ignora valores que não são texto', () => {
    expect(compactText({ heroTitle: undefined, creci: 'CRECI 1' })).toEqual({ creci: 'CRECI 1' });
  });
});
