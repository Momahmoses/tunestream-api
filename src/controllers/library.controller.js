'use strict';

const { v4: uuidv4 } = require('uuid');
const { db, COLLECTIONS } = require('../config/firestore');
const { success, created, error, paginated } = require('../utils/response');

async function likeTrack(req, res, next) {
  try {
    const { track_id } = req.body;
    if (!track_id) return error(res, 'track_id is required.', 400);

    const trackDoc = await db.collection(COLLECTIONS.TRACKS).doc(track_id).get();
    if (!trackDoc.exists) return error(res, 'Track not found.', 404);

    const likeId = `${req.user.id}:${track_id}`;
    const existingLike = await db.collection(COLLECTIONS.LIKES).doc(likeId).get();

    if (existingLike.exists) {
      await db.collection(COLLECTIONS.LIKES).doc(likeId).delete();
      await db.collection(COLLECTIONS.TRACKS).doc(track_id).update({ likeCount: Math.max(0, (trackDoc.data().likeCount || 0) - 1) });
      return success(res, { liked: false }, 'Like removed.');
    }

    await db.collection(COLLECTIONS.LIKES).doc(likeId).set({ id: likeId, userId: req.user.id, trackId: track_id, likedAt: new Date() });
    await db.collection(COLLECTIONS.TRACKS).doc(track_id).update({ likeCount: (trackDoc.data().likeCount || 0) + 1 });
    return created(res, { liked: true }, 'Track liked.');
  } catch (err) { next(err); }
}

async function getLikedTracks(req, res, next) {
  try {
    const snap = await db.collection(COLLECTIONS.LIKES).where('userId', '==', req.user.id).orderBy('likedAt', 'desc').limit(50).get();
    const trackIds = snap.docs.map(d => d.data().trackId);
    if (!trackIds.length) return paginated(res, [], {});

    const tracks = await Promise.all(trackIds.map(id => db.collection(COLLECTIONS.TRACKS).doc(id).get()));
    return paginated(res, tracks.filter(d => d.exists).map(d => d.data()), {});
  } catch (err) { next(err); }
}

async function recordPlay(req, res, next) {
  try {
    const { track_id, duration_played, skipped } = req.body;
    if (!track_id) return error(res, 'track_id is required.', 400);

    const now = new Date();
    await db.collection(COLLECTIONS.HISTORY).add({
      userId: req.user.id, trackId: track_id,
      durationPlayed: duration_played || 0,
      skipped: skipped || false,
      playedAt: now,
    });
    return success(res, {}, 'Play recorded.');
  } catch (err) { next(err); }
}

async function getListeningHistory(req, res, next) {
  try {
    const snap = await db.collection(COLLECTIONS.HISTORY).where('userId', '==', req.user.id).orderBy('playedAt', 'desc').limit(50).get();
    return paginated(res, snap.docs.map(d => d.data()), {});
  } catch (err) { next(err); }
}

async function getTopCharts(req, res, next) {
  try {
    const { genre } = req.query;
    let query = db.collection(COLLECTIONS.TRACKS).orderBy('playCount', 'desc').limit(20);
    if (genre) query = db.collection(COLLECTIONS.TRACKS).where('genres', 'array-contains', genre).orderBy('playCount', 'desc').limit(20);
    const snap = await query.get();
    return paginated(res, snap.docs.map(d => d.data()), { genre: genre || 'all' });
  } catch (err) { next(err); }
}

async function followArtist(req, res, next) {
  try {
    const followId = `${req.user.id}:${req.params.artistId}`;
    const artistDoc = await db.collection(COLLECTIONS.ARTISTS).doc(req.params.artistId).get();
    if (!artistDoc.exists) return error(res, 'Artist not found.', 404);

    const existing = await db.collection(COLLECTIONS.FOLLOWS).doc(followId).get();
    if (existing.exists) {
      await db.collection(COLLECTIONS.FOLLOWS).doc(followId).delete();
      await db.collection(COLLECTIONS.ARTISTS).doc(req.params.artistId).update({ followerCount: Math.max(0, (artistDoc.data().followerCount || 0) - 1) });
      return success(res, { following: false }, 'Unfollowed artist.');
    }
    await db.collection(COLLECTIONS.FOLLOWS).doc(followId).set({ id: followId, userId: req.user.id, artistId: req.params.artistId, followedAt: new Date() });
    await db.collection(COLLECTIONS.ARTISTS).doc(req.params.artistId).update({ followerCount: (artistDoc.data().followerCount || 0) + 1 });
    return created(res, { following: true }, 'Artist followed.');
  } catch (err) { next(err); }
}

module.exports = { likeTrack, getLikedTracks, recordPlay, getListeningHistory, getTopCharts, followArtist };
