import React, { useState, useRef, useEffect } from "react";
import { useWebSocket } from "@/hooks/use-websocket";
import { usePostState, usePostLogos } from "@workspace/api-client-react";
import type { TournamentState, Team, Category } from "@workspace/api-client-react";
import { PinGate } from "./PinGate";
import {
  generateDraw,
  scoreMatch,
  undoScore,
  isDeuce,
  isMercyRule,
  generateKnockout,
  getGroupStandings,
} from "@/lib/tournament-logic";

const MENS_BASE = 16;
const MENS_MAX = 20;
const MIXED_BASE = 8;
const MIXED_MAX = 10;

function nanoid() {
  return Math.random().toString(36).slice(2, 9);
}

function makeTeam(category: string): Team {
  return { id: `${category}_${nanoid()}`, name: "", p1: "", p2: "", category };
}

function makeDefaultTeams(): Team[] {
  const teams: Team[] = [];
  for (let i = 0; i < MENS_BASE; i++) teams.push(makeTeam("mens"));
  for (let i = 0; i < MIXED_BASE; i++) teams.push(makeTeam("mixed"));
  return teams;
}

// ── Setup Phase ──────────────────────────────────────────────────────────────

function TeamRow({
  team,
  isExtra,
  onUpdate,
  onRemove,
}: {
  team: Team;
  isExtra: boolean;
  onUpdate: (t: Team) => void;
  onRemove: () => void;
}) {
  return (
    <div
      className={`flex gap-2 items-start p-2 rounded-lg ${isExtra ? "bg-amber-50 border border-amber-300" : "bg-white border border-gray-200"}`}
    >
      <div className="flex-1 flex flex-col gap-1">
        {isExtra && (
          <span className="text-xs font-black text-amber-600 uppercase tracking-wider">
            ★ EXTRA
          </span>
        )}
        <input
          type="text"
          placeholder="Team Name"
          value={team.name}
          onChange={(e) => onUpdate({ ...team, name: e.target.value })}
          className="w-full border border-gray-300 rounded px-2 py-1.5 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#b8e01a]"
        />
        <div className="flex gap-1">
          <input
            type="text"
            placeholder="Player 1"
            value={team.p1}
            onChange={(e) => onUpdate({ ...team, p1: e.target.value })}
            className="flex-1 border border-gray-300 rounded px-2 py-1 text-xs text-gray-600 focus:outline-none focus:ring-1 focus:ring-[#b8e01a]"
          />
          <input
            type="text"
            placeholder="Player 2"
            value={team.p2}
            onChange={(e) => onUpdate({ ...team, p2: e.target.value })}
            className="flex-1 border border-gray-300 rounded px-2 py-1 text-xs text-gray-600 focus:outline-none focus:ring-1 focus:ring-[#b8e01a]"
          />
        </div>
      </div>
      {isExtra && (
        <button
          onClick={onRemove}
          className="text-red-500 font-black text-lg leading-none px-1 mt-1"
        >
          ✕
        </button>
      )}
    </div>
  );
}

function TeamSection({
  label,
  categoryId,
  base,
  max,
  teams,
  onTeamsChange,
}: {
  label: string;
  categoryId: string;
  base: number;
  max: number;
  teams: Team[];
  onTeamsChange: (ts: Team[]) => void;
}) {
  const hasGroupOf5 = teams.length > base;

  const updateTeam = (idx: number, t: Team) => {
    const next = [...teams];
    next[idx] = t;
    onTeamsChange(next);
  };
  const removeTeam = (idx: number) => {
    onTeamsChange(teams.filter((_, i) => i !== idx));
  };
  const addTeam = () => {
    if (teams.length < max) onTeamsChange([...teams, makeTeam(categoryId)]);
  };

  return (
    <div className="bg-gray-50 rounded-xl border border-gray-200 overflow-hidden">
      <div className="bg-[#0a1628] text-white px-4 py-2 flex justify-between items-center">
        <span className="font-black uppercase tracking-widest text-sm">{label}</span>
        <span className="text-xs text-[#b8e01a] font-bold">
          {teams.length}/{max}
        </span>
      </div>

      {hasGroupOf5 && (
        <div className="bg-amber-100 border-b border-amber-300 px-4 py-2 text-xs text-amber-800 font-semibold">
          Warning: Adding extra teams creates a group of 5 (10 matches, 4 per team instead of 3).
        </div>
      )}

      <div className="p-3 space-y-2">
        {teams.map((t, i) => (
          <TeamRow
            key={t.id}
            team={t}
            isExtra={i >= base}
            onUpdate={(u) => updateTeam(i, u)}
            onRemove={() => removeTeam(i)}
          />
        ))}
      </div>

      <div className="px-3 pb-3">
        <button
          onClick={addTeam}
          disabled={teams.length >= max}
          className="w-full border-2 border-dashed border-[#b8e01a] text-[#0a1628] font-black text-sm uppercase py-2 rounded-lg disabled:opacity-40 hover:bg-[#b8e01a]/10 transition-colors"
        >
          + Add Team
        </button>
      </div>
    </div>
  );
}

