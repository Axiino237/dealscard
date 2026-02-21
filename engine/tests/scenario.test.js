"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var _a, _b, _c, _d, _e, _f;
Object.defineProperty(exports, "__esModule", { value: true });
const initialState_1 = require("../src/initialState");
const reducer_1 = require("../src/reducer");
const assert = __importStar(require("assert"));
console.log('--- ENIGNE DETERMINISTIC TEST ---');
let state = (0, initialState_1.createInitialGame)(['p1', 'p2'], ['Alice', 'Bob']);
// SIMULATING A DRAW PHASE
state = (0, reducer_1.engineReducer)(state, {
    type: 'DRAW_CARDS',
    cards: [
        { id: 'mars_1', type: 'property', name: 'Mars', set: 'RedNova', value: 2 },
        { id: 'money_1', type: 'money', name: '5M', value: 5 }
    ]
});
try {
    // SIMULATE PROPERTY PLAY
    state = (0, reducer_1.engineReducer)(state, { type: 'PLAY_PROPERTY', cardId: 'mars_1', playerId: 'p1' });
    assert.strictEqual((_a = state.players[0].properties['RedNova']) === null || _a === void 0 ? void 0 : _a.length, 1, "Player 1 should have 1 RedNova property");
    assert.strictEqual(state.actionsPlayedThisTurn, 1, "Actions played should increment");
    assert.strictEqual(state.players[0].hand.length, 1, "Hand size should decrease after playing property");
    // SIMULATE RENT PLAY (Player 1 targets Player 2)
    // First, give P1 a rent card
    state.players[0].hand.push({ id: 'rent_1', type: 'rent', name: 'Rent', value: 2 });
    state = (0, reducer_1.engineReducer)(state, { type: 'PLAY_ACTION', cardId: 'rent_1', playerId: 'p1', targetId: 'p2' });
    assert.strictEqual((_b = state.pendingAction) === null || _b === void 0 ? void 0 : _b.type, 'rent', "Pending action should be rent");
    assert.strictEqual((_c = state.pendingAction) === null || _c === void 0 ? void 0 : _c.to, 'p2', "Pending action target should be p2");
    assert.strictEqual(state.actionsPlayedThisTurn, 2, "Actions played should be 2");
    // SIMULATE RESPOND (Player 2 pays with a bank card)
    // First, give P2 some money in the bank
    state.players[1].bank.push({ id: 'money_p2', type: 'money', name: '3M', value: 3 });
    state = (0, reducer_1.engineReducer)(state, { type: 'RESPOND', playerId: 'p2', assetIds: ['money_p2'] });
    assert.strictEqual(state.pendingAction, undefined, "Pending action should be cleared after respond");
    assert.strictEqual(state.players[0].bank.length, 1, "Player 1 should receive the payment asset in their bank");
    assert.strictEqual(state.players[1].bank.length, 0, "Player 2 should lose the payment asset from their bank");
    // SIMULATE RENT BLOCKED BY SHIELD
    // Give P2 a rent, and P1 a shield
    state.players[1].hand.push({ id: 'rent_2', type: 'rent', name: 'Rent', value: 3 });
    state.players[0].hand.push({ id: 'shield_1', type: 'action', actionType: 'shield', name: 'Shield' });
    state = (0, reducer_1.engineReducer)(state, { type: 'PLAY_ACTION', cardId: 'rent_2', playerId: 'p2', targetId: 'p1' });
    assert.strictEqual((_d = state.pendingAction) === null || _d === void 0 ? void 0 : _d.type, 'rent', "Pending action should exist");
    state = (0, reducer_1.engineReducer)(state, { type: 'RESPOND', playerId: 'p1', useShield: true });
    assert.strictEqual(state.pendingAction, undefined, "Pending action cleared by shield");
    assert.strictEqual(state.players[0].hand.length, 1, "Player 1 should have burnt the shield card (started with 1 remaining property + 1 shield)");
    // Total actions: P1 Draw(1) + P1 Prop(1) + P1 Money(1) + P1 Rent(1) + P2 Respond(1) + P2 Rent(1) + P1 Shield(1) = lots of versions
    // let's just assert it is cleared.
    state = (0, reducer_1.engineReducer)(state, { type: 'END_TURN' });
    assert.strictEqual(state.currentTurnIndex, 1, "Turn should advance to Player 2");
    assert.strictEqual(state.version, 7, "State version should increment on END_TURN");
    // SIMULATE SWAP PLAY (Player 2 targets Player 1's Mars property)
    state.players[1].hand.push({ id: 'swap_1', type: 'action', actionType: 'orbit_exchange', name: 'Orbit Exchange' });
    state = (0, reducer_1.engineReducer)(state, { type: 'PLAY_ACTION', cardId: 'swap_1', playerId: 'p2', targetId: 'p1', targetPropertyId: 'mars_1' });
    assert.strictEqual((_e = state.pendingAction) === null || _e === void 0 ? void 0 : _e.type, 'swap', "Pending action should be SWAP");
    assert.strictEqual((_f = state.pendingAction) === null || _f === void 0 ? void 0 : _f.to, 'p1', "Pending action target should be p1");
    // (We won't resolve the swap in this simple test snippet, just ensuring pending triggers correctly)
    // SIMULATE WIN CHECK
    // Clear pending for clean slate
    state.pendingAction = undefined;
    // Give player 2 a winning hand of properties
    state.players[1].properties = {
        'BlueGalaxy': [{ id: 'b1', type: 'property', name: 'B1', set: 'BlueGalaxy', rent: [] }, { id: 'b2', type: 'property', name: 'B2', set: 'BlueGalaxy', rent: [] }],
        'GreenOrbit': [{ id: 'g1', type: 'property', name: 'G1', set: 'GreenOrbit', rent: [] }, { id: 'g2', type: 'property', name: 'G2', set: 'GreenOrbit', rent: [] }],
        'PurpleNebula': [{ id: 'p1', type: 'property', name: 'P1', set: 'PurpleNebula', rent: [] }] // 1 short
    };
    state.players[1].hand.push({ id: 'p2_last', type: 'property', name: 'P2', set: 'PurpleNebula', rent: [] });
    state = (0, reducer_1.engineReducer)(state, { type: 'PLAY_PROPERTY', cardId: 'p2_last', playerId: 'p2' });
    assert.strictEqual(state.winner, 'p2', "Player 2 should be declared winner upon completing 3 sets");
    console.log('✅ All deterministic engine tests PASSED');
}
catch (e) {
    console.error('❌ Engine deterministic test FAILED:', e);
    process.exit(1);
}
//# sourceMappingURL=scenario.test.js.map