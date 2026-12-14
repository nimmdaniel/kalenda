import type { ReactNode } from "react";

import type { Branding } from "../../admin/branding";
import { imprintUrl, privacyPolicyUrl } from "../../booking/privacy";
import { PoweredBy } from "./PoweredBy";

type Props = {
  branding: Branding;
  children: ReactNode;
};

/**
 * Optional custom HTML header/footer + powered-by around guest surfaces.
 * HTML is host-controlled (self-hosted) — sanitize later when multi-tenant.
 */
export function BrandChrome({ branding, children }: Props) {
  return (
    <>
      {branding.headerHtml.trim() ? (
        <div
          className="kalenda-brand-html kalenda-brand-header"
          // Host-owned HTML stub (Epic 6) — not multi-tenant SaaS.
          dangerouslySetInnerHTML={{ __html: branding.headerHtml }}
        />
      ) : null}
      {children}
      {branding.footerHtml.trim() ? (
        <div
          className="kalenda-brand-html kalenda-brand-footer"
          dangerouslySetInnerHTML={{ __html: branding.footerHtml }}
        />
      ) : null}
      <nav className="kalenda-legal-links" aria-label="Rechtliches">
        <a href={privacyPolicyUrl()}>Datenschutz</a>
        <span aria-hidden> · </span>
        <a href={imprintUrl()}>Impressum</a>
      </nav>
      <PoweredBy show={branding.showPoweredBy} />
    </>
  );
}
