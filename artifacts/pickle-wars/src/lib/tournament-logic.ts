import type { TournamentState, Match, Team, Category } from "@workspace/api-client-react";
import { MatchStatus } from "@workspace/api-client-react";

export function isMercyRule(_a: number, _b: number) {
  return false;
}

export function isDeuce(a: number, b: number) {
  return a >= 14 && b >= 14;
}

export function canEndMatch(a: number, b: number) {
  return Math.max(a, b) >= 15 && Math.abs(a - b) >= 2;
}

export function generateDraw(state: TournamentState): TournamentState {
  const newCategories = state.categories.map((cat) => {
    const catTeams = state.teams.filter(t => t.category === cat.id);

    // Use pre-assigned groups if already populated (manual mode), otherwise shuffle
    let groups: string[][];
    if (cat.groups && cat.groups.length > 0 && cat.groups.some(g => g.length > 0)) {
      groups = cat.groups;
    } else {
      const shuffled = [...catTeams].sort(() => Math.random() - 0.5);
      groups = Array.from({ length: cat.numGroups }, () => []);
      shuffled.forEach((team, idx) => {
        groups[idx % cat.numGroups].push(team.id);
      });
    }

    const matches: Match[] = [];
    let matchIdx = 0;
    
    groups.forEach((groupTeams, groupIndex) => {
      for (let i = 0; i < groupTeams.length; i++) {
        for (let j = i + 1; j < groupTeams.length; j++) {
          matches.push({
            id: `grp_${cat.id}_${groupIndex}_${matchIdx++}`,
            teamA: groupTeams[i],
            teamB: groupTeams[j],
            scoreA: 0,
            scoreB: 0,
            status: "upcoming",
            group: groupIndex,
            history: [],
          });
        }
      }
    });

    return { ...cat, groups, matches, knockoutGenerated: false };
  });

  return { ...state, setup: true, categories: newCategories };
}

export function getGroupStandings(cat: Category): { teamId: string; wins: number; pointsFor: number; pointsAgainst: number }[][] {
  const teamStats = new Map<string, { wins: number, pointsFor: number, pointsAgainst: number }>();
  cat.groups.flat().forEach(tid => {
    teamStats.set(tid, { wins: 0, pointsFor: 0, pointsAgainst: 0 });
  });

  cat.matches.filter(m => m.status === "done" && m.group !== null && m.group !== undefined).forEach(m => {
    const sA = teamStats.get(m.teamA);
    const sB = teamStats.get(m.teamB);
    if (sA && sB) {
      sA.pointsFor += m.scoreA;
      sA.pointsAgainst += m.scoreB;
      sB.pointsFor += m.scoreB;
      sB.pointsAgainst += m.scoreA;
      if (m.scoreA > m.scoreB) sA.wins += 1;
      else sB.wins += 1;
    }
  });

  const sortedGroups = cat.groups.map(group => {
    return [...group]
      .sort((a, b) => {
        const stA = teamStats.get(a) ?? { wins: 0, pointsFor: 0, pointsAgainst: 0 };
        const stB = teamStats.get(b) ?? { wins: 0, pointsFor: 0, pointsAgainst: 0 };
        if (stA.wins !== stB.wins) return stB.wins - stA.wins;
        const diffA = stA.pointsFor - stA.pointsAgainst;
        const diffB = stB.pointsFor - stB.pointsAgainst;
        if (diffA !== diffB) return diffB - diffA;
        return stB.pointsFor - stA.pointsFor;
      })
      .map(teamId => ({
        teamId,
        ...(teamStats.get(teamId) ?? { wins: 0, pointsFor: 0, pointsAgainst: 0 }),
      }));
  });

  return sortedGroups;
}

