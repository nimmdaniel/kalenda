import type { ReactNode } from "react";

import type { GuestChrome } from "../../branding/types";
import { imprintUrl, privacyPolicyUrl } from "../../booking/privacy";
import { PoweredBy } from "./PoweredBy";

type Props = {
  chrome: GuestChrome;
  children: ReactNode;
  /** Embed may hide powered-by */
  showPoweredBy?: boolean;
};

export function BrandChrome({ chrome, children, showPoweredBy }: Props) {
  const privacy = chrome.privacyUrl || privacyPolicyUrl();
  const imprint = chrome.imprintUrl || imprintUrl();
  const powered = showPoweredBy ?? chrome.showPoweredBy;

  return (
    <>
      {children}
      {chrome.footerText ? (
        <p className="kalenda-brand-footer-text kalenda-muted">{chrome.footerText}</p>
      ) : null}
      <nav className="kalenda-legal-links" aria-label="Rechtliches">
        {chrome.privacyUrl ? (
          <>
            <a href={privacy} target="_blank" rel="noopener noreferrer">
              Datenschutz
            </a>
            <span aria-hidden> · </span>
          </>
        ) : null}
        {chrome.imprintUrl ? (
          <a href={imprint} target="_blank" rel="noopener noreferrer">
            Impressum
          </a>
        ) : null}
      </nav>
      <PoweredBy show={powered} />
    </>
  );
}