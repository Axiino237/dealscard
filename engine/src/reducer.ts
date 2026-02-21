import { GameState, PropertyCard } from './types';
import { EngineAction } from './actions';

export function engineReducer(state: GameState, action: EngineAction): GameState {

    const newState = JSON.parse(JSON.stringify(state)) as GameState;

    switch (action.type) {

        case 'DRAW_CARDS': {
            const currentIdx = newState.currentTurnIndex;
            newState.players[currentIdx].hand.push(...action.cards);
            return newState;
        }

        case 'PLAY_PROPERTY': {
            if (newState.actionsPlayedThisTurn >= 3) return newState;

            const playerIndex = newState.players.findIndex(p => p.id === action.playerId);
            if (playerIndex === -1) return newState;

            const player = newState.players[playerIndex];
            const cardIndex = player.hand.findIndex(c => c.id === action.cardId);

            if (cardIndex === -1) return newState; // Card not in hand
            const card = player.hand[cardIndex];

            // In a full implementation, we'd check if it's a valid property/wildcard
            if (card.type === 'property' || card.type === 'property_wildcard') {
                const propCard = card as PropertyCard;
                const targetSet = propCard.set || 'Wild'; // Wildcard logic needs expansion later

                // Add to properties map
                if (!player.properties[targetSet]) {
                    player.properties[targetSet] = [];
                }
                player.properties[targetSet].push(propCard);

                // Remove from hand
                player.hand.splice(cardIndex, 1);

                newState.actionsPlayedThisTurn++;
                newState.version++;

                // Trigger win check
                if (checkWin(player)) newState.winner = player.id;
            }

            return newState;
        }

        case 'PLAY_MONEY': {
            if (newState.actionsPlayedThisTurn >= 3) return newState;

            const playerIndex = newState.players.findIndex(p => p.id === action.playerId);
            if (playerIndex === -1) return newState;

            const player = newState.players[playerIndex];
            const cardIndex = player.hand.findIndex(c => c.id === action.cardId);

            if (cardIndex === -1) return newState; // Card not in hand
            const card = player.hand[cardIndex];

            // Allow action/rent/money cards to be banked
            player.bank.push(card);
            player.hand.splice(cardIndex, 1);

            newState.actionsPlayedThisTurn++;
            newState.version++;

            return newState;
        }

        case 'PLAY_ACTION': {
            if (newState.actionsPlayedThisTurn >= 3) return newState;

            const playerIndex = newState.players.findIndex(p => p.id === action.playerId);
            if (playerIndex === -1) return newState;

            const player = newState.players[playerIndex];
            const cardIndex = player.hand.findIndex(c => c.id === action.cardId);

            if (cardIndex === -1) return newState;
            const card = player.hand[cardIndex];

            // RENT LOGIC
            if (card.type === 'action' && (card as any).actionType === 'rent' || card.type === 'rent') {
                if (!action.targetId) return newState; // Rent requires a target

                // Calculate rent amount (simplified for now, ideally checks property sets)
                const rentAmount = card.value || 2;

                newState.pendingAction = {
                    type: 'rent',
                    from: action.playerId,
                    to: action.targetId,
                    amount: rentAmount
                };

                player.hand.splice(cardIndex, 1);
                newState.actionsPlayedThisTurn++;
                newState.version++;
                return newState;
            }

            // SWAP/STEAL LOGIC
            if (card.type === 'action' && ((card as any).actionType === 'orbit_exchange' || (card as any).actionType === 'black_hole_steal')) {
                if (!action.targetId || !action.targetPropertyId) return newState;

                const targetPlayer = newState.players.find(p => p.id === action.targetId);
                if (!targetPlayer) return newState;

                // We set a pending action so the target can use a shield
                newState.pendingAction = {
                    type: ((card as any).actionType === 'orbit_exchange') ? 'swap' : 'steal',
                    from: action.playerId,
                    to: action.targetId,
                    propertyId: action.targetPropertyId
                };
                // (Ignoring myPropertyId for simplicity in orbit_exchange pending right now, would require expanding PendingAction)

                player.hand.splice(cardIndex, 1);
                newState.actionsPlayedThisTurn++;
                newState.version++;
                return newState;
            }

            return newState;
        }

        case 'RESPOND': {
            if (!newState.pendingAction) return newState;

            const pending = newState.pendingAction;
            // Ensure the responder is the one who was targeted
            if (pending.to !== action.playerId) return newState;

            const targetIndex = newState.players.findIndex(p => p.id === pending.to);
            const attackerIndex = newState.players.findIndex(p => p.id === pending.from);

            if (targetIndex === -1 || attackerIndex === -1) return newState;

            const targetPlayer = newState.players[targetIndex];
            const attackingPlayer = newState.players[attackerIndex];

            if (action.useShield) {
                // Find shield in hand
                const shieldIndex = targetPlayer.hand.findIndex(c => c.type === 'action' && (c as any).actionType === 'shield');
                if (shieldIndex !== -1) {
                    targetPlayer.hand.splice(shieldIndex, 1);
                    newState.pendingAction = undefined;
                    newState.version++;
                    return newState;
                }
            }

            // Processing Payment (Rent)
            if (pending.type === 'rent' && action.assetIds && action.assetIds.length > 0) {
                const assetsToTransfer = [];

                // Extract from bank
                for (let i = targetPlayer.bank.length - 1; i >= 0; i--) {
                    if (action.assetIds.includes(targetPlayer.bank[i].id)) {
                        assetsToTransfer.push(targetPlayer.bank.splice(i, 1)[0]);
                    }
                }

                // Extract from properties (ignoring sets for simplification in this pure reducer demo)
                for (const color of Object.keys(targetPlayer.properties)) {
                    const props = targetPlayer.properties[color];
                    for (let i = props.length - 1; i >= 0; i--) {
                        if (action.assetIds.includes(props[i].id)) {
                            assetsToTransfer.push(props.splice(i, 1)[0]);
                        }
                    }
                }

                // Give to attacker's bank
                attackingPlayer.bank.push(...assetsToTransfer);
            }

            // Processing Swap / Steal
            if ((pending.type === 'swap' || pending.type === 'steal') && pending.propertyId) {
                let stolenCard: any = null;
                // Find and remove from target
                for (const color of Object.keys(targetPlayer.properties)) {
                    const props = targetPlayer.properties[color];
                    const idx = props.findIndex(p => p.id === pending.propertyId);
                    if (idx !== -1) {
                        stolenCard = props.splice(idx, 1)[0];
                        break;
                    }
                }

                if (stolenCard) {
                    // Give to attacker
                    const targetSet = stolenCard.set || 'Wild';
                    if (!attackingPlayer.properties[targetSet]) {
                        attackingPlayer.properties[targetSet] = [];
                    }
                    attackingPlayer.properties[targetSet].push(stolenCard);

                    // TODO: If it's a swap, move the attacker's property to the target as well
                    // For now, we are treating both as 'steal' until we expand PendingAction to hold the swap card ID.
                }
            }

            newState.pendingAction = undefined;
            newState.version++;
            return newState;
        }

        case 'END_TURN':
            newState.currentTurnIndex = (newState.currentTurnIndex + 1) % newState.players.length;
            newState.actionsPlayedThisTurn = 0;
            newState.version++;
            return newState;

        default:
            return newState;
    }
}

// Win Condition Helper
function checkWin(player: import('./types').PlayerState): boolean {
    // A player wins by completing 3 full property sets
    // Since completedSets calculation will act as a derived state logic,
    // For this rewrite, we will rely on calculating the number of completed sets directly here.
    let completed = 0;
    for (const color of Object.keys(player.properties)) {
        const props = player.properties[color];
        // Hard-coding common values for demonstration. In full engine, rely on constants.
        // Assuming 2 cards make a set for now.
        if (props.length >= 2) completed++;
    }
    return completed >= 3;
}