function LogoSlot({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string | null;
  onChange: (b64: string | null) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => onChange(reader.result as string);
    reader.readAsDataURL(file);
  };
  return (
    <div className="flex flex-col items-center gap-1">
      <button
        onClick={() => fileRef.current?.click()}
        className="w-20 h-20 border-2 border-dashed border-gray-300 rounded-lg overflow-hidden flex items-center justify-center hover:border-[#b8e01a] transition-colors"
      >
        {value ? (
          <img src={value} alt={label} className="w-full h-full object-contain" />
        ) : (
          <span className="text-xs text-gray-400 text-center leading-tight px-1">Upload Logo</span>
        )}
      </button>
      <span className="text-xs text-gray-500 font-semibold text-center">{label}</span>
      {value && (
        <button onClick={() => onChange(null)} className="text-xs text-red-400 underline">
          Remove
        </button>
      )}
      <input type="file" accept="image/*" ref={fileRef} onChange={handleFile} className="hidden" />
    </div>
  );
}

// ── Live Phase Sub-views ──────────────────────────────────────────────────────

function MatchCard({
  match,
  state,
  onScore,
  onUndo,
  canScore = true,
}: {
  match: TournamentState["categories"][0]["matches"][0];
  state: TournamentState;
  onScore: (id: string, teamA: boolean) => void;
  onUndo: (id: string) => void;
  canScore?: boolean;
}) {
  const m = match;
  const tA = state.teams.find((t) => t.id === m.teamA);
  const tB = state.teams.find((t) => t.id === m.teamB);
  if (!tA || !tB) return null;

  const deuce = isDeuce(m.scoreA, m.scoreB);
  const mercy = isMercyRule(m.scoreA, m.scoreB);
  const leading = m.scoreA > m.scoreB ? "A" : m.scoreB > m.scoreA ? "B" : null;

  const roundLabel =
    m.round ||
    (m.group != null
      ? `Group ${String.fromCharCode(65 + m.group)}`
      : "");

  const statusColor =
    m.status === "live"
      ? "border-[#b8e01a]"
      : m.status === "done"
        ? "border-gray-300"
        : "border-blue-300";

  return (
    <div className={`bg-white rounded-xl shadow-sm border-l-4 ${statusColor} p-4`}>
      <div className="flex justify-between text-xs font-bold text-gray-400 uppercase mb-3">
        <span>{roundLabel}</span>
        <span
          className={
            m.status === "live"
              ? "text-[#b8e01a] animate-pulse"
              : m.status === "done"
                ? "text-gray-400"
                : "text-blue-400"
          }
        >
          {m.status}
        </span>
      </div>

      {(deuce || mercy) && m.status === "live" && (
        <div
          className={`text-center text-xs font-black uppercase py-1 px-2 rounded mb-3 ${
            mercy ? "bg-red-100 text-red-700" : "bg-orange-100 text-orange-700"
          }`}
        >
          {mercy ? "Mercy Rule — Match Over!" : "Deuce — Must Lead by 2"}
        </div>
      )}

      <div className="flex items-stretch gap-3">
        {/* Team A */}
        <div className={`flex-1 text-center rounded-lg p-2 ${leading === "A" ? "bg-[#b8e01a]/20" : ""}`}>
          <div className="font-black text-sm leading-tight">{tA.name}</div>
          {(tA.p1 || tA.p2) && (
            <div className="text-xs text-gray-400 mt-0.5 truncate">
              {[tA.p1, tA.p2].filter(Boolean).join(" / ")}
            </div>
          )}
          <button
            onClick={() => onScore(m.id, true)}
            disabled={m.status === "done" || !canScore}
            className={`w-full mt-2 py-4 rounded-lg text-3xl font-black transition-all active:scale-95 disabled:opacity-50 ${
              leading === "A"
                ? "bg-[#0a1628] text-[#b8e01a]"
                : "bg-[#0a1628] text-white"
            }`}
          >
            {m.scoreA}
          </button>
        </div>

        <div className="flex flex-col items-center justify-center gap-1 text-gray-300 font-black">
          <span className="text-xs">VS</span>
        </div>

        {/* Team B */}
        <div className={`flex-1 text-center rounded-lg p-2 ${leading === "B" ? "bg-[#b8e01a]/20" : ""}`}>
          <div className="font-black text-sm leading-tight">{tB.name}</div>
          {(tB.p1 || tB.p2) && (
            <div className="text-xs text-gray-400 mt-0.5 truncate">
              {[tB.p1, tB.p2].filter(Boolean).join(" / ")}
            </div>
          )}
          <button
            onClick={() => onScore(m.id, false)}
            disabled={m.status === "done" || !canScore}
            className={`w-full mt-2 py-4 rounded-lg text-3xl font-black transition-all active:scale-95 disabled:opacity-50 ${
              leading === "B"
                ? "bg-[#0a1628] text-[#b8e01a]"
                : "bg-[#0a1628] text-white"
            }`}
          >
            {m.scoreB}
          </button>
        </div>
      </div>

      {m.status !== "upcoming" && (
        <div className="mt-3 flex justify-end">
          <button
            onClick={() => onUndo(m.id)}
            disabled={m.history.length === 0 || !canScore}
            className="text-xs text-gray-400 underline font-semibold uppercase disabled:opacity-30"
          >
            Undo Last Point
          </button>
        </div>
      )}
    </div>
  );
}

