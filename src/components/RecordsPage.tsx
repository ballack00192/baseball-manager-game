import { useMemo, useState } from "react";
import type {
  AwardAttributeGain,
  League,
  Player,
  PlayerSeasonBattingStats,
  PlayerSeasonPitchingStats,
  SeasonAward,
} from "../types/baseball";
import {
  type CareerBatterRow,
  type CareerPitcherRow,
  type CareerScope,
  getAwardRows,
  getCareerBatterRows,
  getCareerPitcherRows,
  getPlayerAwardGains,
  getPlayerAwardHistory,
  getSeasonSummaries,
} from "../game/recordBook";
import { formatInningsPitched } from "../game/statCalculator";
import { calculateBatterRates, calculatePitcherRates, formatAverage, formatDecimal } from "../game/seasonStatFormatters";
import { CollapsibleSection } from "./CollapsibleSection";
import { PlayerCard } from "./PlayerCard";

type CareerKind = "batters" | "pitchers";
type BatterSortKey = "HR" | "RBI" | "H" | "OPS" | "AVG" | "PA";
type PitcherSortKey = "W" | "SV" | "HLD" | "SO" | "ERA" | "WHIP" | "IP";

interface RecordsPageProps {
  league: League;
  onBack: () => void;
}

export function RecordsPage({ league, onBack }: RecordsPageProps) {
  const summaries = useMemo(() => getSeasonSummaries(league), [league]);
  const awardRows = useMemo(() => getAwardRows(league), [league]);
  const [selectedStandingYear, setSelectedStandingYear] = useState<number | "all">(
    summaries[0]?.seasonYear ?? "all",
  );
  const [awardYear, setAwardYear] = useState<number | "all">("all");
  const [awardId, setAwardId] = useState<string>("all");
  const [awardTeamId, setAwardTeamId] = useState<string>("all");
  const [careerKind, setCareerKind] = useState<CareerKind>("batters");
  const [careerScope, setCareerScope] = useState<CareerScope>("regular");
  const [searchText, setSearchText] = useState("");
  const [careerTeamId, setCareerTeamId] = useState<string>("all");
  const [batterSortKey, setBatterSortKey] = useState<BatterSortKey>("HR");
  const [pitcherSortKey, setPitcherSortKey] = useState<PitcherSortKey>("SO");
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  const years = summaries.map((summary) => summary.seasonYear);
  const selectedSummary =
    selectedStandingYear === "all"
      ? summaries[0]
      : summaries.find((summary) => summary.seasonYear === selectedStandingYear);
  const filteredAwards = awardRows.filter(
    (award) =>
      (awardYear === "all" || award.seasonYear === awardYear) &&
      (awardId === "all" || award.awardId === awardId) &&
      (awardTeamId === "all" || award.teamId === awardTeamId),
  );
  const batterRows = useMemo(
    () => sortBatterRows(filterBatterRows(getCareerBatterRows(league, careerScope), searchText, careerTeamId), batterSortKey),
    [batterSortKey, careerScope, careerTeamId, league, searchText],
  );
  const pitcherRows = useMemo(
    () =>
      sortPitcherRows(
        filterPitcherRows(getCareerPitcherRows(league, careerScope), searchText, careerTeamId),
        pitcherSortKey,
      ),
    [careerScope, careerTeamId, league, pitcherSortKey, searchText],
  );
  const selectedPlayer = selectedPlayerId ? findPlayer(league, selectedPlayerId) : null;
  const selectedPlayerAwards = selectedPlayer ? getPlayerAwardHistory(league, selectedPlayer.id) : [];

  return (
    <main className="layout">
      <header className="topbar">
        <div>
          <p className="eyebrow">{league.name}</p>
          <h1>紀錄館</h1>
          <p className="subtle">歷年冠軍、獎項與球員生涯數據</p>
        </div>
        <div className="topbar-actions">
          <button className="ghost-button" onClick={onBack} type="button">
            返回球隊總覽
          </button>
        </div>
      </header>

      <CollapsibleSection id="records-champions" subtitle="總冠軍與上下半季冠軍" title="歷年冠軍">
        {summaries.length === 0 ? (
          <p className="empty-note">尚無歷年冠軍資料，完成第一個賽季後會顯示。</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>年份</th>
                  <th>總冠軍</th>
                  <th>上半季冠軍</th>
                  <th>下半季冠軍</th>
                  <th>總冠軍賽結果</th>
                  <th>季後挑戰賽結果</th>
                </tr>
              </thead>
              <tbody>
                {summaries.map((summary) => (
                  <tr key={summary.seasonYear}>
                    <td>第 {summary.seasonYear} 季</td>
                    <td>{summary.championTeamName ?? teamName(league, summary.championTeamId)}</td>
                    <td>{teamName(league, summary.firstHalfChampionTeamId)}</td>
                    <td>{teamName(league, summary.secondHalfChampionTeamId)}</td>
                    <td>—</td>
                    <td>—</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CollapsibleSection>

      <CollapsibleSection id="records-standings" subtitle="各季最終全年排名" title="歷年排名">
        {summaries.length === 0 ? (
          <p className="empty-note">尚無歷年排名資料，完成第一個賽季後會顯示。</p>
        ) : (
          <>
            <div className="record-filter-row">
              <label>
                年份
                <select
                  onChange={(event) => setSelectedStandingYear(Number(event.target.value))}
                  value={selectedSummary?.seasonYear ?? ""}
                >
                  {years.map((year) => (
                    <option key={year} value={year}>
                      第 {year} 季
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>排名</th>
                    <th>球隊</th>
                    <th>勝</th>
                    <th>敗</th>
                    <th>和</th>
                    <th>勝率</th>
                    <th>勝差</th>
                  </tr>
                </thead>
                <tbody>
                  {(selectedSummary?.annualStandings ?? []).map((standing) => (
                    <tr key={standing.teamId}>
                      <td>{standing.rank}</td>
                      <td>{standing.teamName}</td>
                      <td>{standing.wins}</td>
                      <td>{standing.losses}</td>
                      <td>{standing.ties}</td>
                      <td>{standing.winningPercentage.toFixed(3)}</td>
                      <td>—</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </CollapsibleSection>

      <CollapsibleSection id="records-awards" subtitle="年度獎項與能力提升" title="歷年獎項">
        <div className="record-filter-row">
          <label>
            年份
            <select onChange={(event) => setAwardYear(valueOrAll(event.target.value))} value={awardYear}>
              <option value="all">全部</option>
              {years.map((year) => (
                <option key={year} value={year}>
                  第 {year} 季
                </option>
              ))}
            </select>
          </label>
          <label>
            獎項
            <select onChange={(event) => setAwardId(event.target.value)} value={awardId}>
              <option value="all">全部</option>
              {uniqueAwards(awardRows).map((award) => (
                <option key={award.awardId} value={award.awardId}>
                  {award.awardName}
                </option>
              ))}
            </select>
          </label>
          <label>
            球隊
            <select onChange={(event) => setAwardTeamId(event.target.value)} value={awardTeamId}>
              <option value="all">全部</option>
              {league.teams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        {filteredAwards.length === 0 ? (
          <p className="empty-note">沒有符合條件的獎項紀錄。</p>
        ) : (
          <AwardTable awards={filteredAwards} />
        )}
      </CollapsibleSection>

      <CollapsibleSection id="records-career" subtitle="例行賽 / 季後賽 / 合計" title="球員生涯數據">
        <div className="record-filter-row">
          <label>
            類型
            <select onChange={(event) => setCareerKind(event.target.value as CareerKind)} value={careerKind}>
              <option value="batters">野手</option>
              <option value="pitchers">投手</option>
            </select>
          </label>
          <label>
            範圍
            <select onChange={(event) => setCareerScope(event.target.value as CareerScope)} value={careerScope}>
              <option value="regular">例行賽</option>
              <option value="postseason">季後賽</option>
              <option value="total">合計</option>
            </select>
          </label>
          <label>
            搜尋
            <input
              onChange={(event) => setSearchText(event.target.value)}
              placeholder="球員姓名"
              type="search"
              value={searchText}
            />
          </label>
          <label>
            球隊
            <select onChange={(event) => setCareerTeamId(event.target.value)} value={careerTeamId}>
              <option value="all">全部</option>
              {league.teams.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                </option>
              ))}
            </select>
          </label>
          {careerKind === "batters" ? (
            <label>
              排序
              <select onChange={(event) => setBatterSortKey(event.target.value as BatterSortKey)} value={batterSortKey}>
                <option value="HR">HR</option>
                <option value="RBI">RBI</option>
                <option value="H">H</option>
                <option value="OPS">OPS</option>
                <option value="AVG">AVG</option>
                <option value="PA">PA</option>
              </select>
            </label>
          ) : (
            <label>
              排序
              <select onChange={(event) => setPitcherSortKey(event.target.value as PitcherSortKey)} value={pitcherSortKey}>
                <option value="SO">SO</option>
                <option value="W">W</option>
                <option value="SV">SV</option>
                <option value="HLD">HLD</option>
                <option value="ERA">ERA</option>
                <option value="WHIP">WHIP</option>
                <option value="IP">IP</option>
              </select>
            </label>
          )}
        </div>
        {careerKind === "batters" ? (
          <BatterCareerTable onSelectPlayer={setSelectedPlayerId} rows={batterRows} />
        ) : (
          <PitcherCareerTable onSelectPlayer={setSelectedPlayerId} rows={pitcherRows} />
        )}
      </CollapsibleSection>

      <CollapsibleSection id="records-player-detail" subtitle="點擊生涯表格中的球員列查看" title="球員詳情">
        {selectedPlayer ? (
          <PlayerCareerSummary
            league={league}
            player={selectedPlayer}
            playerAwards={selectedPlayerAwards}
          />
        ) : (
          <p className="empty-note">尚未選擇球員。</p>
        )}
      </CollapsibleSection>
      {selectedPlayer ? (
        <PlayerCard league={league} onClose={() => setSelectedPlayerId(null)} player={selectedPlayer} />
      ) : null}
    </main>
  );
}

function AwardTable({ awards }: { awards: SeasonAward[] }) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>年份</th>
            <th>獎項</th>
            <th>球員</th>
            <th>球隊</th>
            <th>關鍵成績</th>
            <th>能力提升</th>
          </tr>
        </thead>
        <tbody>
          {awards.map((award) => (
            <tr key={award.id}>
              <td>第 {award.seasonYear} 季</td>
              <td>{award.awardName}</td>
              <td>{award.playerName}</td>
              <td>{award.teamName}</td>
              <td>{award.keyStats}</td>
              <td>{formatAwardGains(award.attributeGains)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function BatterCareerTable({
  onSelectPlayer,
  rows,
}: {
  onSelectPlayer: (playerId: string) => void;
  rows: CareerBatterRow[];
}) {
  if (rows.length === 0) {
    return <p className="empty-note">沒有符合條件的野手生涯數據。</p>;
  }

  return (
    <div className="table-wrap">
      <table className="record-table">
        <thead>
          <tr>
            <th>球員</th>
            <th>球隊</th>
            <th>守位</th>
            <th>G</th>
            <th>PA</th>
            <th>AB</th>
            <th>H</th>
            <th>2B</th>
            <th>3B</th>
            <th>HR</th>
            <th>RBI</th>
            <th>R</th>
            <th>BB</th>
            <th>SO</th>
            <th>SB</th>
            <th>AVG</th>
            <th>OBP</th>
            <th>SLG</th>
            <th>OPS</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ player, rates, stats, team }) => (
            <tr className="clickable-row" key={stats.playerId} onClick={() => onSelectPlayer(stats.playerId)}>
              <td>{stats.playerName}</td>
              <td>{team?.name ?? "未知球隊"}</td>
              <td>{player?.position ?? "—"}</td>
              <td>{stats.G}</td>
              <td>{stats.PA}</td>
              <td>{stats.AB}</td>
              <td>{stats.H}</td>
              <td>{stats.double}</td>
              <td>{stats.triple}</td>
              <td>{stats.HR}</td>
              <td>{stats.RBI}</td>
              <td>{stats.R}</td>
              <td>{stats.BB}</td>
              <td>{stats.SO}</td>
              <td>{stats.SB}</td>
              <td>{formatAverage(rates.AVG)}</td>
              <td>{formatAverage(rates.OBP)}</td>
              <td>{formatAverage(rates.SLG)}</td>
              <td>{formatAverage(rates.OPS)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PitcherCareerTable({
  onSelectPlayer,
  rows,
}: {
  onSelectPlayer: (playerId: string) => void;
  rows: CareerPitcherRow[];
}) {
  if (rows.length === 0) {
    return <p className="empty-note">沒有符合條件的投手生涯數據。</p>;
  }

  return (
    <div className="table-wrap">
      <table className="record-table">
        <thead>
          <tr>
            <th>球員</th>
            <th>球隊</th>
            <th>角色</th>
            <th>G</th>
            <th>GS</th>
            <th>W</th>
            <th>L</th>
            <th>HLD</th>
            <th>SV</th>
            <th>IP</th>
            <th>ERA</th>
            <th>WHIP</th>
            <th>SO</th>
            <th>BB</th>
            <th>H</th>
            <th>ER</th>
            <th>R</th>
            <th>Pitches</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ player, rates, stats, team }) => (
            <tr className="clickable-row" key={stats.playerId} onClick={() => onSelectPlayer(stats.playerId)}>
              <td>{stats.playerName}</td>
              <td>{team?.name ?? "未知球隊"}</td>
              <td>{player?.position ?? "—"}</td>
              <td>{stats.G}</td>
              <td>{stats.GS}</td>
              <td>{stats.W}</td>
              <td>{stats.L}</td>
              <td>{stats.HLD}</td>
              <td>{stats.SV}</td>
              <td>{formatInningsPitched(stats.outsPitched)}</td>
              <td>{formatDecimal(rates.ERA)}</td>
              <td>{formatDecimal(rates.WHIP)}</td>
              <td>{stats.SO}</td>
              <td>{stats.BB}</td>
              <td>{stats.H}</td>
              <td>{stats.ER}</td>
              <td>{stats.R}</td>
              <td>{stats.pitches}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PlayerCareerSummary({
  league,
  player,
  playerAwards,
}: {
  league: League;
  player: Player;
  playerAwards: SeasonAward[];
}) {
  const regularBatting = league.careerRegularStats?.batting?.[player.id];
  const postseasonBatting = league.careerPostseasonStats?.batting?.[player.id];
  const regularPitching = league.careerRegularStats?.pitching?.[player.id];
  const postseasonPitching = league.careerPostseasonStats?.pitching?.[player.id];
  const awardGains = getPlayerAwardGains(playerAwards);
  const team = league.teams.find((candidate) => candidate.players.some((teamPlayer) => teamPlayer.id === player.id));

  return (
    <div className="player-career-summary">
      <div>
        <h3>{player.name}</h3>
        <p>{team?.name ?? "未知球隊"}｜{player.position}</p>
      </div>
      <div className="record-summary-grid">
        <div>
          <h4>目前能力值</h4>
          <p>{player.role === "batter"
            ? `打擊 ${player.contact} / 長打 ${player.power} / 選球 ${player.eye} / 速度 ${player.speed} / 守備 ${player.defense}`
            : `球威 ${player.stuff} / 控球 ${player.control} / 體力 ${player.stamina} / 尾勁 ${player.movement} / 守備 ${player.defense}`}</p>
        </div>
        <div>
          <h4>生涯例行賽</h4>
          <p>{player.role === "batter" ? battingSummary(regularBatting) : pitchingSummary(regularPitching)}</p>
        </div>
        <div>
          <h4>生涯季後賽</h4>
          <p>{player.role === "batter" ? battingSummary(postseasonBatting) : pitchingSummary(postseasonPitching)}</p>
        </div>
        <div>
          <h4>獎項累積成長</h4>
          <p>{awardGains.length > 0 ? formatAwardGains(awardGains) : "—"}</p>
        </div>
      </div>
      <h4>獎項紀錄</h4>
      {playerAwards.length === 0 ? (
        <p className="empty-note">尚無獎項紀錄。</p>
      ) : (
        <ul className="record-award-list">
          {playerAwards.map((award) => (
            <li key={award.id}>
              第 {award.seasonYear} 季 {award.awardName}：{award.keyStats}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function filterBatterRows(rows: CareerBatterRow[], searchText: string, teamId: string): CareerBatterRow[] {
  const normalizedSearch = searchText.trim().toLowerCase();
  return rows.filter(
    (row) =>
      (teamId === "all" || row.stats.teamId === teamId) &&
      (normalizedSearch.length === 0 || row.stats.playerName.toLowerCase().includes(normalizedSearch)),
  );
}

function filterPitcherRows(rows: CareerPitcherRow[], searchText: string, teamId: string): CareerPitcherRow[] {
  const normalizedSearch = searchText.trim().toLowerCase();
  return rows.filter(
    (row) =>
      (teamId === "all" || row.stats.teamId === teamId) &&
      (normalizedSearch.length === 0 || row.stats.playerName.toLowerCase().includes(normalizedSearch)),
  );
}

function sortBatterRows(rows: CareerBatterRow[], sortKey: BatterSortKey): CareerBatterRow[] {
  return [...rows].sort((a, b) => {
    if (sortKey === "OPS" || sortKey === "AVG") {
      return b.rates[sortKey] - a.rates[sortKey];
    }

    return b.stats[sortKey] - a.stats[sortKey];
  });
}

function sortPitcherRows(rows: CareerPitcherRow[], sortKey: PitcherSortKey): CareerPitcherRow[] {
  return [...rows].sort((a, b) => {
    if (sortKey === "ERA" || sortKey === "WHIP") {
      if (a.stats.outsPitched === 0 && b.stats.outsPitched === 0) return 0;
      if (a.stats.outsPitched === 0) return 1;
      if (b.stats.outsPitched === 0) return -1;
      return a.rates[sortKey] - b.rates[sortKey];
    }

    if (sortKey === "IP") {
      return b.stats.outsPitched - a.stats.outsPitched;
    }

    return b.stats[sortKey] - a.stats[sortKey];
  });
}

function battingSummary(stats: PlayerSeasonBattingStats | undefined): string {
  if (!stats) return "—";
  const rates = calculateBatterRates(stats);
  return `G ${stats.G} / HR ${stats.HR} / RBI ${stats.RBI} / AVG ${formatAverage(rates.AVG)} / OPS ${formatAverage(rates.OPS)}`;
}

function pitchingSummary(stats: PlayerSeasonPitchingStats | undefined): string {
  if (!stats) return "—";
  const rates = calculatePitcherRates(stats);
  return `G ${stats.G} / W ${stats.W} / SV ${stats.SV} / HLD ${stats.HLD} / ERA ${formatDecimal(rates.ERA)} / SO ${stats.SO}`;
}

function valueOrAll(value: string): number | "all" {
  return value === "all" ? "all" : Number(value);
}

function uniqueAwards(awards: SeasonAward[]): SeasonAward[] {
  return [...new Map(awards.map((award) => [award.awardId, award])).values()];
}

function teamName(league: League, teamId?: string): string {
  return teamId ? (league.teams.find((team) => team.id === teamId)?.name ?? "未知球隊") : "—";
}

function formatAwardGains(gains: AwardAttributeGain[]): string {
  return gains.length > 0
    ? gains.map((gain) => `${attributeLabel(gain.attribute)} +${gain.amount}`).join("、")
    : "—";
}

function attributeLabel(attribute: AwardAttributeGain["attribute"]): string {
  if (attribute === "contact") return "打擊";
  if (attribute === "power") return "長打";
  if (attribute === "eye") return "選球";
  if (attribute === "speed") return "速度";
  if (attribute === "defense") return "守備";
  if (attribute === "stuff") return "球威";
  if (attribute === "control") return "控球";
  if (attribute === "stamina") return "體力";
  return "尾勁";
}

function findPlayer(league: League, playerId: string): Player | null {
  for (const team of league.teams) {
    const player = team.players.find((candidate) => candidate.id === playerId);

    if (player) {
      return player;
    }
  }

  return null;
}