export function generateKnockout(state: TournamentState, categoryId: string): TournamentState {
  const cat = state.categories.find(c => c.id === categoryId);
  if (!cat || cat.knockoutGenerated) return state;

  const sortedGroups = getGroupStandings(cat).map(group => group.map(s => s.teamId));
  const matches = [...cat.matches];
  
  if (cat.numGroups === 4) {
    // Men's: 4 groups -> QF
    const a1 = sortedGroups[0][0]; const a2 = sortedGroups[0][1];
    const b1 = sortedGroups[1][0]; const b2 = sortedGroups[1][1];
    const c1 = sortedGroups[2][0]; const c2 = sortedGroups[2][1];
    const d1 = sortedGroups[3][0]; const d2 = sortedGroups[3][1];

    matches.push({ id: `ko_${categoryId}_qf1`, teamA: a1, teamB: b2, scoreA: 0, scoreB: 0, status: "upcoming", round: "QF", history: [] });
    matches.push({ id: `ko_${categoryId}_qf2`, teamA: c1, teamB: d2, scoreA: 0, scoreB: 0, status: "upcoming", round: "QF", history: [] });
    matches.push({ id: `ko_${categoryId}_qf3`, teamA: b1, teamB: a2, scoreA: 0, scoreB: 0, status: "upcoming", round: "QF", history: [] });
    matches.push({ id: `ko_${categoryId}_qf4`, teamA: d1, teamB: c2, scoreA: 0, scoreB: 0, status: "upcoming", round: "QF", history: [] });

    matches.push({ id: `ko_${categoryId}_sf1`, teamA: "", teamB: "", scoreA: 0, scoreB: 0, status: "upcoming", round: "SF", dependsOn: `ko_${categoryId}_qf1,ko_${categoryId}_qf2`, history: [] });
    matches.push({ id: `ko_${categoryId}_sf2`, teamA: "", teamB: "", scoreA: 0, scoreB: 0, status: "upcoming", round: "SF", dependsOn: `ko_${categoryId}_qf3,ko_${categoryId}_qf4`, history: [] });

    matches.push({ id: `ko_${categoryId}_f`, teamA: "", teamB: "", scoreA: 0, scoreB: 0, status: "upcoming", round: "F", dependsOn: `ko_${categoryId}_sf1,ko_${categoryId}_sf2`, history: [] });
    matches.push({ id: `ko_${categoryId}_3rd`, teamA: "", teamB: "", scoreA: 0, scoreB: 0, status: "upcoming", round: "3rd", dependsOn: `ko_${categoryId}_sf1L,ko_${categoryId}_sf2L`, history: [] });

  } else if (cat.numGroups === 2) {
    // Mixed: 2 groups -> SF
    const a1 = sortedGroups[0][0]; const a2 = sortedGroups[0][1];
    const b1 = sortedGroups[1][0]; const b2 = sortedGroups[1][1];

    matches.push({ id: `ko_${categoryId}_sf1`, teamA: a1, teamB: b2, scoreA: 0, scoreB: 0, status: "upcoming", round: "SF", history: [] });
    matches.push({ id: `ko_${categoryId}_sf2`, teamA: b1, teamB: a2, scoreA: 0, scoreB: 0, status: "upcoming", round: "SF", history: [] });

    matches.push({ id: `ko_${categoryId}_f`, teamA: "", teamB: "", scoreA: 0, scoreB: 0, status: "upcoming", round: "F", dependsOn: `ko_${categoryId}_sf1,ko_${categoryId}_sf2`, history: [] });
    matches.push({ id: `ko_${categoryId}_3rd`, teamA: "", teamB: "", scoreA: 0, scoreB: 0, status: "upcoming", round: "3rd", dependsOn: `ko_${categoryId}_sf1L,ko_${categoryId}_sf2L`, history: [] });
  }

  const newCategories = state.categories.map(c => c.id === categoryId ? { ...c, matches, knockoutGenerated: true } : c);
  return { ...state, categories: newCategories };
}

export function advanceWinners(state: TournamentState): TournamentState {
  const newCategories = state.categories.map(cat => {
    let matches = [...cat.matches];
    matches.forEach(m => {
      if (m.dependsOn) {
        const [dep1, dep2] = m.dependsOn.split(",");
        const resolveTeam = (dep: string) => {
          const isLoser = dep.endsWith("L");
          const targetId = isLoser ? dep.slice(0, -1) : dep;
          const targetMatch = matches.find(x => x.id === targetId);
          if (targetMatch && targetMatch.status === "done") {
            if (targetMatch.scoreA > targetMatch.scoreB) return isLoser ? targetMatch.teamB : targetMatch.teamA;
            else return isLoser ? targetMatch.teamA : targetMatch.teamB;
          }
          return "";
        };
        m.teamA = resolveTeam(dep1) || m.teamA;
        m.teamB = resolveTeam(dep2) || m.teamB;
      }
    });
    return { ...cat, matches };
  });
  return { ...state, categories: newCategories };
}

export function scoreMatch(state: TournamentState, matchId: string, teamA: boolean): TournamentState {
  let modified = false;
  const newCategories = state.categories.map(cat => {
    const matches = cat.matches.map(m => {
      if (m.id === matchId && m.status !== "done") {
        modified = true;
        const newHistory = [...m.history, [m.scoreA, m.scoreB]];
        let sA = m.scoreA;
        let sB = m.scoreB;
        if (teamA) sA++; else sB++;
        
        let status: MatchStatus = m.status;
        if (canEndMatch(sA, sB)) {
          status = MatchStatus.done;
        } else {
          status = MatchStatus.live;
        }
        
        return { ...m, scoreA: sA, scoreB: sB, history: newHistory, status };
      }
      return m;
    });
    return { ...cat, matches };
  });

  let newState = { ...state, categories: newCategories };
  if (modified) {
    newState = advanceWinners(newState);
  }
  return newState;
}

export function undoScore(state: TournamentState, matchId: string): TournamentState {
  const newCategories = state.categories.map(cat => {
    const matches = cat.matches.map(m => {
      if (m.id === matchId && m.history.length > 0) {
        const historyCopy = [...m.history];
        const last = historyCopy.pop()!;
        return { ...m, scoreA: last[0], scoreB: last[1], history: historyCopy, status: MatchStatus.live };
      }
      return m;
    });
    return { ...cat, matches };
  });
  return { ...state, categories: newCategories };
}
