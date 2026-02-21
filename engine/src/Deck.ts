import { Card, PropertyCard, MoneyCard, ActionCard, RentCard, PropertyColor, ActionType } from './types';
import { MONEY_COUNTS, PROPERTY_SETS } from './constants';

export class Deck {
    private cards: Card[] = [];

    constructor() {
        this.generateDeck();
        this.shuffle();
    }

    private generateDeck() {
        this.cards = [];
        let idCounter = 1;

        const getID = () => `card_${idCounter++}`;

        // 1. Generate Planet Cards (Properties)
        const planetGroups: PropertyColor[] = [
            'BlueGalaxy', 'RedNova', 'GreenOrbit', 'PurpleNebula'
        ];

        planetGroups.forEach(group => {
            const setDef = PROPERTY_SETS[group];
            for (let i = 0; i < setDef.size; i++) {
                this.cards.push({
                    id: getID(),
                    name: `${group} Planet`,
                    type: 'property',
                    set: group,
                    value: setDef.rents[0] || 1,
                    rent: setDef.rents
                } as PropertyCard);
            }
        });

        // 2. Generate Energy Cards (Money)
        Object.entries(MONEY_COUNTS).forEach(([valueStr, count]) => {
            const value = parseInt(valueStr);
            for (let i = 0; i < count; i++) {
                this.cards.push({
                    id: getID(),
                    name: `${value}M Energy`,
                    type: 'money',
                    value: value
                } as MoneyCard);
            }
        });

        // 3. Generate Action Cards
        const ANTY_ACTIONS: { name: string; type: ActionType; count: number; value: number }[] = [
            { name: "Warp Jump", type: 'warp_jump', count: 10, value: 1 },
            { name: "Energy Tax", type: 'energy_tax', count: 6, value: 1 },
            { name: "Boost Reactor", type: 'boost_reactor', count: 3, value: 1 },
            { name: "Shield", type: 'shield', count: 4, value: 4 },
            { name: "Gravity Swap", type: 'gravity_swap', count: 3, value: 3 },
            { name: "Orbit Exchange", type: 'orbit_exchange', count: 3, value: 3 },
            { name: "Energy Drain", type: 'energy_drain', count: 3, value: 3 },
            { name: "Black Hole Steal", type: 'black_hole_steal', count: 2, value: 3 },
            { name: "Zero Gravity Boost", type: 'zero_gravity_boost', count: 2, value: 3 },
            { name: "Warp Swap", type: 'warp_swap', count: 1, value: 5 },
            { name: "System Hack", type: 'system_hack', count: 1, value: 5 }
        ];

        ANTY_ACTIONS.forEach(action => {
            for (let i = 0; i < action.count; i++) {
                this.cards.push({
                    id: getID(),
                    name: action.name,
                    type: 'action',
                    actionType: action.type,
                    value: action.value
                } as ActionCard);
            }
        });
    }


    shuffle(seed?: string) {
        // Simple seeded shuffle logic (or use standard Math.random if no seed)
        const random = seed ? this.seededRandom(seed) : Math.random;
        for (let i = this.cards.length - 1; i > 0; i--) {
            const j = Math.floor(random() * (i + 1));
            [this.cards[i], this.cards[j]] = [this.cards[j], this.cards[i]];
        }
    }

    private seededRandom(seed: string) {
        let h = 0;
        for (let i = 0; i < seed.length; i++) h = Math.imul(31, h) + seed.charCodeAt(i) | 0;

        return function () {
            h = Math.imul(48271, h) | 0 & 0x7fffffff;
            return (h & 0x7fffffff) / 0x7fffffff;
        };
    }

    draw(count: number): Card[] {
        const drawn: Card[] = [];
        for (let i = 0; i < count; i++) {
            if (this.cards.length > 0) {
                drawn.push(this.cards.shift()!); // Shift from front for easier server-side tracking if needed
            }
        }
        return drawn;
    }

    get remaining(): number {
        return this.cards.length;
    }

    get cardsArray(): Card[] {
        return [...this.cards];
    }

    setCards(cards: Card[]) {
        this.cards = [...cards];
    }
}
