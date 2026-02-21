"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.checkTurnTimeout = exports.leaveMatchQueue = exports.joinMatchQueue = exports.playMove = exports.startGame = exports.joinRoom = exports.createRoom = void 0;
const https_1 = require("firebase-functions/v2/https");
const scheduler_1 = require("firebase-functions/v2/scheduler");
const admin = __importStar(require("firebase-admin"));
const engine_1 = require("engine");
admin.initializeApp();
const db = admin.firestore();
exports.createRoom = (0, https_1.onCall)({ region: "asia-south1", minInstances: 1 }, async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError("unauthenticated", "User must be logged in");
    }
    const userId = request.auth.uid;
    const maxPlayers = request.data.maxPlayers || 2;
    const roomId = Math.random().toString(36).substring(2, 8).toUpperCase();
    const roomRef = db.collection("rooms").doc(roomId);
    await roomRef.set({
        hostId: userId,
        status: "waiting",
        maxPlayers,
        playerIds: [userId],
        currentTurn: userId,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        seed: roomId,
        actionsPlayedThisTurn: 0,
        discard: [],
        version: 1
    });
    return { roomId };
});
exports.joinRoom = (0, https_1.onCall)({ region: "asia-south1", minInstances: 1 }, async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError("unauthenticated", "User must be logged in");
    }
    const userId = request.auth.uid;
    const roomId = request.data.roomId;
    const roomRef = db.collection("rooms").doc(roomId);
    return db.runTransaction(async (transaction) => {
        const roomDoc = await transaction.get(roomRef);
        if (!roomDoc.exists)
            throw new https_1.HttpsError("not-found", "Room not found");
        const data = roomDoc.data();
        if (data.status !== "waiting")
            throw new https_1.HttpsError("failed-precondition", "Game already started");
        if (data.playerIds.length >= data.maxPlayers)
            throw new https_1.HttpsError("failed-precondition", "Room is full");
        if (!data.playerIds.includes(userId)) {
            transaction.update(roomRef, {
                playerIds: admin.firestore.FieldValue.arrayUnion(userId)
            });
        }
        return { success: true };
    });
});
exports.startGame = (0, https_1.onCall)({ region: "asia-south1", minInstances: 1 }, async (request) => {
    if (!request.auth)
        throw new https_1.HttpsError("unauthenticated", "User must be logged in");
    const { roomId } = request.data;
    const roomRef = db.collection("rooms").doc(roomId);
    return db.runTransaction(async (transaction) => {
        const roomSnap = await transaction.get(roomRef);
        if (!roomSnap.exists)
            throw new https_1.HttpsError("not-found", "Room not found");
        const roomData = roomSnap.data();
        if (roomData.hostId !== request.auth.uid)
            throw new https_1.HttpsError("permission-denied", "Only host can start");
        const deck = new engine_1.Deck();
        deck.shuffle(roomData.seed);
        const playersData = [];
        for (const pid of roomData.playerIds) {
            playersData.push({
                id: pid,
                name: pid === roomData.hostId ? "Host" : "Player",
                hand: deck.draw(5),
                bank: [],
                properties: {}
            });
        }
        transaction.update(roomRef, {
            status: "playing",
            phase: "playing",
            version: 1,
            turnStartedAt: admin.firestore.FieldValue.serverTimestamp(),
            turnDuration: 30
        });
        transaction.set(roomRef.collection("private").doc("engine"), {
            deck: deck.cardsArray,
            discardPile: []
        });
        for (const p of playersData) {
            transaction.set(roomRef.collection("players").doc(p.id), p);
        }
        return { success: true };
    });
});
exports.playMove = (0, https_1.onCall)({ region: "asia-south1", minInstances: 1 }, async (request) => {
    const { roomId, action, moveId, move } = request.data;
    const userId = request.auth?.uid;
    if (!userId)
        throw new https_1.HttpsError("unauthenticated", "Login required");
    const inputAction = action || move;
    if (!inputAction)
        throw new https_1.HttpsError("invalid-argument", "Missing action payload");
    return db.runTransaction(async (transaction) => {
        const roomRef = db.collection("rooms").doc(roomId);
        const moveRef = roomRef.collection("moves").doc(moveId);
        const moveSnap = await transaction.get(moveRef);
        if (moveSnap.exists)
            return { success: true, duplicated: true };
        const roomSnap = await transaction.get(roomRef);
        const roomData = roomSnap.data();
        const privateRef = roomRef.collection("private").doc("engine");
        const privateSnap = await transaction.get(privateRef);
        const privateData = privateSnap.data();
        const players = [];
        for (const pid of roomData.playerIds) {
            const pSnap = await transaction.get(roomRef.collection("players").doc(pid));
            players.push(pSnap.data());
        }
        const engineState = {
            version: roomData.version || 0,
            players: players,
            currentTurnIndex: roomData.playerIds.indexOf(roomData.currentTurn),
            actionsPlayedThisTurn: roomData.actionsPlayedThisTurn || 0,
            winner: roomData.winner
        };
        if (roomData.pendingAction)
            engineState.pendingAction = roomData.pendingAction;
        const engineAction = { ...inputAction, playerId: userId };
        const { engineReducer, Deck } = require('engine');
        let nextState = engineReducer(engineState, engineAction);
        const deck = new Deck();
        deck.setCards(privateData.deck || []);
        if (engineAction.type === 'END_TURN') {
            const drawCardsAction = {
                type: 'DRAW_CARDS',
                cards: deck.draw(2)
            };
            nextState = engineReducer(nextState, drawCardsAction);
        }
        const roomUpdates = {
            version: nextState.version,
            actionsPlayedThisTurn: nextState.actionsPlayedThisTurn,
            currentTurn: roomData.playerIds[nextState.currentTurnIndex],
        };
        if (nextState.pendingAction !== undefined)
            roomUpdates.pendingAction = nextState.pendingAction;
        else
            roomUpdates.pendingAction = admin.firestore.FieldValue.delete();
        if (nextState.winner)
            roomUpdates.winner = nextState.winner;
        if (roomUpdates.currentTurn !== roomData.currentTurn) {
            roomUpdates.turnStartedAt = admin.firestore.FieldValue.serverTimestamp();
        }
        transaction.set(moveRef, { timestamp: admin.firestore.FieldValue.serverTimestamp() });
        transaction.update(roomRef, roomUpdates);
        transaction.update(privateRef, { deck: deck.cardsArray, discardPile: privateData.discardPile || [] });
        for (const p of nextState.players) {
            transaction.update(roomRef.collection("players").doc(p.id), p);
        }
        return { success: true };
    });
});
exports.joinMatchQueue = (0, https_1.onCall)({ region: "asia-south1", minInstances: 1 }, async (request) => {
    const userId = request.auth?.uid;
    if (!userId)
        throw new https_1.HttpsError("unauthenticated", "User must be logged in");
    const queueRef = db.collection("matchQueue");
    return db.runTransaction(async (transaction) => {
        const available = await transaction.get(queueRef.limit(1));
        if (available.empty) {
            transaction.set(queueRef.doc(userId), {
                userId,
                joinedAt: admin.firestore.FieldValue.serverTimestamp()
            });
            return { status: "queued" };
        }
        else {
            const opponent = available.docs[0].data();
            transaction.delete(queueRef.doc(opponent.userId));
            const roomId = Math.random().toString(36).substring(2, 8).toUpperCase();
            transaction.set(db.collection("rooms").doc(roomId), {
                hostId: opponent.userId,
                status: "waiting",
                maxPlayers: 2,
                playerIds: [opponent.userId, userId],
                currentTurn: opponent.userId,
                createdAt: admin.firestore.FieldValue.serverTimestamp(),
                seed: roomId,
                version: 1
            });
            return { status: "matched", roomId };
        }
    });
});
exports.leaveMatchQueue = (0, https_1.onCall)({ region: "asia-south1", minInstances: 1 }, async (request) => {
    const userId = request.auth?.uid;
    if (!userId)
        throw new https_1.HttpsError("unauthenticated", "User must be logged in");
    await db.collection("matchQueue").doc(userId).delete();
    return { success: true };
});
exports.checkTurnTimeout = (0, scheduler_1.onSchedule)({
    schedule: "every 1 minutes",
    region: "asia-south1"
}, async (event) => {
    const now = Date.now();
    const roomsSnap = await db.collection("rooms").where("status", "==", "playing").get();
    for (const roomDoc of roomsSnap.docs) {
        const roomData = roomDoc.data();
        const turnStartedAt = roomData.turnStartedAt?.toMillis() || 0;
        const turnDuration = (roomData.turnDuration || 30) * 1000;
        if (now - turnStartedAt > turnDuration) {
            await db.runTransaction(async (transaction) => {
                const roomRef = db.collection("rooms").doc(roomDoc.id);
                const freshSnap = await transaction.get(roomRef);
                const freshData = freshSnap.data();
                if (freshData.status !== "playing" || freshData.currentTurn !== roomData.currentTurn)
                    return;
                const privateRef = roomRef.collection("private").doc("engine");
                const [privateSnap, playersSnap] = await Promise.all([
                    transaction.get(privateRef),
                    transaction.get(roomRef.collection("players"))
                ]);
                const privateData = privateSnap.data();
                const players = playersSnap.docs.map(doc => doc.data());
                const engineState = {
                    version: freshData.version || 0,
                    players: players,
                    currentTurnIndex: freshData.playerIds.indexOf(freshData.currentTurn),
                    actionsPlayedThisTurn: freshData.actionsPlayedThisTurn || 0,
                    winner: freshData.winner
                };
                if (freshData.pendingAction)
                    engineState.pendingAction = freshData.pendingAction;
                const { engineReducer, Deck } = require('engine');
                const timeoutAction = { type: 'END_TURN', playerId: freshData.currentTurn };
                let nextState = engineReducer(engineState, timeoutAction);
                const deck = new Deck();
                deck.setCards(privateData.deck || []);
                const drawCardsAction = {
                    type: 'DRAW_CARDS',
                    cards: deck.draw(2)
                };
                nextState = engineReducer(nextState, drawCardsAction);
                const roomUpdates = {
                    version: nextState.version,
                    actionsPlayedThisTurn: nextState.actionsPlayedThisTurn,
                    currentTurn: freshData.playerIds[nextState.currentTurnIndex],
                    turnStartedAt: admin.firestore.FieldValue.serverTimestamp(),
                };
                if (nextState.pendingAction !== undefined)
                    roomUpdates.pendingAction = nextState.pendingAction;
                else
                    roomUpdates.pendingAction = admin.firestore.FieldValue.delete();
                if (nextState.winner)
                    roomUpdates.winner = nextState.winner;
                transaction.update(roomRef, roomUpdates);
                transaction.update(privateRef, { deck: deck.cardsArray, discardPile: privateData.discardPile || [] });
                for (const p of nextState.players) {
                    transaction.update(roomRef.collection("players").doc(p.id), p);
                }
                console.log(`Timeout processed for room ${roomDoc.id}. Turn passed from ${freshData.currentTurn} to ${roomUpdates.currentTurn}`);
            });
        }
    }
});
//# sourceMappingURL=index.js.map