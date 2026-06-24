import React, { useEffect, useState } from "react";
import { useWebSocket } from "@/hooks/use-websocket";
import { getGroupStandings } from "@/lib/tournament-logic";
import type { TournamentState, Category } from "@workspace/api-client-react";

function useClock() {
  const [time, setTime] = useState(new Date().toLocaleTimeString());
  useEffect(() => {
    const id = setInterval(() => setTime(new Date().toLocaleTimeString()), 1000);
    return () => clearInterval(id);
  }, []);
  return time;
}

function LiveMatchCard({ match, state }: { match: TournamentState["categories"][0]["matches"][0]; state: TournamentState }) {
  const tA = state.teams.find((t) => t.id === match.teamA);
  const tB = state.teams.find((t) => t.id === match.teamB);
  if (!tA || !tB) return null;

  const leadingA = match.scoreA > match.scoreB;
  const leadingB = match.scoreB > match.scoreA;
  const label = match.round
    ? (match.round === "QF" ? "Quarter Final" : match.round === "SF" ? "Semi Final" : match.round === "F" ? "Final" : "3rd Place")
    : match.group != null
    ? `Group ${String.fromCharCode(65 + match.group)}`
    : "";

  return (
    <div className="bg-white/5 border border-white/10 rounded-2xl p-6 flex flex-col gap-4">
      <div className="text-xs font-black uppercase tracking-widest text-[#b8e01a] opacity-80">{label}</div>
      <div className="flex items-center gap-4">
        {/* Team A */}
        <div className={`flex-1 text-center rounded-xl p-4 transition-all ${leadingA ? "bg-[#b8e01a]/20 ring-2 ring-[#b8e01a]" : "bg-white/5"}`}>
          <div className="text-xl font-black uppercase truncate">{tA.name || "TBD"}</div>
          {(tA.p1 || tA.p2) && (
            <div className="text-sm text-white/50 mt-1 truncate">{[tA.p1, tA.p2].filter(Boolean).join(" / ")}</div>
          )}
          <div className={`text-7xl font-black mt-3 tabular-nums ${leadingA ? "text-[#b8e01a]" : "text-white"}`}>
            {match.scoreA}
          </div>
        </div>

        <div className="text-white/20 font-black text-2xl">VS</div>

        {/* Team B */}
        <div className={`flex-1 text-center rounded-xl p-4 transition-all ${leadingB ? "bg-[#b8e01a]/20 ring-2 ring-[#b8e01a]" : "bg-white/5"}`}>
          <div className="text-xl font-black uppercase truncate">{tB.name || "TBD"}</div>
          {(tB.p1 || tB.p2) && (
            <div className="text-sm text-white/50 mt-1 truncate">{[tB.p1, tB.p2].filter(Boolean).join(" / ")}</div>
          )}
          <div className={`text-7xl font-black mt-3 tabular-nums ${leadingB ? "text-[#b8e01a]" : "text-white"}`}>
            {match.scoreB}
          </div>
        </div>
      </div>
    </div>
  );
}

