'use strict';

const { findEpisodeFileIdx } = require('./matchmaking');

const cache     = new Map();
const CACHE_TTL = 24 * 60 * 60 * 1000;

function parseTorrentBuffer(buf) {
    try {
        const parseTorrent = require('parse-torrent');
        const parsed = parseTorrent(buf);
        if (!parsed?.infoHash || !/^[a-f0-9]{40}$/i.test(parsed.infoHash)) throw new Error('Invalid infoHash');
        return { infoHash: parsed.infoHash.toLowerCase(), files: parsed.files || [], name: parsed.name || '', torrentBuffer: buf };
    } catch (e) {
        console.error('[Torrent] parse failed:', e.message);
        return null;
    }
}

// downloadFn = functie async () => Buffer
async function getTorrentInfo(downloadFn, season = null, episode = null, torrentName = '') {
    const cacheKey = `${torrentName}:${season}:${episode}`;
    const cached   = cache.get(cacheKey);
    if (cached && Date.now() - cached.ts < CACHE_TTL) return cached.data;

    const buf = await downloadFn();
    if (!buf || buf.length < 100 || buf[0] !== 100) throw new Error('Invalid torrent file');

    const parsed = parseTorrentBuffer(buf);
    if (!parsed) throw new Error('Could not parse torrent');

    let fileIdx = 0;
    if (parsed.files.length > 1) {
        if (season && episode) {
            fileIdx = findEpisodeFileIdx(parsed.files, season, episode, torrentName || parsed.name);
        } else {
            fileIdx = parsed.files.reduce((max, f, i) =>
                (f.length || 0) > (parsed.files[max].length || 0) ? i : max, 0);
        }
    }

    const info = { infoHash: parsed.infoHash, fileIdx, torrentBuffer: buf };
    cache.set(cacheKey, { data: info, ts: Date.now() });
    return info;
}

module.exports = { getTorrentInfo };
