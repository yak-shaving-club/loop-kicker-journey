const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

test('leaderboards rank workouts of the selected category per terrain', () => {
    const state = { workoutCategory: 'intervals', ftp: 200 };
    const context = vm.createContext({
        state,
        console,
        parseZwiftWorkoutXml: JSON.parse,
        categorizeWorkout: (workout, ftp) => ({
            key: workout.absolute && ftp >= 300 ? 'tempo' : workout.category
        }),
        getParsedPresets: () => [{ key: 'preset', workout: { category: 'intervals' } }],
        normalizeResistanceMode: (mode) => ({ easy: 'flat', medium: 'hilly' }[mode] || mode)
    });
    vm.runInContext(readFileSync(join(__dirname, '../js/ghost-rides.js'), 'utf8'), context);
    const build = vm.runInContext('buildWorkoutGhostLeaderboards', context);
    const xml = (category, absolute = false) => JSON.stringify({ category, absolute });
    const rides = [
        { file: 'a', workoutXml: xml('intervals'), resistanceMode: 'flat', finalScore: 80 },
        { file: 'b', workoutXml: xml('intervals', true), resistanceMode: 'easy', finalScore: 90 },
        { file: 'c', workoutXml: xml('tempo'), resistanceMode: 'flat', finalScore: 200 },
        { file: null, workoutKey: 'preset', resistanceMode: 'flat', finalScore: 100 },
        { file: 'd', workoutXml: xml('intervals'), resistanceMode: 'medium', finalScore: 70 },
        { file: null, workoutKey: 'unknown', resistanceMode: 'hilly', finalScore: 300 },
        { file: 'e', workoutXml: xml('intervals'), resistanceMode: 'flat', finalScore: null }
    ];
    const scores = () => Array.from(build(rides), (group) => ({
        mode: group.resistanceMode,
        scores: Array.from(group.rides, (ride) => ride.finalScore)
    }));

    assert.deepEqual(scores(), [
        { mode: 'flat', scores: [100, 90, 80] },
        { mode: 'hilly', scores: [70] }
    ]);
    state.ftp = 300;
    assert.deepEqual(scores(), [
        { mode: 'flat', scores: [100, 80] },
        { mode: 'hilly', scores: [70] }
    ]);
    state.workoutCategory = 'tempo';
    assert.deepEqual(scores(), [{ mode: 'flat', scores: [200, 90] }]);
});

test('auto-steered rides get their own leaderboard per terrain', () => {
    const state = { workoutCategory: 'intervals', ftp: 200 };
    const context = vm.createContext({
        state,
        console,
        parseZwiftWorkoutXml: JSON.parse,
        categorizeWorkout: (workout) => ({ key: workout.category }),
        getParsedPresets: () => [],
        normalizeResistanceMode: (mode) => mode
    });
    vm.runInContext(readFileSync(join(__dirname, '../js/ghost-rides.js'), 'utf8'), context);
    const build = vm.runInContext('buildWorkoutGhostLeaderboards', context);
    const xml = JSON.stringify({ category: 'intervals' });
    const rides = [
        { file: 'a', workoutXml: xml, resistanceMode: 'hilly', autoSteer: true, finalScore: 500 },
        { file: 'b', workoutXml: xml, resistanceMode: 'flat', autoSteer: true, finalScore: 400 },
        { file: 'c', workoutXml: xml, resistanceMode: 'flat', finalScore: 100 },
        { file: 'd', workoutXml: xml, resistanceMode: 'flat', autoSteer: false, finalScore: 150 }
    ];
    assert.deepEqual(Array.from(build(rides), (group) => ({
        mode: group.resistanceMode,
        autoSteer: group.autoSteer,
        scores: Array.from(group.rides, (ride) => ride.finalScore)
    })), [
        { mode: 'flat', autoSteer: false, scores: [150, 100] },
        { mode: 'flat', autoSteer: true, scores: [400] },
        { mode: 'hilly', autoSteer: true, scores: [500] }
    ]);
});

