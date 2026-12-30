type Props = {
  show: boolean;
};

export function PoweredBy({ show }: Props) {
  if (!show) return null;
  return (
    <p className="kalenda-powered">
      Powered by <span className="kalenda-powered-brand">Kalenda</span>
    </p>
  );
}
