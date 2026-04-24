'use strict';

const express  = require('express');
const config   = require('./config');
const { searchTorrents, downloadTorrentBuffer } = require('./speedapp');
const { filterAndSort }    = require('./filtering');
const { getTorrentInfo }   = require('./torrent');
const { getStreamUrl, isRunning } = require('./torrserver');

const app = express();

const MANIFEST = {
    id:          'ro.speedapp.stremio',
    version:     '1.0.0',
    name:        'SpeedApp.io',
    description: 'Torrente de pe SpeedApp.io — tracker privat românesc',
    logo:        'https://speedapp.io/favicon.ico',
    resources:   ['stream'],
    types:       ['movie', 'series'],
    idPrefixes:  ['tt'],
    catalogs:    [],
    behaviorHints: { configurable: false, adult: false },
};

app.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', '*');
    next();
});

app.get('/manifest.json', (req, res) => res.json(MANIFEST));

app.get('/stream/:type/:id.json', async (req, res) => {
    const { type, id } = req.params;
    const parts   = id.split(':');
    const imdbId  = parts[0];
    const season  = parts[1] ? parseInt(parts[1]) : null;
    const episode = parts[2] ? parseInt(parts[2]) : null;

    console.log(`\n[SpeedApp] === ${type} ${id} ===`);

    if (type === 'series' && (!season || !episode)) return res.json({ streams: [] });

    try {
        let results = await searchTorrents(imdbId, type, season, episode);

        if ((!results || results.length === 0) && type === 'series' && season) {
            console.log('[SpeedApp] Fallback pack sezon...');
            results = await searchTorrents(imdbId, type, season, null);
        }

        if (!results || results.length === 0) {
            console.log('[SpeedApp] No results');
            return res.json({ streams: [] });
        }

        const normalized = results.map(t => ({
            name:      t.name || '',
            seeders:   t.seeders || 0,
            size:      t.size   || 0,
            freeleech: t.is_freeleech === true || t.download_volume_factor === 0,
            _id:       t.id,
        }));

        const filtered = filterAndSort(normalized, type);
        if (filtered.length === 0) return res.json({ streams: [] });

        const tsActive = await isRunning();
        console.log(`[SpeedApp] TorrServer: ${tsActive ? 'activ' : 'offline'}`);

        const streams = [];

        for (const torrent of filtered.slice(0, config.MAX_RESULTS)) {
            try {
                const info = await getTorrentInfo(
                    () => downloadTorrentBuffer(torrent._id),
                    season, episode,
                    torrent.name
                );

                if (!info?.infoHash || !/^[a-f0-9]{40}$/i.test(info.infoHash)) continue;

                const infoHash   = info.infoHash.toLowerCase();
                const fileIdx    = info.fileIdx ?? 0;
                const resolution = torrent._resolution || 'SD';
                const size       = torrent._sizeFormatted || '';
                const seeds      = torrent.seeders || 0;
                const freeleech  = torrent.freeleech ? ' 🆓' : '';
                const epLabel    = (type === 'series' && season && episode)
                    ? ` [S${String(season).padStart(2,'0')}E${String(episode).padStart(2,'0')}]`
                    : '';

                let stream;

                if (tsActive) {
                    try {
                        const url = await getStreamUrl(
                            infoHash, fileIdx, torrent.name,
                            info.torrentBuffer, season, episode, type
                        );
                        stream = {
                            url,
                            name:  `SpeedApp\n${resolution}${freeleech}`,
                            title: `${torrent.name}\n👤 ${seeds}   💾 ${size}${epLabel}`,
                            behaviorHints: {
                                notWebReady: false,
                                bingeGroup:  `speedapp|${imdbId}|${resolution}`,
                            },
                        };
                        console.log(`[SpeedApp] ✓ ${resolution} | ${torrent.name.slice(0,50)}`);
                    } catch (tsErr) {
                        console.warn(`[SpeedApp] TS err: ${tsErr.message} → infoHash`);
                        stream = buildFallback(infoHash, fileIdx, resolution, freeleech, epLabel, torrent, seeds, size, imdbId);
                    }
                } else {
                    stream = buildFallback(infoHash, fileIdx, resolution, freeleech, epLabel, torrent, seeds, size, imdbId);
                }

                streams.push(stream);

            } catch (err) {
                console.error(`[SpeedApp] Eroare: ${err.message}`);
            }
        }

        console.log(`[SpeedApp] === ${streams.length} streams ===\n`);
        res.json({ streams });

    } catch (err) {
        console.error(`[SpeedApp] Handler error: ${err.message}`);
        res.json({ streams: [] });
    }
});

function buildFallback(infoHash, fileIdx, resolution, freeleech, epLabel, torrent, seeds, size, imdbId) {
    return {
        infoHash,
        fileIdx,
        name:  `SpeedApp\n${resolution}${freeleech}`,
        title: `${torrent.name}\n👤 ${seeds}   💾 ${size}${epLabel}`,
        sources: [`dht:${infoHash}`],
        behaviorHints: {
            bingeGroup:  `speedapp|${imdbId}|${resolution}`,
            notWebReady: false,
        },
    };
}

const PORT = config.PORT || 7001;
app.listen(PORT, () => {
    console.log(`[SpeedApp] http://localhost:${PORT}/manifest.json`);
    isRunning().then(ok => console.log(`[SpeedApp] TorrServer: ${ok ? '✓ activ' : '✗ offline'}`));
});
