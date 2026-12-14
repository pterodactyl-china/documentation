'use client';

import Script from 'next/script';

/**
 * Google Analytics 4. The tag id lives here rather than in a component prop:
 * it is the same on every page and only the tag changes when the property does.
 */
const GA_ID = process.env.NEXT_PUBLIC_GA_ID ?? 'G-KR7XTFD0W2';

/**
 * Loaded after the page is interactive, so it never holds up rendering, and
 * only in a production build — otherwise every `next dev` visit lands in the
 * property too.
 */
export function Analytics() {
    if (process.env.NODE_ENV !== 'production') return null;

    return (
        <>
            <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} strategy="afterInteractive" />
            <Script id="ga-init" strategy="afterInteractive">
                {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${GA_ID}', { anonymize_ip: true });`}
            </Script>
        </>
    );
}
