# TuneStream API

A production-grade **Music Streaming and Playlist API** inspired by Spotify, built with **Node.js**, **Express**, and **Google Cloud Firestore**. Solves the core engineering challenges of a music platform: three-tier content hierarchy (artists → albums → tracks), playlist management with embedded track metadata, toggle-aware likes, listening history, genre-filtered top charts, and artist follow/unfollow — all on Firestore's real-time, globally distributed document store.

## Problem Statement

Music platforms combine a deep content catalog (artists, albums, tracks) with high-frequency user interactions (plays, likes, follows, playlist edits). Firestore's collection/document model mirrors this hierarchy naturally: artists contain albums, albums contain tracks. Real-time listeners would update play counts across clients without polling. This project demonstrates production Firestore patterns: composite field queries, `array-contains` genre filters, batched counter increments, and server-side ordered queries for charting.

## Features

- **Content Catalog** — Artists, albums, tracks with full metadata and cover art
- **Play Count Tracking** — `playCount` incremented atomically on every track fetch
- **Toggle Likes** — Like/unlike with atomic `likeCount` increment/decrement on the track document
- **Liked Tracks Library** — Stored in dedicated `likes` collection with `likedAt` ordering
- **Playlist Management** — Create playlists; add/remove tracks with embedded metadata (no join on read)
- **Listening History** — Every play event logged with `durationPlayed` and `skipped` flag for analytics
- **Top Charts** — Tracks ordered by `playCount DESC`; filterable by genre using Firestore `array-contains`
- **Artist Follow/Unfollow** — Toggle-aware follow with `followerCount` sync on artist document
- **Search** — Cross-entity search across tracks, artists, albums filtered by play count ranking
- **Public/Private Playlists** — Private playlists gated to owner; public playlists readable by anyone

## Tech Stack

| Layer     | Technology                                 |
|-----------|--------------------------------------------|
| Runtime   | Node.js 18+                                |
| Framework | Express 4                                  |
| Database  | Google Cloud Firestore (`@google-cloud/firestore`) |
| Auth      | JWT                                        |
| Logging   | Winston                                    |

## Getting Started

```bash
git clone https://github.com/Momahmoses/tunestream-api.git
cd tunestream-api
npm install
cp .env.example .env
# Set GCP_PROJECT_ID and GOOGLE_APPLICATION_CREDENTIALS (path to service account JSON)

npm run dev
```

Server starts on `http://localhost:5012`. Firestore collections are created automatically on first write.

## Getting Firestore Credentials

1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Create a project or select existing
3. Enable the Firestore API
4. IAM → Service Accounts → Create Key → JSON
5. Save JSON as `service-account.json` in project root
6. Set `GOOGLE_APPLICATION_CREDENTIALS=./service-account.json` in `.env`

## API Reference

### Auth
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/v1/auth/register` | Register |
| POST | `/api/v1/auth/login` | Login |
| GET | `/api/v1/auth/me` | Current user |

### Catalog
| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/api/v1/catalog/search?q=` | Search tracks/artists/albums | Public |
| POST | `/api/v1/catalog/artists` | Create artist | Auth |
| GET | `/api/v1/catalog/artists/:id` | Get artist + albums | Public |
| POST | `/api/v1/catalog/albums` | Create album | Auth |
| GET | `/api/v1/catalog/albums/:id` | Get album + tracks | Public |
| POST | `/api/v1/catalog/tracks` | Create track | Auth |
| GET | `/api/v1/catalog/tracks/:id` | Get track + play++ | Public |

### Playlists
| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/api/v1/playlists/me` | My playlists | Auth |
| POST | `/api/v1/playlists` | Create playlist | Auth |
| GET | `/api/v1/playlists/:id` | Get playlist | Public (if public) |
| POST | `/api/v1/playlists/:id/tracks` | Add track | Auth |
| DELETE | `/api/v1/playlists/:id/tracks/:trackId` | Remove track | Auth |

### Library
| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/api/v1/library/charts` | Top charts (by genre) | Public |
| POST | `/api/v1/library/likes` | Like/unlike track | Auth |
| GET | `/api/v1/library/likes` | Liked tracks | Auth |
| POST | `/api/v1/library/play` | Record play event | Auth |
| GET | `/api/v1/library/history` | Listening history | Auth |
| POST | `/api/v1/library/follow/:artistId` | Follow/unfollow artist | Auth |

## Firestore Collection Design

```
users/            → /userId  — profile, plan, counters
tracks/           → /trackId — full metadata + playCount, likeCount
albums/           → /albumId — metadata + trackCount
artists/          → /artistId — profile + followerCount, monthlyListeners
playlists/        → /playlistId — metadata + embedded tracks[] array
likes/            → /userId:trackId composite key — like records
listening_history → auto-id — play events with durationPlayed + skipped
follows/          → /userId:artistId — artist follow records
```

## Content Hierarchy

```
Artist
  └── Albums[]
        └── Tracks[]

Track → can exist without an album (singles)
Track → inherits coverUrl from album if not set directly
```

## Architecture

```
src/
├── config/      # Firestore client with GCP project config
├── controllers/ # auth, catalog, playlist, library
├── middleware/  # JWT auth (with optionalAuth for public content), error handler
├── routes/      # auth, catalog, playlist, library
└── utils/       # Winston logger, response helpers
```

## License

MIT — MOMAH MOSES .C.
