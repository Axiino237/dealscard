const { initializeApp } = require('firebase/app');
const { getFunctions, httpsCallable } = require('firebase/functions');
const { getAuth, signInAnonymously } = require('firebase/auth');

const firebaseConfig = {
    apiKey: "AIzaSyDMQm9OaoH3Y1HdGduJ5Vdmq6kJik1xoho",
    authDomain: "deals-26e8d.firebaseapp.com",
    projectId: "deals-26e8d",
    storageBucket: "deals-26e8d.firebasestorage.app",
    messagingSenderId: "956978883872",
    appId: "1:956978883872:android:a5fa02a9230ad987423b45"
};

const app = initializeApp(firebaseConfig);

let metrics = {
    successCount: 0,
    errorCount: 0,
    latencies: []
};

async function simulatePlayer(role, roomId = null) {
    // Separate app instance per simulated player session
    const appInstance = initializeApp(firebaseConfig, `sim_${role}_${Math.random().toString(36).substring(7)}`);
    const auth = getAuth(appInstance);
    const functionsInstance = getFunctions(appInstance);

    const createRoom = httpsCallable(functionsInstance, 'createRoom');
    const joinRoom = httpsCallable(functionsInstance, 'joinRoom');

    try {
        const start = Date.now();
        const userCredential = await signInAnonymously(auth);
        const userId = userCredential.user.uid;

        let res;
        if (role === 'HOST') {
            res = await createRoom({ maxPlayers: 2 });
            metrics.latencies.push(Date.now() - start);
            metrics.successCount++;
            return res.data.roomId;
        } else {
            await joinRoom({ roomId });
            metrics.latencies.push(Date.now() - start);
            metrics.successCount++;
            return roomId;
        }
    } catch (error) {
        metrics.errorCount++;
        console.error(`[${role}] Error:`, error.message);
        throw error;
    }
}

async function runRoomSimulation(roomIndex) {
    try {
        const roomId = await simulatePlayer('HOST');
        await simulatePlayer('GUEST', roomId);

        console.log(`[ROOM ${roomIndex}] Game Active: ${roomId}`);

        // Re-use host app instance for moves
        const appInstance = initializeApp(firebaseConfig, `sim_moves_${roomIndex}`);
        const functionsInstance = getFunctions(appInstance);
        const playMove = httpsCallable(functionsInstance, 'playMove');

        for (let i = 0; i < 5; i++) {
            const start = Date.now();
            await playMove({
                roomId,
                move: { type: 'end_turn' },
                moveId: `tt_${roomIndex}_${i}_${Date.now()}`
            });
            metrics.latencies.push(Date.now() - start);
            metrics.successCount++;

            // Randomized human-like delay
            await new Promise(r => setTimeout(r, Math.random() * 1500 + 500));
        }
    } catch (error) {
        metrics.errorCount++;
        console.error(`[ROOM ${roomIndex}] Failed:`, error.message);
    }
}

async function main() {
    const CONCURRENT_ROOMS = 20;
    const promises = [];

    console.log("🚀 Starting Stress Test...");
    for (let i = 0; i < CONCURRENT_ROOMS; i++) {
        promises.push(runRoomSimulation(i + 1));
    }

    await Promise.all(promises);

    const avgLatency = metrics.latencies.length > 0
        ? Math.round(metrics.latencies.reduce((a, b) => a + b, 0) / metrics.latencies.length)
        : 0;

    console.log("\n--- TEST RESULTS ---");
    console.log(`Successes: ${metrics.successCount}`);
    console.log(`Errors:    ${metrics.errorCount}`);
    console.log(`Avg Latency: ${avgLatency}ms`);
    console.log("--------------------\n");

    process.exit(0);
}

main();
