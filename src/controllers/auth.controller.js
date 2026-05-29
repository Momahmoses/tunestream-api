'use strict';
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const { db, COLLECTIONS } = require('../config/firestore');
const { success, created, error } = require('../utils/response');

async function register(req, res, next) {
  try {
    const { email, password, username, display_name } = req.body;
    if (!email || !password || !username) return error(res, 'email, password, and username are required.', 400);
    if (password.length < 8) return error(res, 'Password must be at least 8 characters.', 400);

    const existing = await db.collection(COLLECTIONS.USERS).where('email', '==', email).limit(1).get();
    if (!existing.empty) return error(res, 'Email already registered.', 409);

    const id = uuidv4();
    const now = new Date();
    await db.collection(COLLECTIONS.USERS).doc(id).set({
      id, email, passwordHash: await bcrypt.hash(password, 12),
      username, displayName: display_name || username,
      avatarUrl: '', plan: 'free',
      followingCount: 0, followerCount: 0, playlistCount: 0,
      createdAt: now,
    });

    const token = jwt.sign({ id, email, username }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });
    return created(res, { token, user: { id, email, username, displayName: display_name || username } }, 'Account created.');
  } catch (err) { next(err); }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    if (!email || !password) return error(res, 'Email and password are required.', 400);
    const snap = await db.collection(COLLECTIONS.USERS).where('email', '==', email).limit(1).get();
    if (snap.empty) return error(res, 'Invalid credentials.', 401);
    const u = snap.docs[0].data();
    if (!await bcrypt.compare(password, u.passwordHash)) return error(res, 'Invalid credentials.', 401);
    const token = jwt.sign({ id: u.id, email: u.email, username: u.username }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });
    return success(res, { token, user: { id: u.id, email: u.email, username: u.username, displayName: u.displayName, plan: u.plan } });
  } catch (err) { next(err); }
}

async function me(req, res, next) {
  try {
    const doc = await db.collection(COLLECTIONS.USERS).doc(req.user.id).get();
    if (!doc.exists) return error(res, 'User not found.', 404);
    const { passwordHash, ...safe } = doc.data();
    return success(res, safe);
  } catch (err) { next(err); }
}

module.exports = { register, login, me };
