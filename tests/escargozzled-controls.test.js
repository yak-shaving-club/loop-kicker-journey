const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

function createControls() {
    const listeners = {};
    const canvasListeners = {};
    const canvas = {
        style: {},
        addEventListener: (type, handler) => { canvasListeners[type] = handler; },
        getContext: () => ({}),
        setPointerCapture(id) { this.captured = id; },
        hasPointerCapture(id) { return this.captured === id; },
        releasePointerCapture() { this.captured = null; }
    };
    const context = vm.createContext({
        window: { addEventListener: (type, handler) => { listeners[type] = handler; } },
        document: { getElementById: () => canvas },
        currentWatts: 0,
        currentAngleDeg: 0,
        sensorAngleDeg: 0,
        mouseSteerInput: 0,
        trainerConnected: false,
        gameOver: false,
        steerKeys: new Set(),
        steerVal: {},
        wattVal: {}
    });
    const html = readFileSync(join(__dirname, '../escargozzled/index.html'), 'utf8');
    const start = html.indexOf('    function updateSteering()');
    const end = html.indexOf('    let VW = 0', start);
    assert.ok(start >= 0 && end > start);
    vm.runInContext(html.slice(start, end), context);
    const event = (values) => ({ target: { tagName: 'BODY' }, preventDefault() {}, ...values });
    return {
        context,
        key: (type, code, options = {}) => listeners[type](event({ code, ...options })),
        pointer: (type, values) => (type === 'pointerdown' ? canvasListeners[type] : listeners[type])(
            event({ button: 0, pointerId: 1, ...values })
        ),
        blur: () => listeners.blur()
    };
}

test('keyboard steering is held, supports aliases, and yields to the sensor on release', () => {
    const { context: c, key, blur } = createControls();
    c.sensorAngleDeg = 8;
    key('keydown', 'KeyA');
    assert.equal(c.currentAngleDeg, -25);
    key('keydown', 'ArrowLeft');
    key('keyup', 'KeyA');
    assert.equal(c.currentAngleDeg, -25);
    key('keyup', 'ArrowLeft');
    assert.equal(c.currentAngleDeg, 8);
    key('keydown', 'KeyD');
    blur();
    assert.equal(c.currentAngleDeg, 8);
    key('keydown', 'ArrowUp');
    key('keydown', 'ArrowUp', { shiftKey: true });
    assert.equal(c.currentWatts, 35);
    c.trainerConnected = true;
    key('keydown', 'ArrowUp');
    assert.equal(c.currentWatts, 35);
    c.gameOver = true;
    key('keydown', 'KeyD');
    assert.equal(c.steerKeys.size, 0);
});

test('drag steers temporarily and adjusts power only without a trainer', () => {
    const { context: c, pointer, key } = createControls();
    pointer('pointerdown', { clientX: 100, clientY: 200 });
    pointer('pointermove', { clientX: 220, clientY: 150 });
    assert.equal(c.currentWatts, 50);
    assert.equal(c.currentAngleDeg, 25);
    key('keydown', 'KeyA');
    assert.equal(c.currentAngleDeg, -25);
    key('keyup', 'KeyA');
    assert.equal(c.currentAngleDeg, 25);
    pointer('pointercancel', {});
    assert.equal(c.currentAngleDeg, 0);
    c.trainerConnected = true;
    pointer('pointerdown', { clientX: 100, clientY: 200 });
    pointer('pointermove', { clientX: 100, clientY: 100 });
    pointer('pointerup', {});
    assert.equal(c.currentWatts, 50);
});