test('ghost leaderboard shows the local date and time below the workout name', () => {
    const makeElement = () => ({
        children: [],
        setAttribute() {},
        addEventListener() {},
        append(...elements) { this.children.push(...elements); },
        appendChild(element) { this.children.push(element); }
    });
    const context = vm.createContext({
        state: { ghost: null },
        document: { createElement: makeElement },
        formatSwissNumber: String
    });
    vm.runInContext(readFileSync(join(__dirname, '../js/ghost-rides.js'), 'utf8'), context);
    const createButton = vm.runInContext('createWorkoutGhostRideButton', context);
    const ride = {
        file: 'ride.json',
        riderName: 'Rider',
        workoutName: 'Workout',
        recordedAt: '2026-12-05T08:42:00Z',
        durationSec: 180,
        ftp: 210,
        finalScore: 100
    };
    const details = createButton(ride, 0).children[1].children;
    const recorded = new Date(ride.recordedAt);
    assert.equal(details[1].textContent, 'Workout');
    assert.equal(details[2].textContent, `${recorded.toLocaleDateString()} ${recorded.toLocaleTimeString(undefined, {
        hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
    })}`);
    assert.equal(details[3].textContent, 'FTP 210W');
    assert.equal(createButton({ ...ride, durationSec: 75 }, 0).children[1].children[3].textContent, 'FTP 210W');
    assert.equal(createButton({ ...ride, recordedAt: 'invalid' }, 0).children[1].children[2].textContent, 'FTP 210W');
    assert.equal(createButton({ ...ride, recordedAt: null }, 0).children[1].children[2].textContent, 'FTP 210W');
    const unavailable = createButton({ ...ride, file: null }, 0).children[1].children;
    assert.equal(unavailable[2].textContent, recorded.toLocaleDateString());
    assert.equal(unavailable[3].textContent, 'FTP 210W · Ghost unavailable');
});

test('ghost score difference changes color when ahead, behind, or tied', () => {
    const state = {
        ghost: { score: [100], watts: [150], lastSec: 0 },
        elapsedSec: 1,
        totalScore: 125,
        hasStartedSession: true
    };
    const elements = { ghostScoreDeltaDisplay: {}, ghostWattsDisplay: {} };
    const context = vm.createContext({
        state,
        document: { getElementById: (id) => elements[id] },
        formatSwissNumber: String
    });
    vm.runInContext(readFileSync(join(__dirname, '../js/ghost-rides.js'), 'utf8'), context);
    const update = vm.runInContext('updateGhostHud', context);
    const score = elements.ghostScoreDeltaDisplay;

    update();
    assert.equal(score.textContent, '▲ 25 pts ahead');
    assert.match(score.className, /\btext-emerald-300\b/);

    state.totalScore = 75;
    update();
    assert.equal(score.textContent, '▼ 25 pts behind');
    assert.match(score.className, /\btext-red-300\b/);
    assert.doesNotMatch(score.className, /\btext-emerald-300\b/);

    state.totalScore = 100;
    update();
    assert.equal(score.textContent, 'Tied');
    assert.match(score.className, /\btext-gray-200\b/);
    assert.doesNotMatch(score.className, /\btext-red-300\b/);
});

test('ghost lead splashes occur once per change of leader during a race', () => {
    const state = {
        ghost: { score: [100], watts: [150], lastSec: 0 },
        elapsedSec: 1,
        totalScore: 100,
        hasStartedSession: true,
        currentScreen: 'game',
        isRunning: true,
        isCountdownActive: false
    };
    const elements = { ghostScoreDeltaDisplay: {}, ghostWattsDisplay: {} };
    const splashes = [];
    const context = vm.createContext({
        state,
        document: { getElementById: (id) => elements[id] },
        formatSwissNumber: String,
        spawnGhostLeadSplash: (ahead) => splashes.push(ahead),
        dragon3D: null,
        updateGhostUI: () => {},
        updateLiveHud: () => {}
    });
    vm.runInContext(readFileSync(join(__dirname, '../js/ghost-rides.js'), 'utf8'), context);
    vm.runInContext('updateGhostUI = () => {}; updateLiveHud = () => {}', context);
    const update = vm.runInContext('updateGhostHud', context);
    const setGhost = vm.runInContext('setGhostRide', context);

    update();
    assert.deepEqual(splashes, []);
    state.totalScore = 125;
    update();
    update();
    state.totalScore = 100;
    update();
    state.totalScore = 125;
    update();
    assert.deepEqual(splashes, [true]);

    state.totalScore = 75;
    update();
    state.totalScore = 125;
    update();
    assert.deepEqual(splashes, [true, false, true]);

    state.isRunning = false;
    state.totalScore = 75;
    update();
    assert.deepEqual(splashes, [true, false, true]);
    state.isRunning = true;
    update();
    assert.deepEqual(splashes, [true, false, true, false]);

    setGhost(null);
    setGhost({ score: [100], watts: [150], lastSec: 0 });
    state.totalScore = 125;
    update();
    assert.deepEqual(splashes, [true, false, true, false, true]);
});

