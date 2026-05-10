const DB_NAME = "InterlockDB";
const STORE_NAME = "keyValueStore";
const DB_VERSION = 1;

const dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME);
        }
    };

    request.onsuccess = (event) => {
        resolve(event.target.result);
    };

    request.onerror = (event) => {
        reject("IndexedDB error: " + event.target.errorCode);
    };
});

// --- Session Handling: Clear Data on New Session (Tab Close/Reopen) ---
// We create a promise that resolves once the session check (and clear if needed) is complete.
const initSessionPromise = (async () => {
    try {
        const db = await dbPromise;
        const SESSION_KEY = "IDB_SESSION_ACTIVE";
        const isReportPage = window.location.pathname.toLowerCase().includes("report.html");

        // if (!sessionStorage.getItem(SESSION_KEY) && !isReportPage) {
        if (false) { // DEBUG: FORCE DISABLE CLEARING
            console.log("New session detected (and not report page). Clearing persistent IndexedDB...");
            return new Promise((resolve, reject) => {
                const transaction = db.transaction([STORE_NAME], "readwrite");
                const store = transaction.objectStore(STORE_NAME);
                const request = store.clear();

                request.onsuccess = () => {
                    console.log("IndexedDB cleared.");
                    sessionStorage.setItem(SESSION_KEY, "true");
                    resolve();
                };
                request.onerror = (e) => {
                    console.error("Auto-clear failed:", e);
                    resolve(); // Resolve anyway to allow app to continue
                };
            });
        }
    } catch (e) {
        console.error("Session initialization error:", e);
    }
})();

const dbapi = {
    async setItem(key, value) {
        await initSessionPromise; // Ensure session is ready
        const db = await dbPromise;
        return new Promise((resolve, reject) => {
            const transaction = db.transaction([STORE_NAME], "readwrite");
            const store = transaction.objectStore(STORE_NAME);
            const request = store.put(value, key);

            request.onsuccess = () => resolve();
            request.onerror = () => reject(request.error);
        });
    },

    async getItem(key) {
        await initSessionPromise; // Ensure session is ready
        const db = await dbPromise;
        return new Promise((resolve, reject) => {
            const transaction = db.transaction([STORE_NAME], "readonly");
            const store = transaction.objectStore(STORE_NAME);
            const request = store.get(key);

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    },

    async removeItem(key) {
        await initSessionPromise; // Ensure session is ready
        const db = await dbPromise;
        return new Promise((resolve, reject) => {
            const transaction = db.transaction([STORE_NAME], "readwrite");
            const store = transaction.objectStore(STORE_NAME);
            const request = store.delete(key);

            request.onsuccess = () => resolve();
            request.onerror = () => reject(request.error);
        });
    },

    async clear() {
        // No need to await initSessionPromise here as this is an explicit clear
        const db = await dbPromise;
        return new Promise((resolve, reject) => {
            const transaction = db.transaction([STORE_NAME], "readwrite");
            const store = transaction.objectStore(STORE_NAME);
            const request = store.clear();

            request.onsuccess = () => resolve();
            request.onerror = () => reject(request.error);
        });
    }
};
