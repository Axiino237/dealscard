export type EngineAction =
    | { type: "PLAY_PROPERTY"; cardId: string; playerId: string; }
    | { type: "PLAY_MONEY"; cardId: string; playerId: string; }
    | { type: "PLAY_ACTION"; cardId: string; playerId: string; targetId?: string; targetPropertyId?: string; myPropertyId?: string; }
    | { type: "RESPOND"; playerId: string; assetIds?: string[]; useShield?: boolean; }
    | { type: "DRAW_CARDS"; cards: any[]; }
    | { type: "START_GAME"; deckSeed: string; }
    | { type: "END_TURN"; };
