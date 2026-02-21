"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MONEY_COUNTS = exports.ACTION_COUNTS = exports.PROPERTY_SETS = exports.MAX_ACTIONS_PER_TURN = exports.CARDS_TO_DRAW = exports.MAX_HAND_SIZE = void 0;
exports.MAX_HAND_SIZE = 7;
exports.CARDS_TO_DRAW = 2;
exports.MAX_ACTIONS_PER_TURN = 3;
exports.PROPERTY_SETS = {
    BlueGalaxy: { size: 2, rents: [2, 6] },
    RedNova: { size: 3, rents: [2, 4, 6] },
    GreenOrbit: { size: 3, rents: [2, 4, 6] },
    PurpleNebula: { size: 3, rents: [2, 4, 6] },
};
exports.ACTION_COUNTS = {
    'warp_jump': 10,
    'energy_tax': 6,
    'boost_reactor': 3,
    'shield': 4,
    'gravity_swap': 3,
    'orbit_exchange': 3,
    'energy_drain': 3,
    'black_hole_steal': 2,
    'zero_gravity_boost': 2,
    'warp_swap': 1,
    'system_hack': 1
};
exports.MONEY_COUNTS = {
    1: 6,
    2: 5,
    3: 3,
    5: 2,
    10: 1
};
//# sourceMappingURL=constants.js.map