test('ghost lead splash displays the appropriate message and replaces the previous splash', () => {
    let active = null;
    const timers = [];
    const container = { appendChild: (element) => { active = element; } };
    const Sensor = class {};
    const context = vm.createContext({
        document: {
            getElementById: (id) => id === 'floatingScoreContainer' ? container : active,
            createElement: () => ({
                style: {},
                remove() { if (active === this) active = null; }
            })
        },
        BleHeartRateMonitor: Sensor,
        BleEliteAriaFan: Sensor,
        BleCadenceSensor: Sensor,
        BleEliteSteeringSensor: Sensor,
        PhoneWebRtcSteeringSensor: Sensor,
        WahooKickrBluetooth: Sensor,
        BleConcept2Rower: Sensor,
        setTimeout: (callback, delay) => timers.push({ callback, delay })
    });
    vm.runInContext(readFileSync(join(__dirname, '../js/scoring-timeline.js'), 'utf8'), context);
    const spawn = vm.runInContext('spawnGhostLeadSplash', context);

    spawn(true);
    assert.equal(active.textContent, 'You are ahead');
    assert.match(active.className, /streak-splash.*text-green-400/);
    spawn(false);
    assert.equal(active.textContent, 'You are behind');
    assert.match(active.className, /streak-splash.*text-red-400/);
    assert.deepEqual(timers.map((timer) => timer.delay), [2200, 2200]);
    timers[0].callback();
    assert.equal(active.textContent, 'You are behind');
    timers[1].callback();
    assert.equal(active, null);
});

test('ghost flight tracks are validated and replayed smoothly between recorded poses', () => {
    const state = {};
    const context = vm.createContext({ state, console, GHOST_TRACK_HZ: 4, normalizeResistanceMode: (mode) => mode });
    vm.runInContext(readFileSync(join(__dirname, '../js/ghost-rides.js'), 'utf8'), context);
    const parse = vm.runInContext('parseGhostRideFile', context);
    const poseAt = vm.runInContext('getGhostFlightPoseAtTime', context);
    const wattsAt = vm.runInContext('getGhostRideWattsAtTime', context);
    const ghostFile = (flightTrack) => JSON.stringify({
        format: 'loop-kicker-journey-ghost', version: 2, workoutXml: '<workout/>', resistanceMode: 'flat',
        samples: [[0, 100, 0], [1, 200, 10]], flightTrack
    });
    const rows = [0, 1, 2, 3].map((i) => [i, 2 * i, 0, 0.1 * i, 0]);

    assert.equal(parse(ghostFile({ hz: 4, rows: [[1, 2, 'x', 0, 0]] })).flightTrack, null);
    assert.equal(parse(ghostFile({ hz: 2, rows })).flightTrack, null);

    state.ghost = parse(ghostFile({ hz: 4, rows: [...rows, null] }));
    assert.deepEqual({ ...poseAt(0.25) }, { offsetX: 1, clearanceY: 2, headingRel: 0, roll: 0.1, pitch: 0 });
    assert.equal(poseAt(0.375).offsetX, 1.5);
    assert.equal(poseAt(1), null);
    assert.equal(wattsAt(0.5), 150);
});
