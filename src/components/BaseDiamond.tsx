import type { BaseSnapshot } from "../types/baseball";

interface BaseDiamondProps {
  bases: BaseSnapshot;
}

export function BaseDiamond({ bases }: BaseDiamondProps) {
  return (
    <div className="base-diamond-card">
      <h3>壘包狀態</h3>
      <svg className="base-diamond" viewBox="0 0 180 150" role="img" aria-label="壘包狀態圖">
        <polygon className="field-diamond" points="90,20 150,75 90,130 30,75" />
        <Base x={135} y={78} occupied={Boolean(bases.first)} label="一壘" />
        <Base x={90} y={34} occupied={Boolean(bases.second)} label="二壘" />
        <Base x={45} y={78} occupied={Boolean(bases.third)} label="三壘" />
        <polygon className="home-plate" points="90,119 102,130 90,140 78,130" />
      </svg>
    </div>
  );
}

function Base({
  x,
  y,
  occupied,
  label,
}: {
  x: number;
  y: number;
  occupied: boolean;
  label: string;
}) {
  return (
    <rect
      aria-label={`${label}${occupied ? "有人" : "無人"}`}
      className={occupied ? "base-marker occupied" : "base-marker"}
      height="18"
      transform={`rotate(45 ${x} ${y})`}
      width="18"
      x={x - 9}
      y={y - 9}
    />
  );
}
