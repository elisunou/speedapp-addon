'use strict';

const https  = require('https');
const config = require('./config');

const BASE_URL   = 'https://speedapp.io';
const tokenCache = new Map();

// ─── HTTP GET JSON ────────────────────────────────────────────────
function httpGet(url, headers = {}) {
    return new Promise((resolve, reject) => {
        const req = https.get(url, { timeout: config.REQUEST_TIMEOUT, headers }, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                if (res.statusCode === 401) return reject(new Error('Token invalid (401)'));
                if (res.statusCode === 403) return reject(new Error('Acces interzis (403)'));
                if (res.statusCode === 429) return reject(new Error('Rate limit (429)'));
                if (res.statusCode !== 200) return reject(new Error(`HTTP ${res.statusCode}`));
                try { resolve(JSON.parse(data)); } catch { resolve(data); }
            });
        });
        req.on('error', reject);
        req.on('timeout', () => { req.destroy(); reject(new Error('Timeout')); });
    });
}

// ─── HTTP POST ────────────────────────────────────────────────────
function httpPost(path, body) {
    return new Promise((resolve, reject) => {
        const payload = JSON.stringify(body);
        const opts = {
            hostname: 'speedapp.io',
            path,
            method:   'POST',
            timeout:  config.REQUEST_TIMEOUT,
            headers:  { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) },
        };
        const req = https.request(opts, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try { resolve({ status: res.statusCode, body: JSON.parse(data) }); }
                catch { resolve({ status: res.statusCode, body: data }); }
            });
        });
        req.on('error', reject);
        req.on('timeout', () => { req.destroy(); reject(new Error('Login timeout')); });
        req.write(payload);
        req.end();
    });
}

// ─── Obtine token (cu cache 1h) ───────────────────────────────────

    async function getToken() {
    if (config.SA_TOKEN) return config.SA_TOKEN;
}

// ─── Auth header ──────────────────────────────────────────────────
async function authHeader() {
    const token = await getToken();
    return { 'Authorization': `Bearer ${token}` };
}

// ─── Search torrente ──────────────────────────────────────────────
async function searchTorrents(imdbId, type, season = null, episode = null) {
    const headers = await authHeader();

    const params = new URLSearchParams({
        imdbId,
        itemsPerPage: '50',
        sort:         'torrent.seeders',
        direction:    'desc',
    });

    if (type === 'series' && season)  params.set('season',  String(season));
    if (type === 'series' && episode) params.set('episode', String(episode));

    const url  = `${BASE_URL}/api/torrent?${params}`;
    console.log(`[SpeedApp] Search: ${imdbId} ${season ? `S${season}E${episode}` : ''}`);

    const data    = await httpGet(url, headers);
    const results = Array.isArray(data) ? data : (data?.data || []);
    console.log(`[SpeedApp] ${results.length} rezultate`);
    return results;
}

// ─── Download .torrent buffer ─────────────────────────────────────
function downloadTorrentBuffer(torrentId) {
    return new Promise(async (resolve, reject) => {
        try {
            const token = await getToken();
            const opts  = {
                hostname: 'speedapp.io',
                path:     `/api/torrent/${torrentId}/download`,
                method:   'GET',
                timeout:  config.REQUEST_TIMEOUT,
                headers:  {
                    'Authorization': `Bearer ${token}`,
                    'Accept':        'application/x-bittorrent',
                },
            };
            const req = https.request(opts, (res) => {
                if (res.statusCode === 403) return reject(new Error('Download interzis (403)'));
                if (res.statusCode === 422) return reject(new Error('Token download necesar (422)'));
                if (res.statusCode !== 200) return reject(new Error(`Download HTTP ${res.statusCode}`));
                const chunks = [];
                res.on('data', c => chunks.push(c));
                res.on('end', () => resolve(Buffer.concat(chunks)));
            });
            req.on('error', reject);
            req.on('timeout', () => { req.destroy(); reject(new Error('Download timeout')); });
            req.end();
        } catch (err) {
            reject(err);
        }
    });
}

module.exports = { searchTorrents, downloadTorrentBuffer, getToken };
