'use strict';

const http   = require('http');
const https  = require('https');
const config = require('./config');

function parseTsUrl() {
    const raw = config.TS_URL || 'http://localhost:8090';
    try {
        const u = new URL(raw.trim());
        return {
            protocol: u.protocol,
            hostname: u.hostname,
            port:     parseInt(u.port) || (u.protocol === 'https:' ? 443 : 8090),
            base:     u.origin,
        };
    } catch {
        return { protocol: 'http:', hostname: 'localhost', port: 8090, base: 'http://localhost:8090' };
    }
}

function tsRequest(path, method = 'GET', body = null, headers = {}) {
    const ts  = parseTsUrl();
    const mod = ts.protocol === 'https:' ? https : http;

    return new Promise((resolve, reject) => {
        const opts = { hostname: ts.hostname, port: ts.port, path, method, timeout: 15000, headers };
        const req  = mod.request(opts, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => resolve({ status: res.statusCode, body: data }));
        });
        req.on('error', reject);
        req.on('timeout', () => { req.destroy(); reject(new Error('TorrServer timeout')); });
        if (body) req.write(body);
        req.end();
    });
}

async function isRunning() {
    try {
        const r = await tsRequest('/echo');
        return r.status === 200;
    } catch {
        return false;
    }
}

function buildMagnet(infoHash, name) {
    const trackers = [
        'udp://tracker.opentrackr.org:1337/announce',
        'udp://open.stealth.si:80/announce',
    ].map(t => `&tr=${encodeURIComponent(t)}`).join('');
    const dn = name ? `&dn=${encodeURIComponent(name)}` : '';
    return `magnet:?xt=urn:btih:${infoHash}${dn}${trackers}`;
}

async function uploadTorrent(torrentBuffer, name) {
    const ts       = parseTsUrl();
    const boundary = `----TS${Date.now()}`;
    const fname    = 'torrent.torrent';

    const pre  = Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${fname}"\r\nContent-Type: application/x-bittorrent\r\n\r\n`);
    const post = Buffer.from(`\r\n--${boundary}\r\nContent-Disposition: form-data; name="save"\r\nContent-Type: text/plain\r\n\r\nfalse\r\n--${boundary}\r\nContent-Disposition: form-data; name="title"\r\nContent-Type: text/plain\r\n\r\n${name || ''}\r\n--${boundary}--\r\n`);
    const body = Buffer.concat([pre, torrentBuffer, post]);

    const r = await tsRequest('/torrent/upload', 'POST', body, {
        'Content-Type':   `multipart/form-data; boundary=${boundary}`,
        'Content-Length': body.length,
    });

    if (r.status !== 200 && r.status !== 201) throw new Error(`Upload failed: ${r.status}`);
    try { return JSON.parse(r.body); } catch { return null; }
}

function findFileId(fileStats, season, episode, fallbackIdx) {
    if (!fileStats || fileStats.length === 0) return 0;
    if (fileStats.length === 1) return fileStats[0].id;

    if (season && episode) {
        const s  = String(season).padStart(2, '0');
        const e  = String(episode).padStart(2, '0');
        const rx = new RegExp(`S${s}E${e}(?!\\d)`, 'i');
        const match = fileStats.find(f => rx.test(f.path || ''));
        if (match) return match.id;
    }

    if (fallbackIdx < fileStats.length) return fileStats[fallbackIdx].id;
    return fileStats.reduce((max, f) => f.length > max.length ? f : max).id;
}

async function getStreamUrl(infoHash, fileIdx = 0, name = '', torrentBuffer = null, season = null, episode = null, type = 'movie') {
    const ts     = parseTsUrl();
    let   fileId = fileIdx;

    if (torrentBuffer && torrentBuffer.length > 100) {
        try {
            const status = await uploadTorrent(torrentBuffer, name);
            if (status?.file_stats?.length > 0) {
                fileId = findFileId(status.file_stats, season, episode, fileIdx);
                console.log(`[TS] fileId=${fileId}`);
            }
        } catch (e) {
            console.warn(`[TS] Upload warning: ${e.message}`);
        }
    }

    const magnet   = buildMagnet(infoHash, name);
    const params   = new URLSearchParams();
    params.set('link',  magnet);
    params.set('index', String(fileId));
    params.set('play',  'true');
    params.set('save',  'false');
    if (name) params.set('title', name);
    if (type) params.set('category', type === 'series' ? 'tv' : 'movie');

    return `${ts.base}/stream?${params.toString()}`;
}

module.exports = { getStreamUrl, isRunning };
