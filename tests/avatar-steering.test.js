const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

const engineSource = readFileSync(join(__dirname, '../js/dragon-sky-3d.js'), 'utf8');
const stateSource = readFileSync(join(__dirname, '../js/game-state.js'), 'utf8');
const profiles = engineSource.match(/const AVATAR_STEERING_PROFILES = \{[\s\S]*?\n\};/)[0];
const constants = ['DRAGON_HEADING_TURN_RATE', 'DRAGON_MAX_HEADING_ANGLE', 'DRAGON_STEER_INERTIA_ACCEL',
    'DRAGON_STEER_INERTIA_DAMPING', 'DRAGON_LATERAL_VELOCITY_SMOOTHING', 'DRAGON_AUTO_STEER_TIME_CONSTANT']
    .map((name) => stateSource.match(new RegExp(`const ${name} = [^;]+;`))[0]).join('\n');
const start = engineSource.indexOf('        const keyboardSteerInput =');
const end = engineSource.indexOf('        const canyonClamped =', start);
assert.ok(start >= 0 && end > start);
const steeringCode = engineSource.slice(start, end);

function createSimulation(avatarType, phone = false) {
    const state = { avatarType, steerLeftPressed: false, steerRightPressed: !phone, mouseSteerInput: 0, phoneSteerInput: 0.5 };
    const context = vm.createContext({ state, bleSteeringSensor: { connected: false }, phoneSteeringSensor: { connected: phone } });
    vm.runInContext(`${constants}\n${profiles}\nfunction step(dt, isMovingForward) {
        const canyonTangentHeading = 0, canyonDeltaX = 0, currentCourseX = 0, forwardSpeed = 68;
        ${steeringCode}
    }`, context);
    const ship = { wallContactSide: 0, dragonHeadingAngle: 0, dragonHeadingVelocity: 0, dragonLateralVelocityX: 0, dragonWorldX: 0 };
    return { state, ship, step: (moving = true) => context.step.call(ship, 1 / 60, moving) };
}

test('dragon steering retains its original yaw and lateral inertia', () => {
    const simulation = createSimulation('aero_wyvern');
    let heading = 0;
    let velocity = 0;
    let lateral = 0;
    let x = 0;
    for (let i = 0; i < 20; i++) {
        const input = i < 12 ? 1 : 0;
        simulation.state.steerRightPressed = Boolean(input);
        simulation.step();
        velocity += (input * 1.15 - velocity) * (1 / 60) * (input ? 5.5 : 6);
        heading = Math.max(-0.72, Math.min(0.72, heading + velocity / 60));
        lateral += (Math.sin(heading) * 68 - lateral) * (6.5 / 60);
        x += lateral / 60;
    }
    assert.ok(Math.abs(simulation.ship.dragonHeadingAngle - heading) < 1e-12);
    assert.ok(Math.abs(simulation.ship.dragonHeadingVelocity - velocity) < 1e-12);
    assert.ok(Math.abs(simulation.ship.dragonWorldX - x) < 1e-12);
});

test('avatars steer differently, including direct phone steering', () => {
    const types = ['aero_wyvern', 'paramotor', 'fuchur', 'et_bike', 'delorean', 'mars_ufo'];
    for (const phone of [false, true]) {
        const results = types.map((type) => {
            const simulation = createSimulation(type, phone);
            for (let i = 0; i < 8; i++) simulation.step();
            return simulation.ship.dragonHeadingAngle;
        });
        assert.equal(new Set(results).size, types.length);
        assert.ok(results[1] > results[0], 'paramotor responds faster than the dragon');
        assert.ok(results[2] < results[0], 'Fuchur responds more gently');
        assert.ok(results[4] < results[0], 'DeLorean responds more slowly');
    }
});

test('all avatars stop steering into a canyon wall but can turn away', () => {
    for (const type of ['aero_wyvern', 'paramotor', 'fuchur', 'et_bike', 'delorean', 'mars_ufo']) {
        const simulation = createSimulation(type);
        simulation.ship.wallContactSide = -1;
        simulation.state.steerRightPressed = false;
        simulation.state.steerLeftPressed = true;
        for (let i = 0; i < 8; i++) simulation.step();
        assert.equal(simulation.ship.dragonHeadingAngle, 0);
        assert.equal(simulation.ship.dragonLateralVelocityX, 0);
        simulation.state.steerLeftPressed = false;
        simulation.state.steerRightPressed = true;
        for (let i = 0; i < 8; i++) simulation.step();
        assert.ok(simulation.ship.dragonHeadingAngle > 0);
        assert.ok(simulation.ship.dragonLateralVelocityX > 0);
    }
});

test('auto-steer (no steering device) flies every avatar back onto the ring line and ignores sensors', () => {
    for (const type of ['aero_wyvern', 'paramotor', 'fuchur', 'et_bike', 'delorean', 'mars_ufo']) {
        for (const startX of [-12, 12]) {
            const simulation = createSimulation(type, true);
            simulation.state.steerRightPressed = false;
            simulation.state.autoSteer = true;
            simulation.ship.dragonWorldX = startX;
            let maxOvershoot = 0;
            for (let i = 0; i < 240; i++) {
                simulation.step();
                maxOvershoot = Math.max(maxOvershoot, -Math.sign(startX) * simulation.ship.dragonWorldX);
            }
            assert.ok(Math.abs(simulation.ship.dragonWorldX) < 0.5, `${type} converges to the ring line`);
            assert.ok(maxOvershoot < 2, `${type} does not overshoot far past the ring line`);
        }
    }
});
