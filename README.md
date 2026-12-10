![CI](https://github.com/babeuloula/your_spotify/actions/workflows/ci.yml/badge.svg)
[![Donate](https://img.shields.io/badge/Donate-PayPal-green.svg)](https://www.paypal.com/donate/?hosted_button_id=BLAPT49PK9A8G)

<p align="center">
  <img width="100%" src="docs/screenshots/home-desktop.png" alt="Home page of YourSpotify on desktop">
</p>

<table>
  <tr>
    <td><img src="docs/screenshots/home-mobile.png" alt="Home on mobile" width="190"></td>
    <td><img src="docs/screenshots/tops-mobile.png" alt="Top songs with the rank evolution" width="190"></td>
    <td><img src="docs/screenshots/artist-mobile-dark.png" alt="Artist page in dark mode" width="190"></td>
    <td><img src="docs/screenshots/stats-mobile.png" alt="All stats: weekly time, day and hour heatmap, new songs" width="190"></td>
    <td><img src="docs/screenshots/wrapped-mobile-dark.png" alt="Wrapped as a story" width="190"></td>
  </tr>
</table>

<p align="center"><em>Screenshots taken with fictional data.</em></p>

# Your Spotify

**YourSpotify** is a self-hosted application that tracks what you listen and offers you a dashboard to explore statistics about it!
It's composed of a web server which polls the Spotify API every now and then and a web application on which you can explore your statistics.

> **This is a fork** of [Yooooomi/your_spotify](https://github.com/Yooooomi/your_spotify) (all credit for the project goes to its author).
> It integrates pending upstream pull requests, fixes many upstream issues, adds a French translation and new features.
> See [What's new in this fork](#whats-new-in-this-fork). Docker images are published on the GitHub Container Registry for each release, for `linux/amd64` and `linux/arm64` (see [Installation](#using-docker-compose)).

# What's new in this fork

**A new design**
- A redesigned interface, mobile first: light, dark or system theme, the Archivo and IBM Plex Sans typefaces (self-hosted, no request to Google), a single green accent for what matters, figures you can read at a glance.
- Mobile: a bottom tab bar (Home, Tops, Stats, Search, More) with the mini-player above it, sheets for the period, the menus and the settings. Desktop: a sidebar.
- **Home**: listening time, songs and artists compared with the previous period (▲ ▼ %), listening time per day and per hour with direct annotations, the leading artist and song, the recent history.
- **Tops**: songs, artists, albums, genres and playlists with the **evolution of the rank** against the previous period (▲ 2, ▼ 3, new).
- **Artist page**: rank and its evolution, plays, time and share, rank over the last twelve months, plays per day of the week. Song and album pages built the same way.
- **All stats**: listening time per week next to the previous period, a **day × hour heatmap**, the share of **new songs**, the **concentration** of your listening on your top artists, the **age of the albums** you play.
- **Period selector**: today, last 7 / 30 days, this year, since the beginning, saved periods and custom ranges in a sheet.
- **Wrapped** as a story, one slide at a time, with a share button. **Community** ranked by listening time with the #1 artist of everyone.

**Languages**
- The interface is translated (English, **French**); the language follows the browser or can be chosen per user in *Settings › Language*. Dates, durations and numbers follow the language.

**New features**
- **Wrapped**: a personal yearly recap (top artists, songs, albums, genres, rhythm, longest session, discoveries…), shown as a story.
- **Top genres** page, and a **most / least listened** toggle on the top songs, artists and albums.
- **Artist page**: stats follow the selected period, plus a timeline of the artist's rank among your artists.
- **Community**: users can opt in to let the other users of the instance view their stats (admins can view everyone).
- **Saved date ranges**: the selected period is remembered, custom ranges can be saved with a name.
- **History**: delete plays from the history; export it as **JSON** (Spotify's extended streaming history format) or as a **Last.fm** scrobble CSV.
- **Duplicate songs merged by ISRC**: the same recording released on a single, an album or a deluxe edition counts as one song (album stats still count per release). Existing data can be migrated, see [Merging duplicate songs](#merging-duplicate-songs-isrc).
- Search ignores case, accents and special characters; listening durations are shown in hours and minutes.
- "Open in Spotify" links and Spotify attribution.
- **Playlists**: a **Top playlists** page and a playlist blacklist (based on the playback context, so only for plays recorded by the app, not for imported history); create a playlist from your top songs with a **minimum play count**.
- **Album page** shows the full tracklist with your play count per song; the **community** page has a listening time leaderboard (opted-in users only).
- **Player bar** (current playback with play/pause/previous/next), **add to queue**, multi-select in the history, followed artists indicator.
- **Liked songs playlist** (opt-in, *Settings › Liked songs playlist*): your liked songs are kept in sync, daily or on demand, in a public playlist you can share.
- Option to **count featured artists**: every credited artist of a song counts in the artist and genre stats, not only the main one.
- Import the Spotify export **.zip** directly (the kind of export is detected, no need to choose it), with live import progress, a configurable minimum listening time, and automatic retries after temporary errors (Spotify rate limit or outage, network, restart); admins get a **server logs** page (secrets redacted).

**Fixes and robustness**
- No more login loop or hanging requests when Spotify refuses a user or rate limits the application; expired Spotify authorizations (6 months) are detected and the user is asked to reconnect.
- The sync loop can no longer get stuck after a database or network error (Spotify requests time out after 30 s).
- Imports: plays are no longer dropped when a Spotify lookup fails, current export files (podcasts, videos) no longer fail the whole import, no more duplicate key errors, blacklisted artists are respected.
- Large histories: aggregations can use disk, plays are indexed by user and date, stats responses are cached (30 min, invalidated on any new play).
- Charts: titles and labels no longer cut off, y axis from 0, long numbers wrap.
- Missing artists and albums are repaired at startup and no longer break pages (shown as "Unknown"); missing global preferences are recreated instead of breaking the login; startup works with a MongoDB user without admin rights (e.g. Atlas).
- Playlists are created with Spotify's current playlist items API.

**Deployment**
- The player bar, followed artists and liked songs playlist need extra Spotify permissions: existing users must **log out and log in again** once to enable them.
- Multi-arch images (`amd64` / `arm64`) published on `ghcr.io` for each release.
- Node 24 LTS images, running as a **non-root** user; the web container listens on IPv6 when available.
- `GET /health` endpoint, optional login rate limit, optional URL prefix (`CLIENT_BASE_PATH`), versioned `variables.js` (no stale `API_ENDPOINT` in browser caches).

# Table of contents

- [What's new in this fork](#whats-new-in-this-fork)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
  - [Using docker](#using-docker-compose)
  - [Installing locally](#installing-locally-not-recommended)
  - [Environment](#environment)
  - [Health check](#health-check)
  - [Advanced CORS settings](#advanced-cors-settings)
  - [Behind an HTTP proxy](#behind-an-http-proxy)
- [Creating the Spotify application](#creating-the-spotify-application)
- [Importing past history](#importing-past-history)
  - [Supported import methods](#supported-import-methods)
    - [Privacy data](#privacy-data)
    - [Full privacy data](#full-privacy-data-recommended)
  - [Troubleshoot](#troubleshoot)
  - [Merging duplicate songs (ISRC)](#merging-duplicate-songs-isrc)
- [Exporting your history](#exporting-your-history)
- [FAQ](#faq)
- [External guides](#external-guides)
- [Contributing](#contributing)
- [Sponsoring](#sponsoring)

# Prerequisites

1. You have to own a Spotify application ID that you can create through their [dashboard](https://developer.spotify.com/dashboard/applications).
2. You need to provide the **Server** environment the **public** AND **secret** key of the application (cf. [Installation](#installation)).
3. You need to provide an **authorized** redirect URI to the `docker-compose` file.

> A tutorial is available at the end of this readme.

# Installation

## Using `docker-compose`

Images are published on the GitHub Container Registry for each [release](https://github.com/babeuloula/your_spotify/releases), as multi-architecture images (`linux/amd64` and `linux/arm64`, Docker pulls the one matching your machine):
`ghcr.io/babeuloula/your_spotify_server` and `ghcr.io/babeuloula/your_spotify_client`, tagged `latest`, `X.Y` and `X.Y.Z`.
The upstream images (`yooooomi/your_spotify_server` / `yooooomi/your_spotify_client`) do **not** contain the changes of this fork.

```yml
services:
  server:
    image: ghcr.io/babeuloula/your_spotify_server:latest
    restart: always
    ports:
      - "8080:8080"
    links:
      - mongo
    depends_on:
      - mongo
    environment:
      API_ENDPOINT: http://127.0.0.1:8080 # This MUST be included as a valid URL in the spotify dashboard (see below)
      CLIENT_ENDPOINT: http://127.0.0.1:3000
      SPOTIFY_PUBLIC: __your_spotify_client_id__
      SPOTIFY_SECRET: __your_spotify_secret__
    volumes:
      # Uploaded import files, kept so that an interrupted import can resume
      - your_spotify_imports:/tmp/imports

  web:
    image: ghcr.io/babeuloula/your_spotify_client:latest
    restart: always
    ports:
      - "3000:3000"
    environment:
      API_ENDPOINT: http://127.0.0.1:8080

  mongo:
    container_name: mongo
    image: mongo:8
    volumes:
      - ./your_spotify_db:/data/db

volumes:
  your_spotify_imports:
```

Update with `docker compose pull && docker compose up -d`.

To run unreleased changes, build the images from the repository instead: replace each `image:` line by

```yml
    build:
      context: https://github.com/babeuloula/your_spotify.git#master
      dockerfile: Dockerfile.server.production # Dockerfile.client.production for web
```

and update with `docker compose build --pull && docker compose up -d`.

### Publishing a release (maintainers)

Releases are fully automated by the *Release* workflow, started in either of these ways:
- from the Actions tab: *Release › Run workflow* with a version (e.g. `1.21.0`); it tags the head of `master`;
- by pushing a tag (`git tag 1.21.0 && git push origin 1.21.0`), or by creating a release with a new tag in the GitHub UI.

It creates the GitHub release with generated notes (if it doesn't exist), sets the version of the packages from the tag (nothing to bump beforehand) and builds both images on native amd64 and arm64 runners, pushing `X.Y.Z`, `X.Y` and `latest`. Versions with a suffix (`1.21.0-rc.1`) are published as pre-releases and only get their exact tag. A `v` prefix is accepted.

## Installing locally (not recommended)

You can follow the instructions [here](https://github.com/Yooooomi/your_spotify/blob/master/LOCAL_INSTALL.md). Note that you will still have to do the steps below.

## Environment

| Key | Default value (if any) | Description |
| :--- | :--- | :--- |
| CLIENT_ENDPOINT       | REQUIRED | The endpoint of your web application |
| API_ENDPOINT          | REQUIRED | The endpoint of your server, may contain a path if it is served under a prefix (e.g. `https://example.com/spotify-api`, the reverse proxy may forward the prefix or strip it) |
| SPOTIFY_PUBLIC        | REQUIRED | The public key of your Spotify application (cf [Creating the Spotify Application](#creating-the-spotify-application)) |
| SPOTIFY_SECRET        | REQUIRED | The secret key of your Spotify application (cf [Creating the Spotify Application](#creating-the-spotify-application)) |
| TIMEZONE              | Europe/Paris | The timezone of your stats, only affects read requests since data is saved with UTC time |
| MONGO_ENDPOINT        | mongodb://mongo:27017/your_spotify | The endpoint of the Mongo database, where **mongo** is the name of your service in the compose file |
| PROMETHEUS_USERNAME             | _not defined_ | Prometheus basic auth username (see [here](https://github.com/Yooooomi/your_spotify/tree/master/apps/server#prometheus)) |
| PROMETHEUS_PASSWORD             | _not defined_ | Prometheus basic auth password |
| LOG_LEVEL             | info | The log level, debug is useful if you encouter any bugs |
| CORS                  | _not defined_ | List of comma-separated origin allowed (not required; defaults to CLIENT_ENDPOINT) |
| COOKIE_VALIDITY_MS    | 30d | Validity time of the session, following [this pattern](https://github.com/vercel/ms). The session is renewed while the app is used, so it only expires after this time without visit |
| MAX_IMPORT_CACHE_SIZE | Infinite | The maximum element in the cache when importing data from an outside source, more cache means less requests to Spotify, resulting in faster imports |
| SPOTIFY_MIN_REQUEST_INTERVAL_MS | 1000 | Minimum delay (ms) between two requests to Spotify. A big import sent at full speed gets the app rate limited by Spotify for up to a day; `0` disables the pacing |
| MONGO_NO_ADMIN_RIGHTS | false | Do not ask for admin right on the Mongo database |
| PORT                  | 8080 | The port of the server, **do not** modify if you're using docker |
| LOGIN_RATE_LIMIT_PER_MINUTE | _not defined_ (disabled) | Maximum login attempts per minute per client IP. Behind a reverse proxy, also set `TRUST_PROXY` or all users will share the same limit |
| TRUST_PROXY           | _not defined_ | Express [trust proxy](https://expressjs.com/en/guide/behind-proxies.html) setting, so the client IP is read from `X-Forwarded-For` (e.g. `1` if the server is behind one reverse proxy) |
| FRAME_ANCESTORS       | _not defined_ | Sites allowed to frame the website, comma separated list of URLs (`i-want-a-security-vulnerability-and-want-to-allow-all-frame-ancestors` to allow every website) |
| CLIENT_BASE_PATH      | _not defined_ | **Web container only.** Path prefix the web application is served under behind a reverse proxy (e.g. `/spotify` for `https://example.com/spotify/`). The proxy may forward the prefix or strip it. `CLIENT_ENDPOINT` must then include it (`https://example.com/spotify`) |

## Health check

`GET /health` on the server answers `200 {"status":"ok","database":"up"}`, or `503 {"status":"error","database":"down"}` when the database cannot be reached. It is public and does not expose any detail, so it can be used by Docker healthchecks or uptime monitors.

## Behind an HTTP proxy

If the server must go through an HTTP proxy to reach Spotify, set on the **server** container `NODE_USE_ENV_PROXY=1` together with the usual `HTTPS_PROXY` / `HTTP_PROXY` (and `NO_PROXY=mongo` if needed): Node.js 24 then routes its requests through the proxy.

## Advanced CORS settings

**Manually specifying CORS configuration is not required for typical deployments.**  
99.9% of users do not need to worry about this, it is handled automatically.

If your use case requires the backend to be used from multiple frontend origins, you can manually adjust the `CORS` variable.
For example, a value of `origin1,origin2` will allow `origin1` and `origin2`.

# Creating the Spotify Application

For **YourSpotify** to work you need to provide a Spotify application **public** AND **secret** to the server environment.
To do so, you need to create a **Spotify application** [here](https://developer.spotify.com/dashboard/applications).

1. Click on **Create app**.
2. Fill out all the information.
3. Set the redirect URI, corresponding to your **server** location on the internet (or your local network) adding the suffix **/oauth/spotify/callback** (**/api/oauth/spotify/callback** if using the [linuxserver](https://github.com/linuxserver/docker-your_spotify) image).
- i.e: `http://127.0.0.1:8080/oauth/spotify/callback` or `https://home.mydomain.com/your_spotify_backend/oauth/spotify/callback`
- Spotify's [redirect URI rules](https://developer.spotify.com/documentation/web-api/concepts/redirect_uri): the URI must use **HTTPS**, except for loopback addresses (`http://127.0.0.1:PORT`, `http://[::1]:PORT`); `localhost` is **not** accepted. The redirect URI must match `API_ENDPOINT` + `/oauth/spotify/callback` exactly, otherwise Spotify answers `INVALID_CLIENT: Invalid redirect URI`.
4. Check **Web API**
5. Check **I understand and agree**
6. Hit **Settings** at the top right corner
7. Copy the **public** and the **secret** key into your `docker-compose` file under the name of `SPOTIFY_PUBLIC` and `SPOTIFY_SECRET`
   respectively.
8. Once you have created your application, Spotify wants you to register the users that will be able to access the application. (You don't need to do that for the account that created the application)
   1. Click the **User Management** button
   2. Enter the required information, a name and the email the user's Spotify account has been created with.
   3. (Optional) You can **Request extension** if you do not want to register the users by hand.

# Importing past history

By default, **YourSpotify** will only retrieve data for the past 24 hours once registered. This is a technical limitation. However, you can import previous data by two ways.

The import process uses cache to limit requests to the Spotify API. By default, the cache size is unlimited, but you can limit is with the `MAX_IMPORT_CACHE_SIZE` env variable in the **server**.

Tracks already in the database (synced, or imported by an earlier attempt) are not asked to Spotify again. Requests to Spotify are spaced out (`SPOTIFY_MIN_REQUEST_INTERVAL_MS`, one per second by default) so that a big history does not get the app blocked: count about one request per distinct track, album and artist. If Spotify still answers with a long rate limit, the server remembers it across restarts and the import resumes once it is over.

## Supported import methods

### Privacy data

> Takes a maximum of 5 days.
> Only gets you the last year of history.

- Request your **privacy data** at Spotify to have access to your history for the past year [here](https://www.spotify.com/us/account/privacy/).
- Head to **Settings › Import the Spotify history**.
- Select the `.zip` archive sent by Spotify, or the files starting with `StreamingHistory`.
- Start your import: the kind of export is detected from the files.

### Full privacy data (recommended)

> Takes a maximum of 30 days.
> Gets you the whole history since the creation of your account.

- Request your **Full privacy data** to have access to your history data since the creation of the account [here](https://www.spotify.com/us/account/privacy/).
- Head to **Settings › Import the Spotify history**.
- Select the `.zip` archive sent by Spotify, or the files starting with `Streaming_History_Audio_`.
- Start your import: the kind of export is detected from the files.

## Troubleshoot

An import can fail:
- If the server reboots.
- If a request fails 10 times in a row.

Failed imports are retried automatically (after a restart, once a Spotify rate limit is over…). The uploaded files are stored in `/tmp/imports` in the server container: **mount a volume there** (`your_spotify_imports` in the example above), otherwise they are lost whenever the container is recreated (`docker compose pull && docker compose up -d`, for instance) and the import cannot resume: it ends with *the import files are missing or unreadable* and is cleaned up. With a bind mount (`./imports:/tmp/imports`), the folder must be writable by the uid `1000` of the container.

A failed import can be retried from **Settings › Import the Spotify history**. Be sure to clean your failed imports if you do not want to retry it as it will remove the files used for it.

It is safer to import data at account creation. Though **YourSpotify** detects duplicates, some may still be inserted.

When Spotify rate limits the application during a long import, the import waits and resumes on its own; the pause and its duration are written in the server logs.

## Merging duplicate songs (ISRC)

New plays are automatically attached to the existing song with the same ISRC. To merge the duplicates already in your database, run the migration (dry-run by default, it only writes a report):

```sh
docker compose exec server node /app/apps/server/build/index.js --merge-tracks-by-isrc
# then, to apply it
docker compose exec server node /app/apps/server/build/index.js --merge-tracks-by-isrc --apply
```

Details in [ISRC_DEDUPLICATION.md](apps/server/ISRC_DEDUPLICATION.md).

# Exporting your history

From *Settings › Export the history* and *Settings › Last.fm*:
- **JSON**: your whole history in Spotify's extended streaming history format (`ts`, `ms_played`, `master_metadata_track_name`…), which can be imported back (it is detected as an extended streaming history). `ms_played` is the length of the song, the actual listening time of each play is not stored.
- **Last.fm**: a CSV for bulk scrobbling tools (e.g. Universal Scrobbler). Last.fm only accepts scrobbles from the last 14 days, hence the *Last 14 days* button.

# FAQ

> How can I block new registrations?

From an admin account, go to the **Settings** page and hit the **Disable new registrations** button.

> Songs don't seem to synchronize anymore.

This can happen if you revoked access on your Spotify account. To re-sync the songs, go to settings and hit the **Relog to Spotify** button.

> The web application is telling me it cannot retrieve global preferences.

This means that your web application can't connect to the backend. Check that your **API_ENDPOINT** env variable is reachable from the device you're using the platform from.

> I get a blank page or I am sent back to the login page after logging in.

- `API_ENDPOINT` must be the **same** URL on the `web` and `server` containers (the URL of the server, not of the web application), and `CLIENT_ENDPOINT` the URL of the web application.
- Do not set `CORS` unless you need several web origins: it defaults to `CLIENT_ENDPOINT`, a wrong value blocks every request.
- Do not use `localhost` (nor `127.0.0.1`) if you browse from another device: use an address or a domain reachable from it, see the [redirect URI rules](#creating-the-spotify-application).

> The server does not start with MongoDB Atlas, or with a user that is not admin (`not authorized on admin`, `not allowed in this atlas tier`).

Set `MONGO_NO_ADMIN_RIGHTS=true` on the server: the automatic MongoDB compatibility upgrade, which needs admin rights, is then skipped.

> How do I change the language?

In *Settings › Language*: *Follow browser* (default), English or Français.

> A specific user does not use the application in the same timezone as the server, how can I set a specific timezone for him?

Any user can set his proper timezone in the settings, it will be used for any computed statistics. The timezone of the device will be used for everything else, such as song history.

# External guides

- [BreadNet](https://breadnet.co.uk/your-spotify-2022) installation tutorial

# Contributing

For issues specific to this fork, open an [issue on the fork](https://github.com/babeuloula/your_spotify/issues). For the project in general, see the [upstream repository](https://github.com/Yooooomi/your_spotify/issues/new/choose).

# Sponsoring

I work on this project on my spare time and try to fix issues as soon as I can. If you feel generous and think this project and my investment are worth a few cents, you can consider sponsoring it with the button on the right, many thanks.

