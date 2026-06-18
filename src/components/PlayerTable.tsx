import type { Player } from "../types/baseball";

interface PlayerTableProps {
  players: Player[];
}

export function PlayerTable({ players }: PlayerTableProps) {
  const batters = players.filter((player) => player.role === "batter");
  const pitchers = players.filter((player) => player.role === "pitcher");

  return (
    <section className="section">
      <div className="section-heading">
        <h2>球員列表</h2>
        <span>{players.length} 名球員</span>
      </div>
      <h3>野手</h3>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>姓名</th>
              <th>年齡</th>
              <th>守位</th>
              <th>打擊</th>
              <th>長打</th>
              <th>選球</th>
              <th>速度</th>
              <th>守備</th>
              <th>潛力</th>
            </tr>
          </thead>
          <tbody>
            {batters.map((player) => (
              <tr key={player.id}>
                <td>{player.name}</td>
                <td>{player.age}</td>
                <td>{player.position}</td>
                <td>{player.contact}</td>
                <td>{player.power}</td>
                <td>{player.eye}</td>
                <td>{player.speed}</td>
                <td>{player.defense}</td>
                <td>{player.potential}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>投手</h3>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>姓名</th>
              <th>年齡</th>
              <th>定位</th>
              <th>球威</th>
              <th>控球</th>
              <th>體力</th>
              <th>尾勁</th>
              <th>守備</th>
              <th>潛力</th>
            </tr>
          </thead>
          <tbody>
            {pitchers.map((player) => (
              <tr key={player.id}>
                <td>{player.name}</td>
                <td>{player.age}</td>
                <td>{player.position}</td>
                <td>{player.stuff}</td>
                <td>{player.control}</td>
                <td>{player.stamina}</td>
                <td>{player.movement}</td>
                <td>{player.defense}</td>
                <td>{player.potential}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
