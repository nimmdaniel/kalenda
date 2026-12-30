import { Link } from "@tanstack/react-router";

import { useRootScreens } from "./root-screens";
import type { NotFoundScreenProps } from "./root-screens";

const PlainNotFound = ({ texts }: NotFoundScreenProps) => (
  <main className="kalenda kalenda-page" style={{ maxWidth: "28rem", justifyContent: "center" }}>
    <h1 className="kalenda-display">{texts.notFound}</h1>
    <p className="kalenda-body">{texts.notFoundDescription}</p>
    <div className="kalenda-row">
      <Link to="/app" className="kalenda-btn kalenda-btn-primary">
        Zur App
      </Link>
      <Link to="/" className="kalenda-btn kalenda-btn-secondary">
        {texts.home}
      </Link>
      <Link to="/login" className="kalenda-btn kalenda-btn-secondary">
        Anmelden
      </Link>
    </div>
  </main>
);

/**
 * The router's `defaultNotFoundComponent`, for a URL or a `notFound()` no route handles itself: the
 * contributed screen when there is one (`root-screens.tsx`), else a plain one.
 */
export const NotFound = () => {
  const { screens, texts } = useRootScreens();
  const Screen = screens.NotFound ?? PlainNotFound;

  return <Screen texts={texts} />;
};
