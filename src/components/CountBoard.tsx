interface CountBoardProps {
  balls: number;
  strikes: number;
  outs: number;
}

export function CountBoard({ balls, strikes, outs }: CountBoardProps) {
  return (
    <div className="count-board-card">
      <h3>B / S / O</h3>
      <IndicatorRow active={balls} color="ball" label="B" max={4} />
      <IndicatorRow active={strikes} color="strike" label="S" max={3} />
      <IndicatorRow active={outs} color="out" label="O" max={3} />
    </div>
  );
}

function IndicatorRow({
  active,
  color,
  label,
  max,
}: {
  active: number;
  color: "ball" | "strike" | "out";
  label: string;
  max: number;
}) {
  return (
    <div className="count-row">
      <span className="count-label">{label}</span>
      <div className="count-dots" aria-label={`${label} ${active}`}>
        {Array.from({ length: max }, (_, index) => (
          <span
            className={index < active ? `count-dot active ${color}` : "count-dot"}
            key={index}
          />
        ))}
      </div>
    </div>
  );
}
