'use client';

import { useEffect, useState } from 'react';
import Script from 'next/script';
import type { MarketingPublic } from '@/lib/types';

const CONSENT_KEY = 'im_consent_v1';

interface Consent {
  analytics: boolean;
  marketing: boolean;
  ts: string;
}

function readConsent(): Consent | null {
  try {
    const raw = localStorage.getItem(CONSENT_KEY);
    return raw ? (JSON.parse(raw) as Consent) : null;
  } catch {
    return null;
  }
}

/**
 * LGPD: banner de consentimento de cookies + injeção condicional das tags.
 * NENHUM script de rastreamento dispara antes do aceite. GTM-first: com GTM
 * configurado, só o container é injetado (gerencie GA4/Pixel dentro dele).
 * `customHead` (scripts crus do tenant) também só roda após consentimento total.
 */
export function ConsentManager({ marketing }: { marketing: MarketingPublic | null }) {
  const [consent, setConsent] = useState<Consent | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setConsent(readConsent());
    setLoaded(true);
  }, []);

  const hasTags = !!(
    marketing &&
    (marketing.gtmId || marketing.ga4Id || marketing.metaPixelId || marketing.customHead)
  );

  function save(next: Consent) {
    localStorage.setItem(CONSENT_KEY, JSON.stringify(next));
    setConsent(next);
  }

  // customHead: injetado manualmente (dangerouslySetInnerHTML não executa <script>).
  useEffect(() => {
    if (!consent?.analytics || !consent.marketing || !marketing?.customHead) return;
    const container = document.createElement('div');
    container.innerHTML = marketing.customHead;
    const nodes: Node[] = [];
    container.querySelectorAll('script, meta, link').forEach((el) => {
      if (el.tagName === 'SCRIPT') {
        const s = document.createElement('script');
        for (const attr of Array.from(el.attributes)) s.setAttribute(attr.name, attr.value);
        s.textContent = el.textContent;
        nodes.push(s);
      } else {
        nodes.push(el.cloneNode(true));
      }
    });
    nodes.forEach((n) => document.head.appendChild(n));
    return () => nodes.forEach((n) => n.parentNode?.removeChild(n));
  }, [consent, marketing?.customHead]);

  return (
    <>
      {/* Tags — só após consentimento */}
      {consent?.analytics && marketing?.gtmId && (
        <Script id="gtm" strategy="afterInteractive">
          {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${marketing.gtmId}');`}
        </Script>
      )}
      {consent?.analytics && !marketing?.gtmId && marketing?.ga4Id && (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${marketing.ga4Id}`}
            strategy="afterInteractive"
          />
          <Script id="ga4" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${marketing.ga4Id}');`}
          </Script>
        </>
      )}
      {consent?.marketing && !marketing?.gtmId && marketing?.metaPixelId && (
        <Script id="meta-pixel" strategy="afterInteractive">
          {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${marketing.metaPixelId}');fbq('track','PageView');`}
        </Script>
      )}

      {/* Banner — só quando há tags e ainda não há decisão */}
      {loaded && !consent && hasTags && (
        <div
          role="dialog"
          aria-label="Consentimento de cookies"
          className="fixed inset-x-0 bottom-0 z-50 border-t border-black/10 bg-white p-4 shadow-lg"
        >
          <div className="mx-auto flex max-w-6xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-black/70">
              Usamos cookies para análise de audiência e marketing. Nada é ativado sem a sua
              permissão (LGPD).
            </p>
            <div className="flex shrink-0 gap-2">
              <button
                type="button"
                onClick={() =>
                  save({ analytics: false, marketing: false, ts: new Date().toISOString() })
                }
                className="rounded-[var(--brand-radius)] border border-black/15 px-4 py-2 text-sm font-medium text-black/70 hover:bg-black/5"
              >
                Somente necessários
              </button>
              <button
                type="button"
                onClick={() =>
                  save({ analytics: true, marketing: true, ts: new Date().toISOString() })
                }
                className="rounded-[var(--brand-radius)] bg-[var(--brand-button)] px-4 py-2 text-sm font-semibold text-[var(--brand-button-text)] hover:opacity-90"
              >
                Aceitar todos
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
