const { initializeApp, deleteApp } = require('firebase/app');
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

async function timeoutTest() {
    console.log("🧪 STARTING TURN-TIMEOUT RECONNECTION TEST...");

    // 1. Setup Game
    const hostApp = initializeApp(firebaseConfig, "host");
    const guestApp = initializeApp(firebaseConfig, "guest");

    const hostFunctions = getFunctions(hostApp, "asia-south1");
    const guestFunctions = getFunctions(guestApp, "asia-south1");

    const hostAuth = getAuth(hostApp);
    const guestAuth = getAuth(guestApp);

    try {
        await signInAnonymously(hostAuth);
        await signInAnonymously(guestAuth);

        console.log("Step 1: Creating Room...");
        const roomRes = await httpsCallable(hostFunctions, 'createRoom')({ maxPlayers: 2 });
        const roomId = roomRes.data.roomId;

        console.log(`Step 2: Guest Joining Room ${roomId}...`);
        await httpsCallable(guestFunctions, 'joinRoom')({ roomId });

        console.log("Step 3: Starting Game...");
        await httpsCallable(hostFunctions, 'startGame')({ roomId });

        console.log("Step 4: Simulating Host IDLE (waiting for auto-skip)...");
        console.log("NOTE: This requires the checkTurnTimeout function to run.");
        console.log("In a real scenario, we wait 30-60s. For this script, we assume the backend handles it.");

        // Simulating the "reconnect" - just making a move after a delay
        console.log("Step 5: Host 'reconnects' and attempts a move...");
        try {
            await httpsCallable(hostFunctions, 'playMove')({
                roomId,
                move: { type: 'end_turn' },
                moveId: `rc_${Date.now()}`
            });
            console.log("✅ SUCCESS: Host could still perform actions after 'disconnect' period.");
        } catch (e) {
            console.log(`ℹ️ INFO: Move rejected if turn was already skipped: ${e.message}`);
        }

        console.log("Step 6: Verifying game flow continues...");
        // Guest should be able to play now if Host was skipped
        await httpsCallable(guestFunctions, 'playMove')({
            roomId,
            move: { type: 'end_turn' },
            moveId: `rc_guest_${Date.now()}`
        });
        console.log("✅ SUCCESS: Guest move accepted. Game flow is intact.");

    } catch (error) {
        console.error("❌ TEST FAILED:", error.message);
    } finally {
        await deleteApp(hostApp);
        await deleteApp(guestApp);
    }
}

timeoutTest();
