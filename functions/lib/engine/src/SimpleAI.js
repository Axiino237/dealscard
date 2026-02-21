"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SimpleAI = void 0;
class SimpleAI {
    static determineNextAction(state, myId) {
        if (state.pendingAction && state.pendingAction.to === myId) {
            return SimpleAI.respondToAction(state, myId);
        }
        const currentPlayer = state.players[state.currentTurnIndex];
        if (currentPlayer.id !== myId)
            return null;
        if (state.actionsPlayedThisTurn >= 3) {
            return { type: 'END_TURN' };
        }
        const me = currentPlayer;
        const propertyPlay = SimpleAI.tryPlayProperty(me);
        if (propertyPlay)
            return propertyPlay;
        const moneyPlay = SimpleAI.tryPlayMoney(me);
        if (moneyPlay)
            return moneyPlay;
        return { type: 'END_TURN' };
    }
    static tryPlayProperty(me) {
        for (const card of me.hand) {
            if (card.type === 'property' || card.type === 'property_wildcard') {
                return {
                    type: 'PLAY_PROPERTY',
                    playerId: me.id,
                    cardId: card.id
                };
            }
        }
        return null;
    }
    static tryPlayMoney(me) {
        for (const card of me.hand) {
            if (card.type === 'money') {
                return {
                    type: 'PLAY_MONEY',
                    playerId: me.id,
                    cardId: card.id
                };
            }
        }
        return null;
    }
    static respondToAction(state, myId) {
        const pending = state.pendingAction;
        const myPlayerIndex = state.players.findIndex(p => p.id === myId);
        const me = state.players[myPlayerIndex];
        const shield = me.hand.find(c => c.type === 'action' && c.actionType === 'shield');
        if (shield) {
            return {
                type: 'RESPOND',
                playerId: myId,
                useShield: true
            };
        }
        if (pending.type === 'rent') {
            const amountLeft = pending.amount || 2;
            const chosenAssets = [];
            for (const asset of me.bank) {
                chosenAssets.push(asset.id);
            }
            if (chosenAssets.length === 0) {
                for (const color of Object.keys(me.properties)) {
                    for (const prop of me.properties[color]) {
                        chosenAssets.push(prop.id);
                    }
                }
            }
            return {
                type: 'RESPOND',
                playerId: myId,
                useShield: false,
                assetIds: chosenAssets
            };
        }
        return {
            type: 'RESPOND',
            playerId: myId,
            useShield: false,
            assetIds: []
        };
    }
}
exports.SimpleAI = SimpleAI;
//# sourceMappingURL=SimpleAI.js.map