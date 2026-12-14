type Props = {
  title: string;
  description: string;
};

/** Empty-state placeholder for Foundation routes until feature epics land. */
export function PlaceholderPage({ title, description }: Props) {
  return (
    <section className="kalenda-stack">
      <header className="kalenda-stack-sm">
        <h1 className="kalenda-headline">{title}</h1>
        <p className="kalenda-muted">{description}</p>
      </header>
      <div className="kalenda-panel-muted kalenda-stack-sm">
        <p className="kalenda-title">Noch leer</p>
        <p className="kalenda-body">
          Diese Fläche ist reserviert. Der Foundation-Epic liefert nur Shell und Navigation —
          Fachfunktionen kommen in späteren Epics.
        </p>
      </div>
    </section>
  );
}
