import { createInitialGame } from '../src/initialState';
import { engineReducer } from '../src/reducer';
import * as assert from 'assert';

console.log('--- ENIGNE DETERMINISTIC TEST ---');

let state = createInitialGame(['p1', 'p2'], ['Alice', 'Bob']);

// SIMULATING A DRAW PHASE
state = engineReducer(state, {
    type: 'DRAW_CARDS',
    cards: [
        { id: 'mars_1', type: 'property', name: 'Mars', set: 'RedNova', value: 2 },
        { id: 'money_1', type: 'money', name: '5M', value: 5 }
    ]
});

try {
    // SIMULATE PROPERTY PLAY
    state = engineReducer(state, { type: 'PLAY_PROPERTY', cardId: 'mars_1', playerId: 'p1' });
    assert.strictEqual(state.players[0].properties['RedNova']?.length, 1, "Player 1 should have 1 RedNova property");
    assert.strictEqual(state.actionsPlayedThisTurn, 1, "Actions played should increment");
    assert.strictEqual(state.players[0].hand.length, 1, "Hand size should decrease after playing property");

    // SIMULATE RENT PLAY (Player 1 targets Player 2)
    // First, give P1 a rent card
    state.players[0].hand.push({ id: 'rent_1', type: 'rent', name: 'Rent', value: 2 } as any);
    state = engineReducer(state, { type: 'PLAY_ACTION', cardId: 'rent_1', playerId: 'p1', targetId: 'p2' });

    assert.strictEqual(state.pendingAction?.type, 'rent', "Pending action should be rent");
    assert.strictEqual(state.pendingAction?.to, 'p2', "Pending action target should be p2");
    assert.strictEqual(state.actionsPlayedThisTurn, 2, "Actions played should be 2");

    // SIMULATE RESPOND (Player 2 pays with a bank card)
    // First, give P2 some money in the bank
    state.players[1].bank.push({ id: 'money_p2', type: 'money', name: '3M', value: 3 } as any);

    state = engineReducer(state, { type: 'RESPOND', playerId: 'p2', assetIds: ['money_p2'] });
    assert.strictEqual(state.pendingAction, undefined, "Pending action should be cleared after respond");
    assert.strictEqual(state.players[0].bank.length, 1, "Player 1 should receive the payment asset in their bank");
    assert.strictEqual(state.players[1].bank.length, 0, "Player 2 should lose the payment asset from their bank");

    // SIMULATE RENT BLOCKED BY SHIELD
    // Give P2 a rent, and P1 a shield
    state.players[1].hand.push({ id: 'rent_2', type: 'rent', name: 'Rent', value: 3 } as any);
    state.players[0].hand.push({ id: 'shield_1', type: 'action', actionType: 'shield', name: 'Shield' } as any);

    state = engineReducer(state, { type: 'PLAY_ACTION', cardId: 'rent_2', playerId: 'p2', targetId: 'p1' });
    assert.strictEqual(state.pendingAction?.type, 'rent', "Pending action should exist");

    state = engineReducer(state, { type: 'RESPOND', playerId: 'p1', useShield: true });
    assert.strictEqual(state.pendingAction, undefined, "Pending action cleared by shield");
    assert.strictEqual(state.players[0].hand.length, 1, "Player 1 should have burnt the shield card (started with 1 remaining property + 1 shield)");

    // Total actions: P1 Draw(1) + P1 Prop(1) + P1 Money(1) + P1 Rent(1) + P2 Respond(1) + P2 Rent(1) + P1 Shield(1) = lots of versions
    // let's just assert it is cleared.

    state = engineReducer(state, { type: 'END_TURN' });

    assert.strictEqual(state.currentTurnIndex, 1, "Turn should advance to Player 2");
    assert.strictEqual(state.version, 7, "State version should increment on END_TURN");

    // SIMULATE SWAP PLAY (Player 2 targets Player 1's Mars property)
    state.players[1].hand.push({ id: 'swap_1', type: 'action', actionType: 'orbit_exchange', name: 'Orbit Exchange' } as any);
    state = engineReducer(state, { type: 'PLAY_ACTION', cardId: 'swap_1', playerId: 'p2', targetId: 'p1', targetPropertyId: 'mars_1' });

    assert.strictEqual(state.pendingAction?.type, 'swap', "Pending action should be SWAP");
    assert.strictEqual(state.pendingAction?.to, 'p1', "Pending action target should be p1");

    // RESOLVE SWAP
    state = engineReducer(state, { type: 'RESPOND', playerId: 'p1', useShield: false });
    assert.strictEqual(state.pendingAction, undefined, "Pending action cleared after swap resolution");
    assert.strictEqual(state.players[0].properties['RedNova']?.length || 0, 0, "Player 1 should have lost the property");
    assert.strictEqual(state.players[1].properties['RedNova']?.length, 1, "Player 2 should have gained the property");

    // SIMULATE WIN CHECK
    // Clear pending for clean slate
    state.pendingAction = undefined;

    // Give player 2 a winning hand of properties
    state.players[1].properties = {
        'BlueGalaxy': [{ id: 'b1', type: 'property', name: 'B1', set: 'BlueGalaxy', rent: [] } as any, { id: 'b2', type: 'property', name: 'B2', set: 'BlueGalaxy', rent: [] } as any],
        'GreenOrbit': [{ id: 'g1', type: 'property', name: 'G1', set: 'GreenOrbit', rent: [] } as any, { id: 'g2', type: 'property', name: 'G2', set: 'GreenOrbit', rent: [] } as any],
        'PurpleNebula': [{ id: 'p1', type: 'property', name: 'P1', set: 'PurpleNebula', rent: [] } as any] // 1 short
    };

    state.players[1].hand.push({ id: 'p2_last', type: 'property', name: 'P2', set: 'PurpleNebula', rent: [] } as any);

    state = engineReducer(state, { type: 'PLAY_PROPERTY', cardId: 'p2_last', playerId: 'p2' });

    assert.strictEqual(state.winner, 'p2', "Player 2 should be declared winner upon completing 3 sets");

    // --- EDGE CASES ---

    // 1. REJECT PLAY IF ACTIONS > 3
    state.actionsPlayedThisTurn = 3;
    state.players[1].hand.push({ id: 'excess_card', type: 'money', name: '10M', value: 10 } as any);
    const bankSizeBefore = state.players[1].bank.length;
    state = engineReducer(state, { type: 'PLAY_MONEY', cardId: 'excess_card', playerId: 'p2' });
    assert.strictEqual(state.players[1].bank.length, bankSizeBefore, "4th action should be ignored by the engine");
    assert.strictEqual(state.actionsPlayedThisTurn, 3, "Actions played counter should still be 3");

    // 2. STEAL RESOLUTION
    state.pendingAction = { type: 'steal', from: 'p1', to: 'p2', propertyId: 'b1' };
    state = engineReducer(state, { type: 'RESPOND', playerId: 'p2', useShield: false });
    assert.strictEqual(state.players[1].properties['BlueGalaxy']?.length, 1, "Player 2 should have lost B1");
    assert.strictEqual(state.players[0].properties['BlueGalaxy']?.length, 1, "Player 1 should have gained B1");

    console.log('✅ All deterministic engine tests and EDGE CASES PASSED');

} catch (e) {
    console.error('❌ Engine deterministic test FAILED:', e);
    process.exit(1);
}
