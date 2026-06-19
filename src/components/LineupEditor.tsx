import { useEffect, useMemo, useState } from "react";
import type { FieldingPosition, LineupEntry, LineupSlot, Player, Team } from "../types/baseball";
import { buildDefaultLineup, isPositionCompatibleWithSlot, updateTeamLineup } from "../game/rosterManagement";
import { CollapsibleSection } from "./CollapsibleSection";

interface LineupEditorProps {
  disabled?: boolean;
  onSave: (team: Team) => void;
  team: Team;
}

type DragPayload =
  | { type: "player"; playerId: string; sourceIndex?: number }
  | { type: "row"; sourceIndex: number };

const slotOrder: LineupSlot[] = ["C", "1B", "2B", "3B", "SS", "LF", "CF", "RF", "DH"];

export function LineupEditor({ disabled = false, onSave, team }: LineupEditorProps) {
  const [draftLineup, setDraftLineup] = useState<LineupEntry[]>(() => normalizeDraftLineup(team.lineup));
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    setDraftLineup(normalizeDraftLineup(team.lineup));
  }, [team.id, team.lineup]);

  const majorBatters = useMemo(
    () => team.players.filter((player) => player.rosterStatus === "major" && player.role === "batter"),
    [team.players],
  );
  const usedPlayerIds = new Set(draftLineup.map((entry) => entry.playerId).filter(Boolean));
  const validationErrors = validateDraftLineup(team, draftLineup);

  const handlePlayerDrop = (targetIndex: number, playerId: string, sourceIndex?: number) => {
    setDraftLineup((currentLineup) => {
      const nextLineup = currentLineup.map((entry) => ({ ...entry }));
      const existingIndex = nextLineup.findIndex((entry) => entry.playerId === playerId);
      const previousPlayerId = nextLineup[targetIndex].playerId;

      if (existingIndex >= 0 && existingIndex !== targetIndex) {
        nextLineup[existingIndex].playerId = previousPlayerId;
      } else if (sourceIndex !== undefined && sourceIndex !== targetIndex) {
        nextLineup[sourceIndex].playerId = previousPlayerId;
      }

      nextLineup[targetIndex].playerId = playerId;
      return nextLineup;
    });
  };

  const handleRowMove = (sourceIndex: number, targetIndex: number) => {
    if (sourceIndex === targetIndex) {
      return;
    }

    setDraftLineup((currentLineup) => moveRow(currentLineup, sourceIndex, targetIndex));
  };

  const handleDrop = (targetIndex: number, rawPayload: string) => {
    const payload = parseDragPayload(rawPayload);

    if (!payload) {
      return;
    }

    if (payload.type === "row") {
      handleRowMove(payload.sourceIndex, targetIndex);
      return;
    }

    handlePlayerDrop(targetIndex, payload.playerId, payload.sourceIndex);
  };

  const handleRemovePlayer = (index: number) => {
    setDraftLineup((currentLineup) =>
      currentLineup.map((entry, entryIndex) =>
        entryIndex === index
          ? {
              ...entry,
              playerId: "",
            }
          : entry,
      ),
    );
  };

  const handleAutoBuild = () => {
    try {
      setDraftLineup(buildDefaultLineup(team.players));
      setMessage("已產生合法陣容草稿，請確認後儲存");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "無法自動產生合法陣容");
    }
  };

  const handleSave = () => {
    const errors = validateDraftLineup(team, draftLineup);

    if (disabled) {
      setMessage("比賽播放或 pendingLeague 尚未完成時不可修改正式陣容");
      return;
    }

    if (errors.length > 0) {
      setMessage(errors[0]);
      return;
    }

    const result = updateTeamLineup(team, draftLineup);

    if (!result.team) {
      setMessage(result.error ?? "陣容驗證失敗");
      return;
    }

    onSave(result.team);
    setMessage("先發陣容已儲存");
  };

  return (
    <CollapsibleSection
      className="lineup-editor"
      id="lineup-editor"
      subtitle="拖曳一軍野手到 slot，或拖曳列調整棒次"
      title="先發陣容 / 棒次編輯"
    >
      <div className="lineup-editor-actions">
        <button className="ghost-button compact-button" onClick={() => setDraftLineup(normalizeDraftLineup(team.lineup))} type="button">
          重設為目前陣容
        </button>
        <button className="ghost-button compact-button" onClick={handleAutoBuild} type="button">
          自動產生合法陣容
        </button>
        <button className="primary-button compact-button" disabled={disabled} onClick={handleSave} type="button">
          儲存陣容
        </button>
      </div>
      {disabled ? <p className="lineup-editor-note">比賽播放尚未提交時，暫停修改正式 lineup。</p> : null}
      {message ? <p className="lineup-editor-message">{message}</p> : null}
      {validationErrors.length > 0 ? (
        <ul className="lineup-error-list">
          {validationErrors.slice(0, 4).map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      ) : (
        <p className="lineup-valid-message">目前草稿可儲存。</p>
      )}
      <div className="lineup-editor-grid">
        <div className="lineup-player-pool">
          <h3>一軍野手池（{majorBatters.length}人）</h3>
          <div className="lineup-player-list">
            {majorBatters.map((player) => {
              const isUsed = usedPlayerIds.has(player.id);

              return (
                <div
                  className={`lineup-player-card${isUsed ? " used-lineup-player" : ""}`}
                  draggable={!disabled}
                  key={player.id}
                  onDragStart={(event) => {
                    event.dataTransfer.setData("text/plain", encodeDragPayload({ type: "player", playerId: player.id }));
                  }}
                >
                  <strong>{player.name}</strong>
                  <span>{player.position}</span>
                  <small>
                    打 {player.contact} / 長 {player.power} / 選 {player.eye} / 速 {player.speed} / 守 {player.defense}
                  </small>
                  {isUsed ? <em>已在打線</em> : null}
                </div>
              );
            })}
          </div>
        </div>
        <div className="lineup-draft-panel">
          <h3>打線草稿</h3>
          <div className="lineup-row-list">
            {draftLineup.map((entry, index) => {
              const player = team.players.find((candidate) => candidate.id === entry.playerId);
              const rowErrors = validateLineupRow(team, entry, draftLineup);

              return (
                <div
                  className={`lineup-row${rowErrors.length > 0 ? " invalid-lineup-row" : ""}`}
                  key={`${entry.slot}-${index}`}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => {
                    event.preventDefault();
                    handleDrop(index, event.dataTransfer.getData("text/plain"));
                  }}
                >
                  <span
                    className="lineup-row-drag-handle"
                    draggable={!disabled}
                    onDragStart={(event) => {
                      event.dataTransfer.setData("text/plain", encodeDragPayload({ type: "row", sourceIndex: index }));
                    }}
                    title="拖曳調整棒次"
                  >
                    ⇅
                  </span>
                  <strong>{index + 1}棒</strong>
                  <span className="lineup-slot-badge">{entry.slot}</span>
                  <span
                    className="lineup-assigned-player"
                    draggable={Boolean(player) && !disabled}
                    onDragStart={(event) => {
                      if (!player) return;
                      event.dataTransfer.setData(
                        "text/plain",
                        encodeDragPayload({ type: "player", playerId: player.id, sourceIndex: index }),
                      );
                    }}
                  >
                    {player ? `${player.name}（${player.position}）` : "尚未指定球員"}
                  </span>
                  <span className="lineup-row-status">{rowErrors[0] ?? "OK"}</span>
                  <div className="lineup-row-actions">
                    <button
                      className="ghost-button compact-button"
                      disabled={index === 0}
                      onClick={() => handleRowMove(index, index - 1)}
                      type="button"
                    >
                      上移
                    </button>
                    <button
                      className="ghost-button compact-button"
                      disabled={index === draftLineup.length - 1}
                      onClick={() => handleRowMove(index, index + 1)}
                      type="button"
                    >
                      下移
                    </button>
                    <button className="ghost-button compact-button" onClick={() => handleRemovePlayer(index)} type="button">
                      移除
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </CollapsibleSection>
  );
}

function normalizeDraftLineup(lineup: LineupEntry[]): LineupEntry[] {
  const existingSlots = new Set(lineup.map((entry) => entry.slot));
  return [
    ...lineup.map((entry) => ({ ...entry })),
    ...slotOrder
      .filter((slot) => !existingSlots.has(slot))
      .map((slot) => ({
        slot,
        playerId: "",
      })),
  ].slice(0, 9);
}

function validateDraftLineup(team: Team, lineup: LineupEntry[]): string[] {
  const errors: string[] = [];

  if (lineup.length !== 9) {
    errors.push("打線必須剛好 9 人");
  }

  const slotSet = new Set<LineupSlot>();
  const playerIdSet = new Set<string>();

  for (const slot of slotOrder) {
    if (!lineup.some((entry) => entry.slot === slot)) {
      errors.push(`缺少 ${slot} slot`);
    }
  }

  for (const entry of lineup) {
    if (slotSet.has(entry.slot)) {
      errors.push(`${entry.slot} slot 不可重複`);
    }

    slotSet.add(entry.slot);

    if (!entry.playerId) {
      errors.push(`${entry.slot} slot 尚未指定球員`);
      continue;
    }

    if (playerIdSet.has(entry.playerId)) {
      errors.push("同一球員不能重複出現在多個 slot");
    }

    playerIdSet.add(entry.playerId);
    errors.push(...validateLineupRow(team, entry, lineup));
  }

  return [...new Set(errors)];
}

function validateLineupRow(team: Team, entry: LineupEntry, lineup: LineupEntry[]): string[] {
  const errors: string[] = [];
  const player = team.players.find((candidate) => candidate.id === entry.playerId);

  if (!entry.playerId) {
    return ["未指定"];
  }

  if (!player) {
    return ["找不到球員"];
  }

  if (lineup.filter((candidate) => candidate.playerId === entry.playerId).length > 1) {
    errors.push("重複");
  }

  if (player.rosterStatus !== "major") {
    errors.push("非一軍");
  }

  if (player.role !== "batter") {
    errors.push("投手不可進打線");
  }

  if (entry.slot !== "DH" && !isPositionCompatibleWithSlot(player.position as FieldingPosition, entry.slot)) {
    errors.push(`此球員不可擔任 ${entry.slot}`);
  }

  return errors;
}

function moveRow(lineup: LineupEntry[], sourceIndex: number, targetIndex: number): LineupEntry[] {
  const nextLineup = lineup.map((entry) => ({ ...entry }));
  const [movedEntry] = nextLineup.splice(sourceIndex, 1);
  nextLineup.splice(targetIndex, 0, movedEntry);
  return nextLineup;
}

function encodeDragPayload(payload: DragPayload): string {
  return JSON.stringify(payload);
}

function parseDragPayload(rawPayload: string): DragPayload | null {
  try {
    const payload = JSON.parse(rawPayload) as DragPayload;

    if (payload.type === "row" && typeof payload.sourceIndex === "number") {
      return payload;
    }

    if (payload.type === "player" && typeof payload.playerId === "string") {
      return payload;
    }

    return null;
  } catch {
    return null;
  }
}
