"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.engineReducer = engineReducer;
function engineReducer(state, action) {
    const newState = JSON.parse(JSON.stringify(state));
    switch (action.type) {
        case 'DRAW_CARDS': {
            const currentIdx = newState.currentTurnIndex;
            newState.players[currentIdx].hand.push(...action.cards);
            return newState;
        }
        case 'PLAY_PROPERTY': {
            const playerIndex = newState.players.findIndex(p => p.id === action.playerId);
            if (playerIndex === -1)
                return newState;
            const player = newState.players[playerIndex];
            const cardIndex = player.hand.findIndex(c => c.id === action.cardId);
            if (cardIndex === -1)
                return newState;
            const card = player.hand[cardIndex];
            if (card.type === 'property' || card.type === 'property_wildcard') {
                const propCard = card;
                const targetSet = propCard.set || 'Wild';
                if (!player.properties[targetSet]) {
                    player.properties[targetSet] = [];
                }
                player.properties[targetSet].push(propCard);
                player.hand.splice(cardIndex, 1);
                newState.actionsPlayedThisTurn++;
                newState.version++;
                if (checkWin(player))
                    newState.winner = player.id;
            }
            return newState;
        }
        case 'PLAY_MONEY': {
            const playerIndex = newState.players.findIndex(p => p.id === action.playerId);
            if (playerIndex === -1)
                return newState;
            const player = newState.players[playerIndex];
            const cardIndex = player.hand.findIndex(c => c.id === action.cardId);
            if (cardIndex === -1)
                return newState;
            const card = player.hand[cardIndex];
            player.bank.push(card);
            player.hand.splice(cardIndex, 1);
            newState.actionsPlayedThisTurn++;
            newState.version++;
            return newState;
        }
        case 'PLAY_ACTION': {
            const playerIndex = newState.players.findIndex(p => p.id === action.playerId);
            if (playerIndex === -1)
                return newState;
            const player = newState.players[playerIndex];
            const cardIndex = player.hand.findIndex(c => c.id === action.cardId);
            if (cardIndex === -1)
                return newState;
            const card = player.hand[cardIndex];
            if (card.type === 'action' && card.actionType === 'rent' || card.type === 'rent') {
                if (!action.targetId)
                    return newState;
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
            if (card.type === 'action' && (card.actionType === 'orbit_exchange' || card.actionType === 'black_hole_steal')) {
                if (!action.targetId || !action.targetPropertyId)
                    return newState;
                const targetPlayer = newState.players.find(p => p.id === action.targetId);
                if (!targetPlayer)
                    return newState;
                newState.pendingAction = {
                    type: (card.actionType === 'orbit_exchange') ? 'swap' : 'steal',
                    from: action.playerId,
                    to: action.targetId,
                    propertyId: action.targetPropertyId
                };
                player.hand.splice(cardIndex, 1);
                newState.actionsPlayedThisTurn++;
                newState.version++;
                return newState;
            }
            return newState;
        }
        case 'RESPOND': {
            if (!newState.pendingAction)
                return newState;
            const pending = newState.pendingAction;
            if (pending.to !== action.playerId)
                return newState;
            const targetIndex = newState.players.findIndex(p => p.id === pending.to);
            const attackerIndex = newState.players.findIndex(p => p.id === pending.from);
            if (targetIndex === -1 || attackerIndex === -1)
                return newState;
            const targetPlayer = newState.players[targetIndex];
            const attackingPlayer = newState.players[attackerIndex];
            if (action.useShield) {
                const shieldIndex = targetPlayer.hand.findIndex(c => c.type === 'action' && c.actionType === 'shield');
                if (shieldIndex !== -1) {
                    targetPlayer.hand.splice(shieldIndex, 1);
                    newState.pendingAction = undefined;
                    newState.version++;
                    return newState;
                }
            }
            if (action.assetIds && action.assetIds.length > 0) {
                const assetsToTransfer = [];
                for (let i = targetPlayer.bank.length - 1; i >= 0; i--) {
                    if (action.assetIds.includes(targetPlayer.bank[i].id)) {
                        assetsToTransfer.push(targetPlayer.bank.splice(i, 1)[0]);
                    }
                }
                for (const color of Object.keys(targetPlayer.properties)) {
                    const props = targetPlayer.properties[color];
                    for (let i = props.length - 1; i >= 0; i--) {
                        if (action.assetIds.includes(props[i].id)) {
                            assetsToTransfer.push(props.splice(i, 1)[0]);
                        }
                    }
                }
                attackingPlayer.bank.push(...assetsToTransfer);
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
function checkWin(player) {
    let completed = 0;
    for (const color of Object.keys(player.properties)) {
        const props = player.properties[color];
        if (props.length >= 2)
            completed++;
    }
    return completed >= 3;
}
//# sourceMappingURL=reducer.js.map