const test = require('node:test');
const assert = require('node:assert/strict');
const { mkdtemp, mkdir, writeFile, readFile, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const path = require('node:path');
const { once } = require('node:events');
const vm = require('node:vm');

const workoutContext = vm.createContext({});
vm.runInContext(require('node:fs').readFileSync(path.join(__dirname, '../js/workouts.js'), 'utf8'), workoutContext);
const PRESET_XML = vm.runInContext('PRESET_WORKOUTS.quick_blitz', workoutContext);

test('flat and hilly rides are saved and ranked separately, including legacy modes', async (t) => {
    const dir = await mkdtemp(path.join(tmpdir(), 'loop-kicker-terrain-test-'));
    const ghostDir = path.join(dir, 'ghosts');
    const scoreFile = path.join(dir, 'scores.json');
    await mkdir(ghostDir);
    await writeFile(scoreFile, JSON.stringify([
        { riderName: 'Legacy', workoutKey: 'quick_blitz', resistanceMode: 'easy', score: 50, date: '2020-01-01' },
        { riderName: 'ERG', workoutKey: 'quick_blitz', resistanceMode: 'erg', score: 500, date: '2020-01-01' },
        { riderName: 'Archived rider', workoutKey: 'archive', workoutName: 'Archived workout', resistanceMode: 'easy', score: 123, durationSec: 60, ftp: 200, date: '2020-01-01T00:01:00.000Z', ghostFile: 'old-name.loop-kicker-journey-ghost.json' }
    ]));
    await writeFile(path.join(ghostDir, 'legacy.loop-kicker-journey-ghost.json'), JSON.stringify({
        format: 'loop-kicker-journey-ghost', resistanceMode: 'erg', samples: [[0, 100, 500]]
    }));
    await writeFile(path.join(ghostDir, 'renamed.loop-kicker-journey-ghost.json'), JSON.stringify({
        format: 'loop-kicker-journey-ghost', workoutName: 'Archived workout', recordedAt: '2020-01-01T00:00:00.000Z',
        resistanceMode: 'easy', finalScore: 123, ftp: 200, samples: [[59, 100, 123]]
    }));

    process.env.PORT = '0';
    process.env.GHOSTRIDES_DIR = ghostDir;
    process.env.LOOP_KICKER_SCORES_FILE = scoreFile;
    const { server } = require('../server');
    t.after(async () => {
        await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
        await rm(dir, { recursive: true, force: true });
    });
    if (!server.listening) await once(server, 'listening');
    const base = `http://localhost:${server.address().port}`;

    await t.test('app files and the bonus-game redirect are not cached', async () => {
        for (const route of ['/', '/js/ghost-rides.js', '/css/styles.css', '/version.txt', '/escargozzled/']) {
            const response = await fetch(`${base}${route}`, { headers: { 'If-None-Match': '"old-version"' } });
            assert.equal(response.status, 200, route);
            assert.equal(response.headers.get('cache-control'), 'no-store', route);
            assert.ok((await response.arrayBuffer()).byteLength > 0, route);
        }
        const redirect = await fetch(`${base}/escargozzled`, { redirect: 'manual' });
        assert.equal(redirect.status, 301);
        assert.equal(redirect.headers.get('cache-control'), 'no-store');
    });

    const post = (mode, score, workoutKey = 'quick_blitz', workoutXml = PRESET_XML) => fetch(`${base}/api/ghostrides`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            format: 'loop-kicker-journey-ghost', version: 2, workoutKey,
            workoutXml, riderName: 'Rider', resistanceMode: mode,
            finalScore: score, samples: [[0, 100, score]],
            ...(mode === 'hilly' ? { windProfile: [[0, 2], [0.3, 2]] } : {})
        })
    });
    async function save(mode, score) {
        const response = await post(mode, score);
        assert.equal(response.status, 200);
        return response.json();
    }

    // Uploaded .zwo workouts (or presets with altered XML) are never stored
    assert.equal((await post('flat', 999, 'zwo-1234abcd', '<workout_file/>')).status, 400);
    assert.equal((await post('flat', 999, 'quick_blitz', '<workout_file/>')).status, 400);

    const flat = await save('flat', 100);
    const hilly = await save('hilly', 200);
    assert.equal(flat.entry.resistanceMode, 'flat');
    assert.equal(hilly.entry.resistanceMode, 'hilly');
    const scores = async (mode) => {
        const response = await fetch(`${base}/api/loop-kicker-journey/scores?workoutKey=quick_blitz&resistanceMode=${mode}`);
        assert.equal(response.status, 200);
        return response.json();
    };
    assert.deepEqual((await scores('flat')).top.map((entry) => entry.score), [100, 50]);
    assert.deepEqual((await scores('hilly')).top.map((entry) => entry.score), [200]);
    assert.deepEqual((await scores('erg')).top.map((entry) => entry.score), [500]);

    const rides = await (await fetch(`${base}/api/ghostrides`)).json();
    assert.equal(rides.ghostRides.find((ride) => ride.file === flat.entry.ghostFile).resistanceMode, 'flat');
    assert.equal(rides.ghostRides.find((ride) => ride.file === flat.entry.ghostFile).workoutXml, PRESET_XML);
    assert.equal(rides.ghostRides.find((ride) => ride.file === hilly.entry.ghostFile).resistanceMode, 'hilly');
    assert.equal(rides.ghostRides.find((ride) => ride.file.startsWith('legacy.')).resistanceMode, 'erg');
    assert.equal(rides.ghostRides.find((ride) => ride.file.startsWith('renamed.')).riderName, 'Archived rider');
    assert.deepEqual(rides.scoresWithoutGhost.map((score) => score.score), [500, 50]);
    const savedGhost = JSON.parse(await readFile(path.join(ghostDir, flat.entry.ghostFile), 'utf8'));
    assert.equal(savedGhost.resistanceMode, 'flat');
    const hillyGhost = JSON.parse(await readFile(path.join(ghostDir, hilly.entry.ghostFile), 'utf8'));
    assert.deepEqual(hillyGhost.windProfile, [[0, 2], [0.3, 2]]);
});
