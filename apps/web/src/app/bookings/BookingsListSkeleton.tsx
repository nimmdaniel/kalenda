export function BookingsListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="kalenda-stack" aria-busy="true" aria-label="Buchungen werden geladen">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="kalenda-booking-skeleton" />
      ))}
    </div>
  );
}