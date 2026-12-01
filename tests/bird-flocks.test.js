const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

test('flocks contain sixteen birds spread along the course and track altitude at each position', () => {
    class Group {
        constructor() {
            this.position = { set(x, y, z) { Object.assign(this, { x, y, z }); } };
            this.scale = { setScalar() {} };
            this.rotation = {};
        }
        add() {}
    }
    class Geometry {
        scale() {}
        rotateX() {}
    }
    const context = vm.createContext({
        THREE: {
            Group,
            Mesh: class extends Group {},
            BoxGeometry: Geometry,
            SphereGeometry: Geometry,
            ConeGeometry: Geometry,
            MeshLambertMaterial: class {}
        },
        getSimulatedTurnOffsetX: (z) => z / 10
    });
    vm.runInContext(readFileSync(join(__dirname, '../js/dragon-sky-3d.js'), 'utf8'), context);
    const engine = vm.runInContext('Object.create(DragonSky3DEngine.prototype)', context);
    engine.scene = { add() {} };
    engine.birds = [];
    engine.flightZ = 0;
    engine.getRingFlightAltitudeAtZ = (z) => 100 + z / 5;
    engine.buildFlockOfBirds();
    assert.equal(engine.birds.length, 48);
    assert.ok(engine.birdFlocks.every((flock) => flock.birds.length === 16));

    const flock = engine.birdFlocks[0];
    engine.spawnBirdFlock(flock);
    const offsets = flock.birds.map((bird) => bird.offsetZ);
    assert.ok(Math.max(...offsets) - Math.min(...offsets) >= 126);
    assert.ok(offsets.some((z) => z < -60));
    assert.ok(offsets.some((z) => z > 60));
    for (const bird of flock.birds) {
        const z = flock.z + bird.offsetZ;
        assert.equal(bird.group.position.z, z);
        assert.equal(bird.group.position.y, engine.getRingFlightAltitudeAtZ(z) + bird.offsetY + Math.sin(bird.flapOffset * 0.5) * 0.5);
        assert.equal(bird.group.visible, true);
        assert.equal(bird.lastRelZ, null);
    }
    flock.z += 50;
    engine.positionBirdFlock(flock);
    for (const bird of flock.birds) {
        assert.equal(bird.group.position.z, flock.z + bird.offsetZ);
    }
});
