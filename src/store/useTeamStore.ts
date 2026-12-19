import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import {
  DEFAULT_TEAMS,
  generateFunTeamName,
  loadTeams,
  saveTeams,
} from '@/persistence/localPrefs';
import {
  TEAM_COLOR_LIST,
  TOTEM_LIST,
  type Team,
  type TeamColorId,
  type TotemId,
} from '@/types/game';

export const MIN_TEAMS = 2;
export const MAX_TEAMS = 8;

interface TeamStoreState {
  teams: Team[];
  addTeam: (partial?: Partial<Pick<Team, 'name' | 'colorId' | 'totemId'>>) => Team | null;
  updateTeam: (
    id: string,
    patch: Partial<Pick<Team, 'name' | 'colorId' | 'totemId'>>,
  ) => void;
  removeTeam: (id: string) => boolean;
  reorderTeams: (fromIndex: number, toIndex: number) => void;
  setTeams: (teams: Team[]) => void;
  resetTeams: () => void;
}

function reindex(teams: Team[]): Team[] {
  return teams.map((t, index) => ({ ...t, order: index }));
}

function pickNextColor(existing: Team[]): TeamColorId {
  const used = new Set(existing.map((t) => t.colorId));
  return (
    TEAM_COLOR_LIST.find((c) => !used.has(c)) ??
    TEAM_COLOR_LIST[existing.length % TEAM_COLOR_LIST.length]
  );
}

function pickNextTotem(existing: Team[]): TotemId {
  const used = new Set(existing.map((t) => t.totemId));
  return (
    TOTEM_LIST.find((totem) => !used.has(totem)) ??
    TOTEM_LIST[existing.length % TOTEM_LIST.length]
  );
}

let idCounter = 0;
function makeTeamId(): string {
  idCounter += 1;
  return `team-${Date.now()}-${idCounter}-${Math.random().toString(36).slice(2, 6)}`;
}

export const useTeamStore = create<TeamStoreState>()(
  subscribeWithSelector((set, get) => ({
    teams: loadTeams(),

    addTeam: (partial) => {
      const current = get().teams;
      if (current.length >= MAX_TEAMS) {
        return null;
      }
      const name =
        partial?.name?.trim() ||
        generateFunTeamName(current.map((t) => t.name));
      const newTeam: Team = {
        id: makeTeamId(),
        name,
        colorId: partial?.colorId ?? pickNextColor(current),
        totemId: partial?.totemId ?? pickNextTotem(current),
        order: current.length,
      };
      const next = reindex([...current, newTeam]);
      saveTeams(next);
      set({ teams: next });
      return newTeam;
    },

    updateTeam: (id, patch) => {
      set((state) => {
        const next = reindex(
          state.teams.map((t) => {
            if (t.id !== id) return t;
            return {
              ...t,
              name: patch.name !== undefined ? patch.name : t.name,
              colorId: patch.colorId ?? t.colorId,
              totemId: patch.totemId ?? t.totemId,
            };
          }),
        );
        saveTeams(next);
        return { teams: next };
      });
    },

    removeTeam: (id) => {
      const current = get().teams;
      if (current.length <= MIN_TEAMS) {
        return false;
      }
      const filtered = current.filter((t) => t.id !== id);
      if (filtered.length === current.length || filtered.length < MIN_TEAMS) {
        return false;
      }
      const next = reindex(filtered);
      saveTeams(next);
      set({ teams: next });
      return true;
    },

    reorderTeams: (fromIndex, toIndex) => {
      set((state) => {
        const list = [...state.teams];
        if (
          fromIndex < 0 ||
          toIndex < 0 ||
          fromIndex >= list.length ||
          toIndex >= list.length ||
          fromIndex === toIndex
        ) {
          return state;
        }
        const [moved] = list.splice(fromIndex, 1);
        list.splice(toIndex, 0, moved);
        const next = reindex(list);
        saveTeams(next);
        return { teams: next };
      });
    },

    setTeams: (teams) => {
      if (teams.length < MIN_TEAMS) return;
      const next = reindex(teams.slice(0, MAX_TEAMS));
      saveTeams(next);
      set({ teams: next });
    },

    resetTeams: () => {
      const next = reindex(DEFAULT_TEAMS.map((t) => ({ ...t })));
      saveTeams(next);
      set({ teams: next });
    },
  })),
);
