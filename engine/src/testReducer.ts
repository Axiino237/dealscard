import { createInitialGame } from './initialState';
import { engineReducer } from './reducer';
import * as util from 'util';

console.log('--- ENIGNE CONSOLE TEST ---');

const game = createInitialGame(['player_1', 'player_2'], ['Alice', 'Bob']);

console.log('--- Initial State ---');
console.log(util.inspect(game, { depth: null, colors: true }));

console.log('\n--- Action: END_TURN (Player 1 to Player 2) ---');

const afterTurn = engineReducer(game, {
    type: 'END_TURN'
});

console.log(util.inspect(afterTurn, { depth: null, colors: true }));

if (afterTurn.currentTurnIndex === 1 && afterTurn.version === 2) {
    console.log('\n✅ TEST PASSED: State advanced correctly.');
} else {
    console.error('\n❌ TEST FAILED: State did not advance properly.', afterTurn);
}
