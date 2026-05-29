'use strict';

const { v4: uuidv4 } = require('uuid');
const { db, COLLECTIONS } = require('../config/firestore');
const { success, created, error, paginated } = require('../utils/response');

async function createPlaylist(req, res, next) {
  try {
    const { name, description, visibility } = req.body;
    if (!name?.trim()) return error(res, 'Playlist name is required.', 400);
    const id = uuidv4();
    const now = new Date();
    await db.collection(COLLECTIONS.PLAYLISTS).doc(id).set({ id, ownerId: req.user.id, name: name.trim(), description: description || '', visibility: visibility || 'private', trackCount: 0, followerCount: 0, tracks: [], coverUrl: '', createdAt: now, updatedAt: now });
    await db.collection(COLLECTIONS.USERS).doc(req.user.id).update({ playlistCount: (await db.collection(COLLECTIONS.USERS).doc(req.user.id).get()).data().playlistCount + 1 });
    return created(res, { id, name: name.trim() }, 'Playlist created.');
  } catch (err) { next(err); }
}

async function getPlaylist(req, res, next) {
  try {
    const doc = await db.collection(COLLECTIONS.PLAYLISTS).doc(req.params.playlistId).get();
    if (!doc.exists) return error(res, 'Playlist not found.', 404);
    const pl = doc.data();
    if (pl.visibility === 'private' && pl.ownerId !== req.user?.id) return error(res, 'Access denied.', 403);
    return success(res, pl);
  } catch (err) { next(err); }
}

async function addTrackToPlaylist(req, res, next) {
  try {
    const { track_id } = req.body;
    if (!track_id) return error(res, 'track_id is required.', 400);

    const [plDoc, trackDoc] = await Promise.all([
      db.collection(COLLECTIONS.PLAYLISTS).doc(req.params.playlistId).get(),
      db.collection(COLLECTIONS.TRACKS).doc(track_id).get(),
    ]);
    if (!plDoc.exists || plDoc.data().ownerId !== req.user.id) return error(res, 'Playlist not found or access denied.', 404);
    if (!trackDoc.exists) return error(res, 'Track not found.', 404);

    const pl = plDoc.data();
    if (pl.tracks.some(t => t.trackId === track_id)) return error(res, 'Track already in playlist.', 409);

    const t = trackDoc.data();
    const tracks = [...pl.tracks, { trackId: track_id, title: t.title, artistName: t.artistName, durationSeconds: t.durationSeconds, coverUrl: t.coverUrl, addedAt: new Date() }];
    await db.collection(COLLECTIONS.PLAYLISTS).doc(req.params.playlistId).update({ tracks, trackCount: tracks.length, coverUrl: pl.coverUrl || t.coverUrl || '', updatedAt: new Date() });
    return success(res, {}, 'Track added.');
  } catch (err) { next(err); }
}

async function removeTrackFromPlaylist(req, res, next) {
  try {
    const plDoc = await db.collection(COLLECTIONS.PLAYLISTS).doc(req.params.playlistId).get();
    if (!plDoc.exists || plDoc.data().ownerId !== req.user.id) return error(res, 'Access denied.', 403);
    const pl = plDoc.data();
    const tracks = pl.tracks.filter(t => t.trackId !== req.params.trackId);
    await db.collection(COLLECTIONS.PLAYLISTS).doc(req.params.playlistId).update({ tracks, trackCount: tracks.length, updatedAt: new Date() });
    return success(res, {}, 'Track removed.');
  } catch (err) { next(err); }
}

async function getUserPlaylists(req, res, next) {
  try {
    const snap = await db.collection(COLLECTIONS.PLAYLISTS).where('ownerId', '==', req.user.id).orderBy('createdAt', 'desc').limit(30).get();
    return paginated(res, snap.docs.map(d => { const { tracks, ...meta } = d.data(); return meta; }), {});
  } catch (err) { next(err); }
}

module.exports = { createPlaylist, getPlaylist, addTrackToPlaylist, removeTrackFromPlaylist, getUserPlaylists };
