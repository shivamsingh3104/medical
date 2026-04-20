const admin = require("firebase-admin");
const path = require("path");

let initialized = false;

// 🔥 INIT FIREBASE (only once)
const initFirebaseAdmin = () => {
  if (initialized) return;

  const serviceAccount = require(path.resolve(
    __dirname,
    "../../serviceAccountKey.json"
  ));

  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });

  initialized = true;

  console.log("🔥 Firebase Project:", serviceAccount.project_id);
  console.log("✅ Firebase connected");
};

// 🔐 AUTH
const getAuth = () => {
  if (!admin.apps.length) {
    throw new Error("Firebase not initialized");
  }
  return admin.auth();
};

// 🗄️ FIRESTORE
const getFirestore = () => {
  if (!admin.apps.length) {
    throw new Error("Firebase not initialized");
  }
  return admin.firestore();
};

module.exports = {
  initFirebaseAdmin,
  getAuth,
  getFirestore,
  admin,
};