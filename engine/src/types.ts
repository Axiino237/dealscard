export type PlayerID = string;

export type PropertyColor = 'BlueGalaxy' | 'RedNova' | 'GreenOrbit' | 'PurpleNebula';

export type ActionType =
  | 'warp_jump'
  | 'energy_tax'
  | 'boost_reactor'
  | 'shield'
  | 'gravity_swap'
  | 'orbit_exchange'
  | 'energy_drain'
  | 'black_hole_steal'
  | 'zero_gravity_boost'
  | 'warp_swap'
  | 'system_hack';

export interface Card {
  id: string;
  name: string;
  type: 'property' | 'money' | 'action' | 'rent' | 'property_wildcard';
  actionType?: ActionType;
  set?: PropertyColor;
  value?: number;
  description?: string;
}

export interface PropertyCard extends Card {
  type: 'property';
  set: PropertyColor;
  rent: number[];
}

export interface MoneyCard extends Card {
  type: 'money';
  value: number;
}

export interface ActionCard extends Card {
  type: 'action';
  actionType: ActionType;
}

export interface RentCard extends Card {
  type: 'rent';
  rentColors: PropertyColor[];
}

export interface PlayerState {
  id: PlayerID;
  name: string;
  hand: Card[];
  bank: Card[];
  properties: Record<string, Card[]>;
  completedSets: number;
}
export interface PendingAction {
  type: 'rent' | 'swap' | 'steal';
  from: PlayerID;
  to: PlayerID;
  amount?: number;
  propertyId?: string;
  sourceIndex?: number;
  targetIndex?: number;
}

export interface GameState {
  version: number;
  players: PlayerState[];
  currentTurnIndex: number;
  actionsPlayedThisTurn: number;
  pendingAction?: PendingAction;
  winner?: PlayerID;
}
