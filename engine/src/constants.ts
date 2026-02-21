import { PropertyColor, ActionType } from './types';

export const MAX_HAND_SIZE = 7;
export const CARDS_TO_DRAW = 2;
export const MAX_ACTIONS_PER_TURN = 3;

// Property Set Definitions (Planet Group, Size, Rents)
export const PROPERTY_SETS: Record<PropertyColor, { size: number; rents: number[] }> = {
    BlueGalaxy: { size: 2, rents: [2, 6] },
    RedNova: { size: 3, rents: [2, 4, 6] },
    GreenOrbit: { size: 3, rents: [2, 4, 6] },
    PurpleNebula: { size: 3, rents: [2, 4, 6] },
};

// Deck Composition Helpers
export const ACTION_COUNTS: Record<ActionType, number> = {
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

export const MONEY_COUNTS: Record<number, number> = {
    1: 6,
    2: 5,
    3: 3,
    5: 2,
    10: 1
};