function GroupsView({ cat, state }: { cat: Category; state: TournamentState }) {
  const groupLetters = "ABCDEFGH";
  return (
    <div className="space-y-4">
      {cat.groups.map((group, gi) => (
        <div key={gi} className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="bg-[#0a1628] text-[#b8e01a] font-black uppercase text-sm px-4 py-2">
            Group {groupLetters[gi]}
          </div>
          <div className="divide-y divide-gray-100">
            {group.map((tid) => {
              const t = state.teams.find((x) => x.id === tid);
              if (!t) return null;
              return (
                <div key={tid} className="px-4 py-2">
                  <div className="font-semibold text-sm">{t.name || "(unnamed)"}</div>
                  {(t.p1 || t.p2) && (
                    <div className="text-xs text-gray-400">
                      {[t.p1, t.p2].filter(Boolean).join(" / ")}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function StandingsView({ cat, state }: { cat: Category; state: TournamentState }) {
  const standings = getGroupStandings(cat);
  const groupLetters = "ABCDEFGH";

  return (
    <div className="space-y-4">
      {standings.map((group, gi) => (
        <div key={gi} className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="bg-[#0a1628] text-[#b8e01a] font-black uppercase text-sm px-4 py-2">
            Group {groupLetters[gi]}
          </div>
          <table className="w-full text-sm">
            <thead className="bg-gray-50">
              <tr className="text-xs text-gray-500 uppercase">
                <th className="text-left px-4 py-2">Team</th>
                <th className="text-center px-2 py-2">W</th>
                <th className="text-center px-2 py-2">+/-</th>
                <th className="text-center px-2 py-2">PF</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {group.map(({ teamId, wins, pointsFor, pointsAgainst }, pos) => {
                const t = state.teams.find((x) => x.id === teamId);
                return (
                  <tr
                    key={teamId}
                    className={pos < 2 ? "bg-[#b8e01a]/10" : ""}
                  >
                    <td className="px-4 py-2">
                      <div className="flex items-center gap-2">
                        {pos < 2 && (
                          <span className="w-4 h-4 rounded-full bg-[#0a1628] text-[#b8e01a] text-xs font-black flex items-center justify-center">
                            {pos + 1}
                          </span>
                        )}
                        <div>
                          <div className="font-semibold">{t?.name || "(unnamed)"}</div>
                          {(t?.p1 || t?.p2) && (
                            <div className="text-xs text-gray-400">
                              {[t.p1, t.p2].filter(Boolean).join(" / ")}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="text-center px-2 py-2 font-black">{wins}</td>
                    <td className="text-center px-2 py-2 font-semibold text-gray-600">
                      {pointsFor - pointsAgainst >= 0 ? "+" : ""}
                      {pointsFor - pointsAgainst}
                    </td>
                    <td className="text-center px-2 py-2 text-gray-500">{pointsFor}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  );
}

function KnockoutView({
  cat,
  state,
  onGenerate,
  onScore,
  onUndo,
  canScore = true,
}: {
  cat: Category;
  state: TournamentState;
  onGenerate: () => void;
  onScore: (id: string, teamA: boolean) => void;
  onUndo: (id: string) => void;
  canScore?: boolean;
}) {
  const koMatches = cat.matches.filter((m) => !m.group && m.group !== 0 && m.round);
  const rounds = ["QF", "SF", "F", "3rd"];

  if (!cat.knockoutGenerated) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 p-6 text-center space-y-4">
        <p className="text-gray-500 text-sm">
          Complete the group stage, then generate the knockout bracket.
        </p>
        <button
          onClick={onGenerate}
          className="bg-[#b8e01a] text-[#0a1628] font-black uppercase px-6 py-3 rounded-lg hover:bg-[#a0c914] transition-colors"
        >
          Generate Knockout Bracket
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {rounds
        .filter((r) => koMatches.some((m) => m.round === r))
        .map((round) => (
          <div key={round}>
            <h3 className="font-black text-xs uppercase tracking-widest text-gray-400 mb-2">
              {round === "QF"
                ? "Quarter Finals"
                : round === "SF"
                  ? "Semi Finals"
                  : round === "F"
                    ? "Final"
                    : "3rd Place"}
            </h3>
            <div className="space-y-3">
              {koMatches
                .filter((m) => m.round === round)
                .map((m) => (
                  <MatchCard
                    key={m.id}
                    match={m as any}
                    state={state}
                    onScore={onScore}
                    onUndo={onUndo}
                    canScore={canScore}
                  />
                ))}
            </div>
          </div>
        ))}
    </div>
  );
}

function HistoryView({ cat, state }: { cat: Category; state: TournamentState }) {
  const matchesWithHistory = cat.matches.filter((m) => m.history.length > 0 || m.status !== "upcoming");

  if (matchesWithHistory.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 p-8 text-center text-gray-400">
        <p className="font-semibold">No match history yet</p>
        <p className="text-xs mt-1">History will appear as matches are scored.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {matchesWithHistory.map((m) => {
        const tA = state.teams.find((t) => t.id === m.teamA);
        const tB = state.teams.find((t) => t.id === m.teamB);
        if (!tA || !tB) return null;
        return (
          <div key={m.id} className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <div className="bg-gray-50 px-4 py-2 flex justify-between text-xs font-bold text-gray-500 uppercase">
              <span>
                {tA.name} vs {tB.name}
              </span>
              <span>{m.status}</span>
            </div>
            <div className="px-4 py-2 space-y-1">
              {m.history.map((entry, idx) => (
                <div key={idx} className="flex gap-2 text-xs text-gray-600">
                  <span className="text-gray-400 w-4">{idx + 1}.</span>
                  <span>
                    {tA.name}: {entry[0]} — {tB.name}: {entry[1]}
                  </span>
                </div>
              ))}
              <div className="flex gap-2 text-xs font-black text-[#0a1628]">
                <span className="text-gray-400 w-4">→</span>
                <span>
                  Final: {m.scoreA} — {m.scoreB}
                </span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ── Main AdminView ────────────────────────────────────────────────────────────

export function AdminView() {
  const { state, logos, connected, setStateLocally } = useWebSocket();
  const postState = usePostState();
  const postLogos = usePostLogos();

  // Local editable teams (only during setup)
  const [localTeams, setLocalTeams] = useState<Team[] | null>(null);
  const [localLogos, setLocalLogos] = useState<{
    funrun: string | null;
    picklewars: string | null;
    always: string | null;
    pin?: string | null;
  } | null>(null);

  // PIN: setup-phase input
  const [pinInput, setPinInput] = useState("");

  // PIN gate: whether this device has been unlocked this session
  const [pinUnlocked, setPinUnlocked] = useState<boolean>(() => {
    return !!sessionStorage.getItem("scorer_pin");
  });
  // view-only: user explicitly opted out of PIN entry
  const [viewOnly, setViewOnly] = useState(false);

  const [activeDivision, setActiveDivision] = useState("mens");
  const [activeSubTab, setActiveSubTab] = useState<Record<string, string>>({
    mens: "matches",
    mixed: "matches",
  });

  // Validate previously stored sessionStorage PIN against the actual PIN
  useEffect(() => {
    const storedPin = sessionStorage.getItem("scorer_pin");
    const actualPin = (logos as any)?.pin as string | null | undefined;
    if (storedPin && actualPin && storedPin !== actualPin) {
      sessionStorage.removeItem("scorer_pin");
      setPinUnlocked(false);
    }
  }, [logos]);

  if (!state) {
    return (
      <div className="min-h-screen bg-[#0a1628] flex items-center justify-center">
        <div className="text-center text-white">
          <div className="w-16 h-16 border-4 border-[#b8e01a] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="font-bold uppercase tracking-widest text-[#b8e01a]">Connecting...</p>
        </div>
      </div>
    );
  }

  // PIN gate — check if a PIN is required and not yet unlocked
  const actualPin = (logos as any)?.pin as string | null | undefined;
  const pinRequired = !!actualPin;
  if (pinRequired && !pinUnlocked && !viewOnly) {
    return (
      <PinGate
        expectedPin={actualPin!}
        onUnlocked={() => setPinUnlocked(true)}
        onViewOnly={() => setViewOnly(true)}
      />
    );
  }

  // Initialize local teams from state if not yet set
  const teams =
    localTeams ??
    (state.teams.length > 0 ? state.teams : makeDefaultTeams());

  const currentLogos = localLogos ?? logos;

  const mensTeams = teams.filter((t) => t.category === "mens");
  const mixedTeams = teams.filter((t) => t.category === "mixed");

  const setMensTeams = (ts: Team[]) =>
    setLocalTeams([...ts, ...mixedTeams]);
  const setMixedTeams = (ts: Team[]) =>
    setLocalTeams([...mensTeams, ...ts]);

  const handleGenerateDraw = () => {
    const stateWithTeams: TournamentState = {
      ...state,
      teams,
    };
    const nextState = generateDraw(stateWithTeams);
    // Save PIN (if set) before transitioning to live phase
    const pinToSave = pinInput.trim().length === 4 ? pinInput.trim() : null;
    const logosWithPin = {
      ...(currentLogos ?? { funrun: null, picklewars: null, always: null }),
      pin: pinToSave,
    };
    if (pinToSave) {
      postLogos.mutate({ data: logosWithPin });
      sessionStorage.setItem("scorer_pin", pinToSave);
      setPinUnlocked(true);
    }
    postState.mutate({ data: nextState });
    setLocalTeams(null);
  };

  const handleScore = (matchId: string, teamA: boolean) => {
    const nextState = scoreMatch(state, matchId, teamA);
    setStateLocally(nextState);
    postState.mutate({ data: nextState });
  };

  const handleUndo = (matchId: string) => {
    const nextState = undoScore(state, matchId);
    setStateLocally(nextState);
    postState.mutate({ data: nextState });
  };

  const handleGenerateKnockout = (catId: string) => {
    const nextState = generateKnockout(state, catId);
    postState.mutate({ data: nextState });
  };

  const handleLogoChange = (
    slot: "funrun" | "picklewars" | "always",
    val: string | null,
  ) => {
    const base = currentLogos ?? { funrun: null, picklewars: null, always: null };
    const next = { ...base, [slot]: val };
    setLocalLogos(next);
    postLogos.mutate({ data: next });
  };

  // Only available in admin (scorer) mode
  const canScore = !viewOnly;

  const handleResetTournament = () => {
    if (window.confirm("Reset the entire tournament? All data will be cleared.")) {
      setLocalTeams(null);
      setLocalLogos(null);
      const emptyState: TournamentState = {
        setup: false,
        teams: [],
        categories: state.categories.map((c) => ({
          ...c,
          groups: [],
          matches: [],
          knockoutGenerated: false,
        })),
      };
      postState.mutate({ data: emptyState });
    }
  };

  const setSubTab = (divId: string, tab: string) =>
    setActiveSubTab((prev) => ({ ...prev, [divId]: tab }));

  return (
    <div className="min-h-screen bg-gray-50 text-slate-900 pb-24">
      {/* Header */}
      <header className="bg-[#0a1628] text-white px-4 py-3 flex items-center justify-between sticky top-0 z-20 shadow-lg">
        <div className="flex items-center gap-3">
          <img
            src="/logo.jpeg"
            alt="Ahmedabad Pickleball Slam"
            className="h-10 w-10 object-contain rounded-lg"
          />
          <div>
            <div className="font-black text-sm uppercase tracking-wider leading-tight">
              Admin <span className="text-[#b8e01a]">Scorer</span>
            </div>
            <div className="text-xs text-gray-400 uppercase tracking-wide">
              Ahmedabad Pickleball Slam
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {viewOnly && (
            <span className="text-xs font-black text-amber-400 uppercase tracking-wider bg-amber-400/10 px-2 py-1 rounded-full">
              View Only
            </span>
          )}
          {state.setup && canScore && (
            <button
              onClick={handleResetTournament}
              className="text-xs text-red-400 underline font-semibold"
            >
              Reset
            </button>
          )}
          <div className="flex items-center gap-1.5">
            <div
              className={`w-2.5 h-2.5 rounded-full ${connected ? "bg-[#b8e01a]" : "bg-red-500"} shadow-sm`}
            />
            <span className="text-xs uppercase font-bold text-gray-400">
              {connected ? "Live" : "Offline"}
            </span>
          </div>
        </div>
      </header>

      <main className="p-4 max-w-lg mx-auto space-y-6">
        {/* ── SETUP PHASE ── */}
        {!state.setup ? (
          <>
            <h2 className="text-xl font-black uppercase tracking-tight text-[#0a1628]">
              Tournament Setup
            </h2>

            <TeamSection
              label="Men's Doubles"
              categoryId="mens"
              base={MENS_BASE}
              max={MENS_MAX}
              teams={mensTeams}
              onTeamsChange={setMensTeams}
            />

            <TeamSection
              label="Mixed Doubles"
              categoryId="mixed"
              base={MIXED_BASE}
              max={MIXED_MAX}
              teams={mixedTeams}
              onTeamsChange={setMixedTeams}
            />

            {/* Sponsor Logos */}
            <div className="bg-white rounded-xl border border-gray-200 p-4">
              <h3 className="font-black uppercase text-xs tracking-widest text-gray-500 mb-3">
                Sponsor Logos
              </h3>
              <div className="flex justify-around">
                <LogoSlot
                  label="Left Sponsor"
                  value={currentLogos?.funrun ?? null}
                  onChange={(v) => handleLogoChange("funrun", v)}
                />
                <LogoSlot
                  label="Center"
                  value={currentLogos?.picklewars ?? null}
                  onChange={(v) => handleLogoChange("picklewars", v)}
                />
                <LogoSlot
                  label="Right Sponsor"
                  value={currentLogos?.always ?? null}
                  onChange={(v) => handleLogoChange("always", v)}
                />
              </div>
            </div>

            {/* Scorer PIN */}
            <div className="bg-white rounded-xl border border-gray-200 p-4">
              <h3 className="font-black uppercase text-xs tracking-widest text-gray-500 mb-1">
                Scorer PIN (optional)
              </h3>
              <p className="text-xs text-gray-400 mb-3">
                Set a 4-digit PIN so only scorers can change scores. Leave blank for open access.
              </p>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={4}
                placeholder="e.g. 1234"
                value={pinInput}
                onChange={(e) => {
                  const v = e.target.value.replace(/\D/g, "").slice(0, 4);
                  setPinInput(v);
                }}
                className="w-full border-2 border-gray-200 rounded-lg px-4 py-3 text-2xl font-black text-center tracking-[0.5em] focus:outline-none focus:border-[#b8e01a] transition-colors"
              />
              {pinInput.length > 0 && pinInput.length < 4 && (
                <p className="text-xs text-amber-500 mt-1 font-semibold">PIN must be exactly 4 digits</p>
              )}
              {pinInput.length === 4 && (
                <p className="text-xs text-green-600 mt-1 font-semibold">✓ PIN will be set to {pinInput}</p>
              )}
            </div>

            {/* Generate Draw */}
            <button
              onClick={handleGenerateDraw}
              disabled={postState.isPending || (pinInput.length > 0 && pinInput.length < 4)}
              className="w-full bg-[#b8e01a] text-[#0a1628] font-black uppercase tracking-widest py-5 rounded-xl text-lg shadow-lg hover:bg-[#a0c914] active:scale-[0.98] transition-all disabled:opacity-60"
            >
              {postState.isPending ? "Generating..." : "Generate Draw"}
            </button>
          </>
        ) : (
          /* ── LIVE PHASE ── */
          <>
            {/* Division Tabs */}
            <div className="flex gap-2 bg-gray-200 p-1 rounded-xl">
              {state.categories.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setActiveDivision(c.id)}
                  className={`flex-1 py-2.5 font-black uppercase text-xs tracking-wider rounded-lg transition-all ${
                    activeDivision === c.id
                      ? "bg-[#0a1628] text-[#b8e01a] shadow"
                      : "text-gray-500 hover:text-gray-700"
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>

            {state.categories
              .filter((c) => c.id === activeDivision)
              .map((cat) => {
                const subTab = activeSubTab[cat.id] ?? "matches";
                const groupMatches = cat.matches.filter(
                  (m) => m.group != null,
                );
                const liveMatches = groupMatches.filter(
                  (m) => m.status === "live",
                );
                const upcomingMatches = groupMatches.filter(
                  (m) => m.status === "upcoming",
                );
                const doneMatches = groupMatches.filter(
                  (m) => m.status === "done",
                );

                return (
                  <div key={cat.id} className="space-y-4">
                    {/* Sub-tabs */}
                    <div className="flex gap-1 overflow-x-auto pb-1">
                      {["matches", "groups", "standings", "knockout", "history"].map((tab) => (
                        <button
                          key={tab}
                          onClick={() => setSubTab(cat.id, tab)}
                          className={`flex-shrink-0 px-4 py-1.5 rounded-full text-xs font-black uppercase tracking-wider transition-all ${
                            subTab === tab
                              ? "bg-[#b8e01a] text-[#0a1628]"
                              : "bg-gray-200 text-gray-500 hover:bg-gray-300"
                          }`}
                        >
                          {tab}
                        </button>
                      ))}
                    </div>

                    {/* Matches Tab */}
                    {subTab === "matches" && (
                      <div className="space-y-6">
                        {liveMatches.length > 0 && (
                          <div>
                            <h3 className="text-xs font-black uppercase tracking-widest text-[#b8e01a] bg-[#0a1628] rounded-full px-3 py-1 inline-block mb-2">
                              Live
                            </h3>
                            <div className="space-y-3">
                              {liveMatches.map((m) => (
                                <MatchCard
                                  key={m.id}
                                  match={m as any}
                                  state={state}
                                  onScore={handleScore}
                                  onUndo={handleUndo}
                                  canScore={canScore}
                                />
                              ))}
                            </div>
                          </div>
                        )}
                        {upcomingMatches.length > 0 && (
                          <div>
                            <h3 className="text-xs font-black uppercase tracking-widest text-gray-400 mb-2">
                              Upcoming
                            </h3>
                            <div className="space-y-3">
                              {upcomingMatches.map((m) => (
                                <MatchCard
                                  key={m.id}
                                  match={m as any}
                                  state={state}
                                  onScore={handleScore}
                                  onUndo={handleUndo}
                                  canScore={canScore}
                                />
                              ))}
                            </div>
                          </div>
                        )}
                        {doneMatches.length > 0 && (
                          <div>
                            <h3 className="text-xs font-black uppercase tracking-widest text-gray-400 mb-2">
                              Completed
                            </h3>
                            <div className="space-y-3">
                              {doneMatches.map((m) => (
                                <MatchCard
                                  key={m.id}
                                  match={m as any}
                                  state={state}
                                  onScore={handleScore}
                                  onUndo={handleUndo}
                                  canScore={canScore}
                                />
                              ))}
                            </div>
                          </div>
                        )}
                        {cat.matches.length === 0 && (
                          <div className="bg-white rounded-xl border border-gray-200 p-8 text-center text-gray-400 text-sm">
                            No matches yet. Generate the draw first.
                          </div>
                        )}
                      </div>
                    )}

                    {/* Groups Tab */}
                    {subTab === "groups" && (
                      <GroupsView cat={cat} state={state} />
                    )}

                    {/* Standings Tab */}
                    {subTab === "standings" && (
                      <StandingsView cat={cat} state={state} />
                    )}

                    {/* Knockout Tab */}
                    {subTab === "knockout" && (
                      <KnockoutView
                        cat={cat}
                        state={state}
                        onGenerate={() => handleGenerateKnockout(cat.id)}
                        onScore={handleScore}
                        onUndo={handleUndo}
                        canScore={canScore}
                      />
                    )}

                    {/* History Tab */}
                    {subTab === "history" && (
                      <HistoryView cat={cat} state={state} />
                    )}
                  </div>
                );
              })}
          </>
        )}
      </main>
    </div>
  );
}
