'use strict';

const { v4: uuidv4 } = require('uuid');
const { db, COLLECTIONS } = require('../config/firestore');
const { success, created, error, paginated } = require('../utils/response');

async function createArtist(req, res, next) {
  try {
    const { name, genres, bio, avatar_url } = req.body;
    if (!name?.trim()) return error(res, 'Artist name is required.', 400);
    const id = uuidv4();
    await db.collection(COLLECTIONS.ARTISTS).doc(id).set({ id, name: name.trim(), genres: genres || [], bio: bio || '', avatarUrl: avatar_url || '', followerCount: 0, monthlyListeners: 0, verified: false, createdAt: new Date() });
    return created(res, { id, name }, 'Artist created.');
  } catch (err) { next(err); }
}

async function createAlbum(req, res, next) {
  try {
    const { title, artist_id, type, release_date, cover_url, genres } = req.body;
    if (!title || !artist_id) return error(res, 'title and artist_id are required.', 400);
    const artist = await db.collection(COLLECTIONS.ARTISTS).doc(artist_id).get();
    if (!artist.exists) return error(res, 'Artist not found.', 404);
    const id = uuidv4();
    await db.collection(COLLECTIONS.ALBUMS).doc(id).set({ id, title, artistId: artist_id, artistName: artist.data().name, type: type || 'album', releaseDate: release_date || null, coverUrl: cover_url || '', genres: genres || [], trackCount: 0, playCount: 0, createdAt: new Date() });
    return created(res, { id, title }, 'Album created.');
  } catch (err) { next(err); }
}

async function createTrack(req, res, next) {
  try {
    const { title, artist_id, album_id, duration_seconds, track_url, genres, explicit } = req.body;
    if (!title || !artist_id || !duration_seconds || !track_url) return error(res, 'title, artist_id, duration_seconds, and track_url are required.', 400);

    const artist = await db.collection(COLLECTIONS.ARTISTS).doc(artist_id).get();
    if (!artist.exists) return error(res, 'Artist not found.', 404);

    let albumData = null;
    if (album_id) {
      const album = await db.collection(COLLECTIONS.ALBUMS).doc(album_id).get();
      if (!album.exists) return error(res, 'Album not found.', 404);
      albumData = album.data();
    }

    const id = uuidv4();
    const now = new Date();
    await db.collection(COLLECTIONS.TRACKS).doc(id).set({
      id, title, artistId: artist_id, artistName: artist.data().name,
      albumId: album_id || null, albumTitle: albumData?.title || null,
      coverUrl: albumData?.coverUrl || '',
      durationSeconds: duration_seconds, trackUrl: track_url,
      genres: genres || [], explicit: explicit || false,
      playCount: 0, likeCount: 0,
      createdAt: now,
    });

    if (album_id) {
      await db.collection(COLLECTIONS.ALBUMS).doc(album_id).update({ trackCount: (albumData.trackCount || 0) + 1 });
    }

    return created(res, { id, title }, 'Track created.');
  } catch (err) { next(err); }
}

async function getTrack(req, res, next) {
  try {
    const doc = await db.collection(COLLECTIONS.TRACKS).doc(req.params.trackId).get();
    if (!doc.exists) return error(res, 'Track not found.', 404);
    await db.collection(COLLECTIONS.TRACKS).doc(req.params.trackId).update({ playCount: (doc.data().playCount || 0) + 1 });
    return success(res, doc.data());
  } catch (err) { next(err); }
}

async function getAlbum(req, res, next) {
  try {
    const doc = await db.collection(COLLECTIONS.ALBUMS).doc(req.params.albumId).get();
    if (!doc.exists) return error(res, 'Album not found.', 404);
    const tracks = await db.collection(COLLECTIONS.TRACKS).where('albumId', '==', req.params.albumId).orderBy('createdAt').get();
    return success(res, { ...doc.data(), tracks: tracks.docs.map(d => d.data()) });
  } catch (err) { next(err); }
}

async function getArtist(req, res, next) {
  try {
    const doc = await db.collection(COLLECTIONS.ARTISTS).doc(req.params.artistId).get();
    if (!doc.exists) return error(res, 'Artist not found.', 404);
    const albums = await db.collection(COLLECTIONS.ALBUMS).where('artistId', '==', req.params.artistId).get();
    return success(res, { ...doc.data(), albums: albums.docs.map(d => d.data()) });
  } catch (err) { next(err); }
}

async function searchCatalog(req, res, next) {
  try {
    const { q, type } = req.query;
    if (!q?.trim() || q.trim().length < 2) return error(res, 'Query must be at least 2 characters.', 400);
    const term = q.trim().toLowerCase();
    const results = {};

    if (!type || type === 'track') {
      const snap = await db.collection(COLLECTIONS.TRACKS).orderBy('playCount', 'desc').limit(50).get();
      results.tracks = snap.docs.map(d => d.data()).filter(t => t.title.toLowerCase().includes(term) || t.artistName.toLowerCase().includes(term)).slice(0, 10);
    }
    if (!type || type === 'artist') {
      const snap = await db.collection(COLLECTIONS.ARTISTS).orderBy('followerCount', 'desc').limit(30).get();
      results.artists = snap.docs.map(d => d.data()).filter(a => a.name.toLowerCase().includes(term)).slice(0, 5);
    }
    if (!type || type === 'album') {
      const snap = await db.collection(COLLECTIONS.ALBUMS).orderBy('playCount', 'desc').limit(30).get();
      results.albums = snap.docs.map(d => d.data()).filter(a => a.title.toLowerCase().includes(term)).slice(0, 5);
    }

    return success(res, results);
  } catch (err) { next(err); }
}

module.exports = { createArtist, createAlbum, createTrack, getTrack, getAlbum, getArtist, searchCatalog };
