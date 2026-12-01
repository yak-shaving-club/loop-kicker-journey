const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

const context = vm.createContext({});
vm.runInContext(readFileSync(join(__dirname, '../js/workouts.js'), 'utf8'), context);
const classify = vm.runInContext('classifyWorkoutCategory', context);

const workout = (totalDuration, segments, isFtpTest = false) => ({
    totalDuration,
    isFtpTest,
    segments: segments.map(([duration, startPower, endPower = startPower]) => ({ duration, startPower, endPower }))
});

test('workouts are categorized by length and sustained peak power', () => {
    assert.equal(classify(workout(29 * 60, [[60, 1.5]]), 200), 'fun');
    assert.equal(classify(workout(30 * 60, [[300, 0.4, 0.5], [600, 0.55]]), 200), 'recovery');
    assert.equal(classify(workout(45 * 60, [[2700, 0.72]]), 200), 'endurance');
    // Over-Unders top out at exactly 105% FTP; 10s openers above it are ignored
    assert.equal(classify(workout(30 * 60, [[10, 1.25], [120, 0.95], [120, 1.05]]), 213), 'tempo');
    assert.equal(classify(workout(30 * 60, [[20, 1.5], [10, 0.5]]), 200), 'intervals');
    assert.equal(classify(workout(30 * 60, [[600, 220]]), 200), 'intervals');
    assert.equal(classify(workout(30 * 60, [[600, 220]]), 300), 'endurance');
    assert.equal(classify(workout(10 * 60, [[60, 100]], true), 200), 'ftp_test');
});
