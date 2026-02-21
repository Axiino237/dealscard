import { GameState, PlayerState } from './types';
import { EngineAction } from './actions';

/**
 * A simple AI that evaluates a GameState and returns the next best EngineAction
 * it should take. Returns `null` if no actions can be taken or if it chooses to end its turn.
 */
export class SimpleAI {

    static determineNextAction(state: GameState, myId: string): EngineAction | null {
        // If there's a pending action targeting this AI, it must respond.
        if (state.pendingAction && state.pendingAction.to === myId) {
            return SimpleAI.respondToAction(state, myId);
        }

        // If it's not my turn, I can't play regular actions
        const currentPlayer = state.players[state.currentTurnIndex];
        if (currentPlayer.id !== myId) return null;

        // You can only play up to 3 actions per turn
        if (state.actionsPlayedThisTurn >= 3) {
            return { type: 'END_TURN' };
        }

        const me = currentPlayer;

        // If we have properties, play them first
        const propertyPlay = SimpleAI.tryPlayProperty(me);
        if (propertyPlay) return propertyPlay;

        // If we have money, play it
        const moneyPlay = SimpleAI.tryPlayMoney(me);
        if (moneyPlay) return moneyPlay;

        return { type: 'END_TURN' };
    }

    private static tryPlayProperty(me: PlayerState): EngineAction | null {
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

    private static tryPlayMoney(me: PlayerState): EngineAction | null {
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

    private static respondToAction(state: GameState, myId: string): EngineAction {
        const pending = state.pendingAction!;
        const myPlayerIndex = state.players.findIndex(p => p.id === myId);
        const me = state.players[myPlayerIndex];

        // 1. Check for shield
        const shield = me.hand.find(c => c.type === 'action' && (c as any).actionType === 'shield');
        if (shield) {
            return {
                type: 'RESPOND',
                playerId: myId,
                useShield: true
            };
        }

        // 2. If it's a rent/payment action, try to pay from bank.
        // For simplicity, we just dump all bank assets, or properties if bank is empty
        // In reality, an AI should sort and pick the optimal least-value cards
        if (pending.type === 'rent') {
            const amountLeft = pending.amount || 2;
            const chosenAssets: string[] = [];

            // Just grab anything from bank
            for (const asset of me.bank) {
                chosenAssets.push(asset.id);
                // Real AI would stop once sum >= amountLeft
            }

            if (chosenAssets.length === 0) {
                // Try grabbing properties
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

        // For swaps/steals with no shield, we just accept with empty assets array
        return {
            type: 'RESPOND',
            playerId: myId,
            useShield: false,
            assetIds: []
        };
    }
}
