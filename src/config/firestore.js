'use strict';

const { Firestore } = require('@google-cloud/firestore');
const logger = require('../utils/logger');

const db = new Firestore({
  projectId: process.env.GCP_PROJECT_ID,
  ...(process.env.GOOGLE_APPLICATION_CREDENTIALS && { keyFilename: process.env.GOOGLE_APPLICATION_CREDENTIALS }),
});

async function connect() {
  logger.info(`Firestore connected — project: ${process.env.GCP_PROJECT_ID}`);
}

const COLLECTIONS = {
  USERS: 'users',
  TRACKS: 'tracks',
  ALBUMS: 'albums',
  ARTISTS: 'artists',
  PLAYLISTS: 'playlists',
  LIKES: 'likes',
  HISTORY: 'listening_history',
  FOLLOWS: 'follows',
};

module.exports = { db, connect, COLLECTIONS };
