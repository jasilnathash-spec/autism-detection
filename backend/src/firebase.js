require('dotenv').config();
const admin = require('firebase-admin');
const fs = require('fs');
const path = require('path');

if (!admin.apps.length) {
  const credentialFile = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  const options = { storageBucket: process.env.FIREBASE_STORAGE_BUCKET };

  try {
    if (credentialFile) {
      const resolvedCredentialFile = path.resolve(process.cwd(), credentialFile);
      if (!fs.existsSync(resolvedCredentialFile)) {
        throw new Error(`Firebase credentials file not found: ${resolvedCredentialFile}`);
      }
      options.credential = admin.credential.cert(resolvedCredentialFile);
    } else {
      options.credential = admin.credential.applicationDefault();
    }
  } catch (error) {
    console.warn(`Firebase credentials unavailable: ${error.message}`);
    console.warn('Firebase-backed routes will require valid credentials before use.');
  }

  admin.initializeApp(options);
}

const db = admin.firestore();
const auth = admin.auth();
const bucket = admin.storage().bucket();

module.exports = { admin, db, auth, bucket };
