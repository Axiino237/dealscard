"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Deck = void 0;
const constants_1 = require("./constants");
class Deck {
    cards = [];
    constructor() {
        this.generateDeck();
        this.shuffle();
    }
    generateDeck() {
        this.cards = [];
        let idCounter = 1;
        const getID = () => `card_${idCounter++}`;
        const planetGroups = [
            'BlueGalaxy', 'RedNova', 'GreenOrbit', 'PurpleNebula'
        ];
        planetGroups.forEach(group => {
            const setDef = constants_1.PROPERTY_SETS[group];
            for (let i = 0; i < setDef.size; i++) {
                this.cards.push({
                    id: getID(),
                    name: `${group} Planet`,
                    type: 'property',
                    set: group,
                    value: setDef.rents[0] || 1,
                    rent: setDef.rents
                });
            }
        });
        Object.entries(constants_1.MONEY_COUNTS).forEach(([valueStr, count]) => {
            const value = parseInt(valueStr);
            for (let i = 0; i < count; i++) {
                this.cards.push({
                    id: getID(),
                    name: `${value}M Energy`,
                    type: 'money',
                    value: value
                });
            }
        });
        const ANTY_ACTIONS = [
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
                });
            }
        });
    }
    shuffle(seed) {
        const random = seed ? this.seededRandom(seed) : Math.random;
        for (let i = this.cards.length - 1; i > 0; i--) {
            const j = Math.floor(random() * (i + 1));
            [this.cards[i], this.cards[j]] = [this.cards[j], this.cards[i]];
        }
    }
    seededRandom(seed) {
        let h = 0;
        for (let i = 0; i < seed.length; i++)
            h = Math.imul(31, h) + seed.charCodeAt(i) | 0;
        return function () {
            h = Math.imul(48271, h) | 0 & 0x7fffffff;
            return (h & 0x7fffffff) / 0x7fffffff;
        };
    }
    draw(count) {
        const drawn = [];
        for (let i = 0; i < count; i++) {
            if (this.cards.length > 0) {
                drawn.push(this.cards.shift());
            }
        }
        return drawn;
    }
    get remaining() {
        return this.cards.length;
    }
    get cardsArray() {
        return [...this.cards];
    }
    setCards(cards) {
        this.cards = [...cards];
    }
}
exports.Deck = Deck;
//# sourceMappingURL=Deck.js.map