function StandingsPanel({ state }: { state: TournamentState }) {
  const groupLetters = "ABCDEFGH";

  return (
    <div className="space-y-4">
      {state.categories.map((cat) => {
        const standings = getGroupStandings(cat);
        if (standings.length === 0) return null;
        return (
          <div key={cat.id}>
            <div className="text-xs font-black uppercase tracking-widest text-white/50 mb-2">{cat.label}</div>
            {standings.map((group, gi) => (
              <div key={gi} className="mb-3">
                <div className="text-xs font-black text-[#b8e01a] uppercase mb-1">Group {groupLetters[gi]}</div>
                <div className="bg-white/5 rounded-xl overflow-hidden">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-xs text-white/30 uppercase">
                        <th className="text-left px-3 py-1.5">Team</th>
                        <th className="text-center px-2 py-1.5">W</th>
                        <th className="text-center px-2 py-1.5">+/-</th>
                      </tr>
                    </thead>
                    <tbody>
                      {group.map(({ teamId, wins, pointsFor, pointsAgainst }, pos) => {
                        const t = state.teams.find((x) => x.id === teamId);
                        return (
                          <tr key={teamId} className={`border-t border-white/5 ${pos < 2 ? "text-[#b8e01a]" : "text-white/70"}`}>
                            <td className="px-3 py-1.5">
                              <div className="font-semibold truncate text-xs">{t?.name || "—"}</div>
                            </td>
                            <td className="text-center px-2 py-1.5 font-black text-sm">{wins}</td>
                            <td className="text-center px-2 py-1.5 text-xs">
                              {pointsFor - pointsAgainst >= 0 ? "+" : ""}{pointsFor - pointsAgainst}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}

export function DisplayView() {
  const { state, logos, connected } = useWebSocket();
  const clock = useClock();

  useEffect(() => {
    document.documentElement.classList.add("dark");
    document.body.style.backgroundColor = "#0a1628";
    return () => {
      document.documentElement.classList.remove("dark");
      document.body.style.backgroundColor = "";
    };
  }, []);

  if (!state) {
    return (
      <div className="min-h-screen bg-[#0a1628] flex flex-col items-center justify-center gap-6">
        <img src="/logo.jpeg" alt="Ahmedabad Pickleball Slam" className="h-32 object-contain opacity-80" />
        <div className="text-white font-black text-2xl uppercase tracking-widest">Connecting...</div>
        <div className="w-12 h-12 border-4 border-[#b8e01a] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const allLiveMatches = state.categories.flatMap((c) =>
    c.matches.filter((m) => m.status === "live")
  );

  const hasStandings = state.categories.some((c) => c.groups.length > 0);

  return (
    <div className="min-h-screen bg-[#0a1628] text-white flex flex-col">
      {/* Header */}
      <header className="px-8 py-4 border-b border-white/10 flex items-center justify-between gap-6">
        {/* Left sponsor */}
        <div className="w-40 flex items-center justify-center">
          {logos?.funrun ? (
            <img src={logos.funrun} alt="Sponsor" className="h-16 object-contain" />
          ) : (
            <div className="h-14 w-36 border border-dashed border-white/20 rounded-lg flex items-center justify-center">
              <span className="text-xs text-white/30 font-bold uppercase">Sponsor</span>
            </div>
          )}
        </div>

        {/* Center */}
        <div className="flex-1 flex items-center justify-center gap-5">
          <img src="/logo.jpeg" alt="Ahmedabad Pickleball Slam" className="h-16 object-contain rounded-xl shadow-[0_0_30px_rgba(184,224,26,0.25)]" />
          {(logos as any)?.headerBanner && (
            <img src={(logos as any).headerBanner} alt="Sponsor" className="h-14 object-contain rounded-lg" />
          )}
          <div className="text-center">
            <h1 className="text-3xl font-black uppercase tracking-widest leading-tight">
              Ahmedabad <span className="text-[#b8e01a]">Pickleball</span> Slam
            </h1>
          </div>
          {logos?.picklewars && (
            <img src={logos.picklewars} alt="Logo" className="h-14 object-contain rounded-lg" />
          )}
        </div>

        {/* Right: clock + sponsor */}
        <div className="w-40 flex flex-col items-end gap-2">
          {logos?.always ? (
            <img src={logos.always} alt="Sponsor" className="h-12 object-contain" />
          ) : (
            <div className="h-12 w-32 border border-dashed border-white/20 rounded-lg flex items-center justify-center">
              <span className="text-xs text-white/30 font-bold uppercase">Sponsor</span>
            </div>
          )}
          <div className="text-right">
            <div className="text-xl font-bold tabular-nums font-mono">{clock}</div>
            <div className="flex items-center justify-end gap-1.5 mt-1">
              <div className={`w-2 h-2 rounded-full ${connected ? "bg-[#b8e01a] shadow-[0_0_8px_#b8e01a]" : "bg-red-500"}`} />
              <span className="text-xs text-white/40 uppercase font-bold">{connected ? "Live" : "Offline"}</span>
            </div>
          </div>
        </div>
      </header>

      {/* Main */}
      <main className="flex-1 p-8 flex gap-8 overflow-hidden">
        {/* Live matches — left side */}
        <div className="flex-1 flex flex-col gap-4 min-w-0">
          <div className="flex items-center gap-3">
            <div className="w-1.5 h-6 bg-[#b8e01a] rounded-full" />
            <h2 className="text-lg font-black uppercase tracking-widest text-[#b8e01a]">Live Matches</h2>
            {allLiveMatches.length > 0 && (
              <div className="w-2.5 h-2.5 bg-[#b8e01a] rounded-full animate-pulse shadow-[0_0_8px_#b8e01a]" />
            )}
          </div>

          {allLiveMatches.length === 0 ? (
            <div className="flex-1 rounded-2xl flex flex-col items-center justify-center gap-6 overflow-hidden">
              {(logos as any)?.preBanner ? (
                <img
                  src={(logos as any).preBanner}
                  alt="Event Banner"
                  className="w-full max-h-full object-contain rounded-2xl"
                />
              ) : (
                <div className="border-2 border-dashed border-white/10 rounded-2xl w-full flex-1 flex flex-col items-center justify-center gap-4 text-white/20">
                  <img src="/logo.jpeg" alt="" className="h-24 opacity-20" />
                  <p className="font-black uppercase tracking-widest text-sm">No live matches</p>
                  <p className="text-xs">Waiting for matches to begin...</p>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4 overflow-y-auto">
              {allLiveMatches.map((m) => (
                <LiveMatchCard key={m.id} match={m} state={state} />
              ))}
            </div>
          )}
        </div>

        {/* Standings — right side */}
        {hasStandings && (
          <div className="w-80 flex flex-col gap-4 flex-shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-1.5 h-6 bg-white/40 rounded-full" />
              <h2 className="text-lg font-black uppercase tracking-widest">Standings</h2>
            </div>
            <div className="overflow-y-auto flex-1">
              <StandingsPanel state={state} />
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
