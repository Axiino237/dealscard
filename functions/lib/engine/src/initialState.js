"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createInitialGame = createInitialGame;
function createInitialGame(playerIds, playerNames = []) {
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
//# sourceMappingURL=initialState.js.map