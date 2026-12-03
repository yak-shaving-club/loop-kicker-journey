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
