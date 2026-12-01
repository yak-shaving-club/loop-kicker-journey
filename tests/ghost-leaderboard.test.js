const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

test('leaderboards rank all matching workouts per terrain and update with both filters', () => {
    const state = { durationFilter: 'all', intensityFilter: 'all', ftp: 200 };
    const context = vm.createContext({
        state,
        console,
        parseZwiftWorkoutXml: JSON.parse,
        categorizeWorkout: (workout, ftp) => ({
            durationKey: workout.duration,
            intensityKey: workout.absolute && ftp >= 300 ? 'moderate' : workout.intensity
        }),
        getParsedPresets: () => [{ key: 'preset', workout: { duration: '15m', intensity: 'high' } }],
        normalizeResistanceMode: (mode) => ({ easy: 'flat', medium: 'hilly' }[mode] || mode)
    });
    vm.runInContext(readFileSync(join(__dirname, '../js/ghost-rides.js'), 'utf8'), context);
    const build = vm.runInContext('buildWorkoutGhostLeaderboards', context);
    const xml = (duration, intensity, absolute = false) => JSON.stringify({ duration, intensity, absolute });
    const rides = [
        { file: 'a', workoutXml: xml('15m', 'high'), resistanceMode: 'flat', finalScore: 80 },
        { file: 'b', workoutXml: xml('15m', 'high', true), resistanceMode: 'easy', finalScore: 90 },
        { file: 'c', workoutXml: xml('30m', 'moderate'), resistanceMode: 'flat', finalScore: 200 },
        { file: null, workoutKey: 'preset', resistanceMode: 'flat', finalScore: 100 },
        { file: 'd', workoutXml: xml('15m', 'high'), resistanceMode: 'medium', finalScore: 70 },
        { file: null, workoutKey: 'unknown', resistanceMode: 'hilly', finalScore: 300 },
        { file: 'e', workoutXml: xml('15m', 'high'), resistanceMode: 'flat', finalScore: null }
    ];
    const scores = () => Array.from(build(rides), (group) => ({
        mode: group.resistanceMode,
        scores: Array.from(group.rides, (ride) => ride.finalScore)
    }));

    assert.deepEqual(scores(), [
        { mode: 'flat', scores: [200, 100, 90] },
        { mode: 'hilly', scores: [300, 70] }
    ]);
    state.durationFilter = '15m';
    state.intensityFilter = 'high';
    assert.deepEqual(scores(), [
        { mode: 'flat', scores: [100, 90, 80] },
        { mode: 'hilly', scores: [70] }
    ]);
    state.ftp = 300;
    assert.deepEqual(scores(), [
        { mode: 'flat', scores: [100, 80] },
        { mode: 'hilly', scores: [70] }
    ]);
    state.intensityFilter = 'moderate';
    assert.deepEqual(scores(), [{ mode: 'flat', scores: [90] }]);
});
