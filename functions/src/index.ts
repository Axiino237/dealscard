import { onCall, HttpsError } from "firebase-functions/v2/https";
import { onSchedule } from "firebase-functions/v2/scheduler";
import * as admin from "firebase-admin";
import { Deck, engineReducer, EngineAction } from "engine";

admin.initializeApp();
const db = admin.firestore();

export const createRoom = onCall({ region: "asia-south1", minInstances: 1 }, async (request) => {
    if (!request.auth) {
        throw new HttpsError("unauthenticated", "User must be logged in");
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

export const joinRoom = onCall({ region: "asia-south1", minInstances: 1 }, async (request) => {
    if (!request.auth) {
        throw new HttpsError("unauthenticated", "User must be logged in");
    }

    const userId = request.auth.uid;
    const roomId = request.data.roomId;

    const roomRef = db.collection("rooms").doc(roomId);

    return db.runTransaction(async (transaction) => {
        const roomDoc = await transaction.get(roomRef);
        if (!roomDoc.exists) throw new HttpsError("not-found", "Room not found");

        const data = roomDoc.data()!;
        if (data.status !== "waiting") throw new HttpsError("failed-precondition", "Game already started");
        if (data.playerIds.length >= data.maxPlayers) throw new HttpsError("failed-precondition", "Room is full");

        if (!data.playerIds.includes(userId)) {
            transaction.update(roomRef, {
                playerIds: admin.firestore.FieldValue.arrayUnion(userId)
            });
        }
        return { success: true };
    });
});

export const startGame = onCall({ region: "asia-south1", minInstances: 1 }, async (request) => {
    if (!request.auth) throw new HttpsError("unauthenticated", "User must be logged in");

    const { roomId } = request.data;
    const roomRef = db.collection("rooms").doc(roomId);

    return db.runTransaction(async (transaction) => {
        const roomSnap = await transaction.get(roomRef);
        if (!roomSnap.exists) throw new HttpsError("not-found", "Room not found");

        const roomData = roomSnap.data()!;
        if (roomData.hostId !== request.auth!.uid) throw new HttpsError("permission-denied", "Only host can start");

        const deck = new Deck();
        deck.shuffle(roomData.seed);

        const playersData: any[] = [];
        for (const pid of roomData.playerIds) {
            playersData.push({
                id: pid,
                name: pid === roomData.hostId ? "Host" : "Player", // Could fetch real names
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

        // Store deck in private subcollection
        transaction.set(roomRef.collection("private").doc("engine"), {
            deck: deck.cardsArray,
            discardPile: []
        });

        // Use standard GameState structure for the players subcollection if we wanted, 
        // but here we match the current subcollection pattern
        for (const p of playersData) {
            transaction.set(roomRef.collection("players").doc(p.id), p);
        }

        return { success: true };
    });
});

export const playMove = onCall({ region: "asia-south1", minInstances: 1 }, async (request) => {
    // Note: expecting UI to pass an 'action' property now, but fallback to 'move' for transition
    const { roomId, action, moveId, move } = request.data;
    const userId = request.auth?.uid;
    if (!userId) throw new HttpsError("unauthenticated", "Login required");

    // Use the action provided directly by UI
    const inputAction = action || move;

    if (!inputAction) throw new HttpsError("invalid-argument", "Missing action payload");

    return db.runTransaction(async (transaction) => {
        const roomRef = db.collection("rooms").doc(roomId);
        const moveRef = roomRef.collection("moves").doc(moveId);

        // 1. Idempotency Check (Subcollection)
        const moveSnap = await transaction.get(moveRef);
        if (moveSnap.exists) return { success: true, duplicated: true };

        const roomSnap = await transaction.get(roomRef);
        const roomData = roomSnap.data()!;

        // 2. Load Hidden Engine State
        const privateRef = roomRef.collection("private").doc("engine");
        const privateSnap = await transaction.get(privateRef);
        const privateData = privateSnap.data()!;

        // 3. Load Player States
        const players: any[] = [];
        for (const pid of roomData.playerIds) {
            const pSnap = await transaction.get(roomRef.collection("players").doc(pid));
            players.push(pSnap.data());
        }

        // 4. Construct Engine State
        const engineState: any = {
            version: roomData.version || 0,
            players: players,
            currentTurnIndex: roomData.playerIds.indexOf(roomData.currentTurn),
            actionsPlayedThisTurn: roomData.actionsPlayedThisTurn || 0,
            winner: roomData.winner
        };
        // Add pendingAction if it exists
        if (roomData.pendingAction) engineState.pendingAction = roomData.pendingAction;

        // 5. Enforce Security & Run Shared Engine
        const engineAction = { ...inputAction, playerId: userId };

        // Pull in the engineReducer
        const { engineReducer, Deck } = require('engine');
        let nextState = engineReducer(engineState, engineAction);

        // 6. Server Adapter Side Effects (Deck Processing)
        const deck = new Deck();
        deck.setCards(privateData.deck || []);

        if (engineAction.type === 'END_TURN') {
            const drawCardsAction = {
                type: 'DRAW_CARDS',
                cards: deck.draw(2)
            };
            nextState = engineReducer(nextState, drawCardsAction);
        }

        // 7. Split back into subcollections
        const roomUpdates: any = {
            version: nextState.version,
            actionsPlayedThisTurn: nextState.actionsPlayedThisTurn,
            currentTurn: roomData.playerIds[nextState.currentTurnIndex],
        };

        if (nextState.pendingAction !== undefined) roomUpdates.pendingAction = nextState.pendingAction;
        else roomUpdates.pendingAction = admin.firestore.FieldValue.delete();

        if (nextState.winner) roomUpdates.winner = nextState.winner;

        if (roomUpdates.currentTurn !== roomData.currentTurn) {
            roomUpdates.turnStartedAt = admin.firestore.FieldValue.serverTimestamp();
        }

        // 8. Commit
        transaction.set(moveRef, { timestamp: admin.firestore.FieldValue.serverTimestamp() });
        transaction.update(roomRef, roomUpdates);
        transaction.update(privateRef, { deck: deck.cardsArray, discardPile: privateData.discardPile || [] });

        for (const p of nextState.players) {
            transaction.update(roomRef.collection("players").doc(p.id), p);
        }

        return { success: true };
    });
});

export const joinMatchQueue = onCall({ region: "asia-south1", minInstances: 1 }, async (request) => {
    const userId = request.auth?.uid;
    if (!userId) throw new HttpsError("unauthenticated", "User must be logged in");

    const queueRef = db.collection("matchQueue");

    return db.runTransaction(async (transaction) => {
        const available = await transaction.get(queueRef.limit(1));

        if (available.empty) {
            transaction.set(queueRef.doc(userId), {
                userId,
                joinedAt: admin.firestore.FieldValue.serverTimestamp()
            });
            return { status: "queued" };
        } else {
            const opponent = available.docs[0].data();
            transaction.delete(queueRef.doc(opponent.userId));

            // Create Room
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

export const leaveMatchQueue = onCall({ region: "asia-south1", minInstances: 1 }, async (request) => {
    const userId = request.auth?.uid;
    if (!userId) throw new HttpsError("unauthenticated", "User must be logged in");

    await db.collection("matchQueue").doc(userId).delete();
    return { success: true };
});

export const checkTurnTimeout = onSchedule({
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
                const freshData = freshSnap.data()!;

                if (freshData.status !== "playing" || freshData.currentTurn !== roomData.currentTurn) return;

                // 1. Load Hidden Engine State & Player States
                const privateRef = roomRef.collection("private").doc("engine");
                const [privateSnap, playersSnap] = await Promise.all([
                    transaction.get(privateRef),
                    transaction.get(roomRef.collection("players"))
                ]);

                const privateData = privateSnap.data()!;
                const players = playersSnap.docs.map(doc => doc.data());

                // 2. Construct Engine State
                const engineState: any = {
                    version: freshData.version || 0,
                    players: players,
                    currentTurnIndex: freshData.playerIds.indexOf(freshData.currentTurn),
                    actionsPlayedThisTurn: freshData.actionsPlayedThisTurn || 0,
                    winner: freshData.winner
                };
                if (freshData.pendingAction) engineState.pendingAction = freshData.pendingAction;

                // 3. Run Shared Engine (Force End Turn)
                const { engineReducer, Deck } = require('engine');
                const timeoutAction = { type: 'END_TURN', playerId: freshData.currentTurn };
                let nextState = engineReducer(engineState, timeoutAction);

                // 4. Server Adapter Side Effects (Deck Processing for NEXT turn Start)
                const deck = new Deck();
                deck.setCards(privateData.deck || []);

                // Standard rules: Draw 2 at start of every turn transition
                const drawCardsAction = {
                    type: 'DRAW_CARDS',
                    cards: deck.draw(2)
                };
                nextState = engineReducer(nextState, drawCardsAction);

                // 5. Commit Updates
                const roomUpdates: any = {
                    version: nextState.version,
                    actionsPlayedThisTurn: nextState.actionsPlayedThisTurn,
                    currentTurn: freshData.playerIds[nextState.currentTurnIndex],
                    turnStartedAt: admin.firestore.FieldValue.serverTimestamp(),
                };

                if (nextState.pendingAction !== undefined) roomUpdates.pendingAction = nextState.pendingAction;
                else roomUpdates.pendingAction = admin.firestore.FieldValue.delete();

                if (nextState.winner) roomUpdates.winner = nextState.winner;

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
