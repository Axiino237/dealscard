import { GameState } from './types';

export function createInitialGame(playerIds: string[], playerNames: string[] = []): GameState {
    return {
        version: 1,
        currentTurnIndex: 0,
        actionsPlayedThisTurn: 0,
        players: playerIds.map((id, index) => ({
            id: id,
            name: playerNames[index] || `Player ${index + 1}`,
            hand: [],
            bank: [],
            properties: {},
            completedSets: 0
        })),
        pendingAction: undefined,
        winner: undefined
    };
}
