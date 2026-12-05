// =========================================================================
// GHOST RIDES: save a finished ride and race against it later
// =========================================================================
let ghostLastLeader = 0;
const GHOST_FILE_FORMAT = 'loop-kicker-journey-ghost';
const GHOST_FILE_VERSION = 2;
// Version 1 samples also stored cumulative distance: [workoutSecond, watts, distanceMeters, score]
const GHOST_LEGACY_FILE_VERSION = 1;
const GHOST_MAX_SECONDS = 6 * 3600;
// Only Hilly mode has a non-flat terrain profile
const GHOST_WIND_COURSE_MODES = new Set(['hilly']);

function buildGhostRideFile() {
    return {
        format: GHOST_FILE_FORMAT,
        version: GHOST_FILE_VERSION,
        recordedAt: new Date(state.lastSummary.startTimeMs || Date.now()).toISOString(),
        workoutKey: getWorkoutKey(),
        workoutName: state.workout.name,
        workoutXml: state.workoutXml,
        ftp: state.ftp,
        resistanceMode: state.resistanceMode,
        avatarType: state.avatarType,
        autoSteer: Boolean(state.rideUsedAutoSteer),
        finalScore: Math.round(state.totalScore),
        maxStreakSeconds: state.maxStreakSeconds || 0,
        birdsHitCount: state.birdsHitCount || 0,
        // Per recorded second: [workoutSecond, watts, cumulativeScore]
        samples: state.samples.map((s) => [
            s.elapsedSec,
            Math.round(s.actualWatts),
            Math.round(s.totalScore || 0)
        ]),
        // Per workout second: [currentGradePct, targetGradePct] of the random downwind/upwind course
        ...(GHOST_WIND_COURSE_MODES.has(state.resistanceMode) && state.gradientProfile.length > 0
            ? { windProfile: state.gradientProfile.map((p) => [p.current, p.target]) }
            : {}),
        // GHOST_TRACK_HZ flight poses per workout second (null where none was recorded) so the ghost replays the real flight
        ...(state.flightTrack.length > 0
            ? { flightTrack: { hz: GHOST_TRACK_HZ, rows: Array.from(state.flightTrack, (row) => row || null) } }
            : {})
    };
}

function parseGhostFlightTrack(track) {
    if (!track || track.hz !== GHOST_TRACK_HZ || !Array.isArray(track.rows) || track.rows.length === 0
        || track.rows.length > (GHOST_MAX_SECONDS + 1) * GHOST_TRACK_HZ) return null;
    const valid = track.rows.every((row) => row === null || (Array.isArray(row) && row.length >= 5
        && row.slice(0, 5).every((v) => Number.isFinite(v) && Math.abs(v) <= 1000)));
    return valid ? track.rows.map((row) => (row ? row.slice(0, 5) : null)) : null;
}

function parseGhostWindProfile(rows) {
    if (!Array.isArray(rows) || rows.length === 0 || rows.length > GHOST_MAX_SECONDS + 1) return null;
    const valid = rows.every((row) => Array.isArray(row) && row.length >= 2
        && row.slice(0, 2).every((v) => Number.isFinite(v) && Math.abs(v) <= 30));
    return valid ? buildGradientProfileFromGrades(rows.map((row) => [row[0], row[1]])) : null;
}

function parseGhostRideFile(text) {
    let data;
    try {
        data = JSON.parse(text);
    } catch (err) {
        throw new Error('The file is not valid JSON.');
    }
    const isLegacyVersion = Boolean(data) && data.version === GHOST_LEGACY_FILE_VERSION;
    if (!data || data.format !== GHOST_FILE_FORMAT || (data.version !== GHOST_FILE_VERSION && !isLegacyVersion)) {
        throw new Error('This is not a Loop Kicker Journey ghost ride file.');
    }
    if (typeof data.workoutXml !== 'string' || !data.workoutXml.trim()) {
        throw new Error('The ghost ride does not contain its workout.');
    }
    if (!Array.isArray(data.samples) || data.samples.length > GHOST_MAX_SECONDS) {
        throw new Error('The ghost ride has no valid samples.');
    }
    const rowLength = isLegacyVersion ? 4 : 3;
    const rows = data.samples
        .filter((row) => Array.isArray(row) && row.length >= rowLength && row.slice(0, rowLength).every(Number.isFinite)
            && Number.isInteger(row[0]) && row[0] >= 0 && row[0] < GHOST_MAX_SECONDS)
        .map((row) => (isLegacyVersion ? [row[0], row[1], row[3]] : row))
        .sort((a, b) => a[0] - b[0]);
    if (rows.length === 0) {
        throw new Error('The ghost ride has no valid samples.');
    }

    const lastSec = rows[rows.length - 1][0];
    const watts = new Float32Array(lastSec + 1);
    const score = new Float32Array(lastSec + 1);
    let rowIdx = 0;
    let current = [0, 0, 0];
    for (let sec = 0; sec <= lastSec; sec++) {
        let hasSample = false;
        while (rowIdx < rows.length && rows[rowIdx][0] === sec) {
            current = rows[rowIdx];
            rowIdx += 1;
            hasSample = true;
        }
        // Seconds without a sample (paused or skipped) carry the score forward at zero watts
        watts[sec] = hasSample ? Math.max(0, current[1]) : 0;
        score[sec] = current[2];
    }

    const resistanceMode = normalizeResistanceMode(data.resistanceMode);
    const gradientProfile = GHOST_WIND_COURSE_MODES.has(resistanceMode) ? parseGhostWindProfile(data.windProfile) : null;
    const ftp = Number.isInteger(data.ftp) && data.ftp >= 50 && data.ftp <= 600 ? data.ftp : null;
    const avatarType = typeof data.avatarType === 'string' ? data.avatarType : null;

    return {
        name: String(data.workoutName || 'Ghost Ride').slice(0, 80),
        resistanceMode,
        gradientProfile,
        flightTrack: parseGhostFlightTrack(data.flightTrack),
        ftp,
        avatarType,
        autoSteer: data.autoSteer === true,
        recordedAt: typeof data.recordedAt === 'string' ? data.recordedAt : null,
        workoutXml: data.workoutXml,
        watts,
        score,
        lastSec,
        finalScore: score[lastSec],
        maxStreakSeconds: Number.isInteger(data.maxStreakSeconds) && data.maxStreakSeconds >= 0 ? data.maxStreakSeconds : 0,
        birdsHitCount: Number.isInteger(data.birdsHitCount) && data.birdsHitCount >= 0 ? data.birdsHitCount : 0
    };
}

// Ghost totals after the given workout second has been completed
function getGhostRideTotalsAfterSecond(sec) {
    const ghost = state.ghost;
    if (!ghost || sec < 0) return { score: 0, finished: false };
    const idx = Math.min(sec, ghost.lastSec);
    return { score: ghost.score[idx], finished: sec >= ghost.lastSec };
}

function getGhostRideWattsAtSecond(sec) {
    const ghost = state.ghost;
    if (!ghost || sec < 0 || sec > ghost.lastSec) return 0;
    return ghost.watts[sec];
}

// Ghost watts blended between the recorded per-second samples for smooth animation
function getGhostRideWattsAtTime(timeSec) {
    const sec = Math.floor(timeSec);
    const frac = timeSec - sec;
    const w0 = getGhostRideWattsAtSecond(sec);
    return frac > 0 ? w0 + (getGhostRideWattsAtSecond(sec + 1) - w0) * frac : w0;
}

// Recorded flight pose at a (fractional) workout second, Catmull-Rom interpolated between track rows,
// or null when the ghost has no flight track there
function getGhostFlightPoseAtTime(timeSec) {
    const rows = state.ghost && state.ghost.flightTrack;
    if (!rows || timeSec < 0) return null;
    const pos = timeSec * GHOST_TRACK_HZ;
    const i1 = Math.floor(pos);
    const p1 = rows[i1];
    if (!p1) return null;
    const p2 = rows[i1 + 1] || p1;
    const p0 = rows[i1 - 1] || p1;
    const p3 = rows[i1 + 2] || p2;
    const t = pos - i1;
    const t2 = t * t;
    const t3 = t2 * t;
    const v = p1.map((_, k) => 0.5 * (
        2 * p1[k]
        + (p2[k] - p0[k]) * t
        + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2
        + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t3
    ));
    return { offsetX: v[0], clearanceY: v[1], headingRel: v[2], roll: v[3], pitch: v[4] };
}

// The ghost flies GHOST_LEAD_SECONDS ahead, so it collects the points of that later second now
function spawnGhostCollectedPoints() {
    if (!state.ghost) return;
    const sec = state.elapsedSec + GHOST_LEAD_SECONDS;
    if (sec > state.ghost.lastSec) return;
    const gained = Math.round(getGhostRideTotalsAfterSecond(sec).score - getGhostRideTotalsAfterSecond(sec - 1).score);
    if (gained <= 0) return;
    spawnGhostScorePopup(gained, dragon3D ? dragon3D.getGhostScreenPosition() : null);
}

function updateGhostUI() {
    const hudRow = document.getElementById('ghostHudRow');
    const hasGhost = Boolean(state.ghost);
    document.getElementById('clearGhostBtn').classList.toggle('hidden', !hasGhost);
    hudRow.classList.toggle('hidden', !hasGhost);
    hudRow.classList.toggle('flex', hasGhost);
    document.getElementById('ghostAutoSteerBadge').classList.toggle('hidden', !(hasGhost && state.ghost.autoSteer));
    updateAvatarReadySummaryUI();
    updateGhostHud();
    syncResistanceModeLock();
    renderWorkoutGhostRides();
}

// Replaying a ghost ride uses the mode it was recorded in.
function syncResistanceModeLock() {
    const wrapper = document.getElementById('terrainModeOptions');
    const radios = document.querySelectorAll('input[name="terrainMode"]');
    const locked = Boolean(state.ghost && state.ghost.resistanceMode !== null);
    if (locked) {
        state.resistanceMode = state.ghost.resistanceMode;
    } else if (state.resistanceMode === 'erg') {
        state.resistanceMode = 'hilly';
    }
    radios.forEach((radio) => {
        radio.checked = radio.value === state.resistanceMode;
        radio.disabled = locked;
    });
    wrapper.classList.toggle('opacity-60', locked);
    wrapper.title = locked ? 'Terrain is fixed by the loaded ghost ride' : '';
    document.getElementById('legacyErgTerrainLabel').classList.toggle('hidden', state.resistanceMode !== 'erg');
}

function updateGhostHud() {
    if (!state.ghost) return;
    const totals = getGhostRideTotalsAfterSecond(state.elapsedSec - 1);
    const scoreDelta = Math.round(state.totalScore - totals.score);
    const scoreEl = document.getElementById('ghostScoreDeltaDisplay');
    const baseClass = 'px-2 py-0.5 rounded-lg border text-xs sm:text-sm font-black tabular-nums whitespace-nowrap';
    if (scoreDelta > 0) {
        scoreEl.textContent = `▲ ${formatSwissNumber(scoreDelta)} pts ahead`;
        scoreEl.className = `${baseClass} bg-emerald-500/15 border-emerald-400/50 text-emerald-300`;
    } else if (scoreDelta < 0) {
        scoreEl.textContent = `▼ ${formatSwissNumber(-scoreDelta)} pts behind`;
        scoreEl.className = `${baseClass} bg-red-500/15 border-red-400/50 text-red-300`;
    } else {
        scoreEl.textContent = 'Tied';
        scoreEl.className = `${baseClass} bg-gray-500/15 border-gray-400/40 text-gray-200`;
    }
    if (state.currentScreen === 'game' && state.isRunning && state.hasStartedSession && !state.isCountdownActive) {
        const leader = Math.sign(scoreDelta);
        if (leader && leader !== ghostLastLeader) {
            spawnGhostLeadSplash(leader > 0);
            ghostLastLeader = leader;
        }
    }
    const ghostWatts = (!state.hasStartedSession || state.isCountdownActive)
        ? 0
        : Math.round(getGhostRideWattsAtSecond(state.elapsedSec));
    document.getElementById('ghostWattsDisplay').textContent = ghostWatts;
}

function getGhostRaceResultText() {
    if (!state.ghost) return '';
    const totals = getGhostRideTotalsAfterSecond(state.elapsedSec - 1);
    const scoreDelta = Math.round(state.totalScore - totals.score);
    if (scoreDelta > 0) return `Ghost race: you beat the ghost by ${formatSwissNumber(scoreDelta)} pts.`;
    if (scoreDelta < 0) return `Ghost race: the ghost won by ${formatSwissNumber(-scoreDelta)} pts.`;
    return 'Ghost race: tied with the ghost.';
}

function setGhostRide(ghost) {
    state.ghost = ghost;
    ghostLastLeader = 0;
    if (dragon3D) dragon3D.rebuildGhostModel();
    updateGhostUI();
    updateLiveHud();
}

function clearGhostRide() {
    const hadGhost = Boolean(state.ghost);
    const hadGhostFtp = Boolean(state.ghost && state.ghost.ftp !== null);
    setGhostRide(null);
    if (hadGhost) regenerateSessionWindProfile();
    if (hadGhostFtp) restoreRiderFtp();
}

// A ghost race temporarily uses the ghost's FTP; afterwards the rider's own (saved) FTP applies again
function restoreRiderFtp() {
    const savedFtp = parseInt(localStorage.getItem('loop_kicker_journey_ftp'), 10);
    const ftp = !isNaN(savedFtp) && savedFtp >= 50 && savedFtp <= 600 ? savedFtp : 200;
    document.getElementById('ftpInput').value = ftp;
    applyFtpWatts(ftp, false);
}

function selectPresetMatchingXml(xmlString) {
    return Object.keys(PRESET_WORKOUTS).find((key) => PRESET_WORKOUTS[key] === xmlString) || null;
}

// Loads the ghost with its recorded workout, Mode, wind course and FTP
function loadGhostRideFromText(text, fileName = null) {
    if (state.hasStartedSession) resetWorkoutSession();
    const ghost = parseGhostRideFile(text);
    ghost.file = fileName;
    const presetKey = selectPresetMatchingXml(ghost.workoutXml);
    if (ghost.resistanceMode !== null) {
        state.resistanceMode = ghost.resistanceMode;
    }
    loadWorkoutFromXml(ghost.workoutXml, presetKey);
    setGhostRide(ghost);
    // Picks up the ghost's wind course now that the ghost is set
    regenerateSessionWindProfile();
    if (ghost.ftp !== null) {
        // Only for this session: the rider's own saved FTP stays untouched
        document.getElementById('ftpInput').value = ghost.ftp;
        applyFtpWatts(ghost.ftp, false);
    }
}

// -------------------------------------------------------------------------
// Scores & ghost rides matching the workout filters (Training Selection), served by server.js
// -------------------------------------------------------------------------
const GHOST_RIDES_API_URL = 'api/ghostrides';
const GHOST_MODE_LABELS = { flat: 'Flat', hilly: 'Hilly', erg: 'ERG Lock (legacy)' };
const GHOST_MODE_ORDER = ['flat', 'hilly', 'erg'];
const AUTO_STEER_LABEL = '🤖 Auto-Steer';
const GHOST_LEADERBOARD_SIZE = 3;
const GHOST_RANK_MEDALS = ['🥇', '🥈', '🥉'];

let ghostRideListPromise = null;
// Workouts with saved ghost rides, for the ghost icon on the workout cards
let ghostRideIndex = null;
// Ignores ghost list responses that arrive after a newer render
let workoutGhostRenderToken = 0;
const ghostWorkoutCache = new Map();

async function fetchGhostRideList() {
    const res = await fetch(GHOST_RIDES_API_URL, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!Array.isArray(data.ghostRides) || !Array.isArray(data.scoresWithoutGhost)) {
        throw new Error('Invalid ghost ride list response.');
    }
    return data.ghostRides.concat(data.scoresWithoutGhost.map((score) => ({
        file: null,
        workoutKey: score.workoutKey,
        workoutName: score.workoutName,
        riderName: score.riderName,
        recordedAt: score.date,
        finalScore: score.score,
        durationSec: score.durationSec,
        ftp: score.ftp,
        resistanceMode: score.resistanceMode,
        autoSteer: score.autoSteer === true,
        maxStreakSeconds: score.maxStreakSeconds || 0,
        birdsHitCount: score.birdsHitCount || 0
    })));
}

function getGhostRideList(forceReload = false) {
    if (forceReload || !ghostRideListPromise) {
        ghostRideListPromise = fetchGhostRideList()
            .then((rides) => {
                updateGhostRideIndex(rides);
                return rides;
            })
            .catch((err) => {
                ghostRideListPromise = null;
                throw err;
            });
    }
    return ghostRideListPromise;
}

function updateGhostRideIndex(rides) {
    const keys = new Set();
    // Older ghost files without workoutKey are matched by workout name
    const names = new Set();
    rides.forEach((ride) => {
        if (!ride.file) return;
        if (ride.workoutKey) keys.add(ride.workoutKey.toLowerCase());
        else if (ride.workoutName) names.add(ride.workoutName);
    });
    ghostRideIndex = { keys, names };
    renderPresetWorkoutCards();
}

function hasGhostRideForWorkout(presetKey, workout) {
    if (!ghostRideIndex) return false;
    return ghostRideIndex.keys.has(String(presetKey).toLowerCase()) || ghostRideIndex.names.has(workout.name);
}

function createGhostAvailableIcon() {
    const icon = document.createElement('span');
    icon.className = 'text-xs leading-none';
    icon.setAttribute('role', 'img');
    icon.setAttribute('aria-label', 'Ghost rides available');
    icon.title = 'Ghost rides available';
    icon.textContent = '👻';
    return icon;
}

function getGhostWorkout(ride) {
    let workout;
    if (ride.workoutXml && !ghostWorkoutCache.has(ride.workoutXml)) {
        try {
            ghostWorkoutCache.set(ride.workoutXml, parseZwiftWorkoutXml(ride.workoutXml));
        } catch (error) {
            console.warn(`Could not classify ghost workout ${ride.file}:`, error);
            ghostWorkoutCache.set(ride.workoutXml, null);
        }
    }
    if (ride.workoutXml) {
        workout = ghostWorkoutCache.get(ride.workoutXml);
    } else {
        const preset = getParsedPresets().find(({ key }) => key.toLowerCase() === String(ride.workoutKey || '').toLowerCase());
        workout = preset && preset.workout;
    }
    return workout || null;
}

function matchesGhostWorkoutFilters(ride) {
    const workout = getGhostWorkout(ride);
    if (!workout) return false;
    return categorizeWorkout(workout, state.ftp).key === state.workoutCategory;
}

// Best GHOST_LEADERBOARD_SIZE matching rides per terrain mode; auto-steered rides are ranked separately
function buildWorkoutGhostLeaderboards(rides) {
    const groups = new Map();
    rides.filter((ride) => Number.isFinite(ride.finalScore) && matchesGhostWorkoutFilters(ride)).forEach((ride) => {
        const mode = normalizeResistanceMode(ride.resistanceMode) || ride.resistanceMode || '';
        const autoSteer = ride.autoSteer === true;
        const groupKey = `${mode}|${autoSteer}`;
        if (!groups.has(groupKey)) groups.set(groupKey, { resistanceMode: mode, autoSteer, rides: [] });
        groups.get(groupKey).rides.push(ride);
    });
    const modeRank = (mode) => (GHOST_MODE_ORDER.includes(mode) ? GHOST_MODE_ORDER.indexOf(mode) : GHOST_MODE_ORDER.length);
    return [...groups.values()]
        .map(({ resistanceMode, autoSteer, rides: modeRides }) => ({
            resistanceMode,
            autoSteer,
            rides: modeRides
                .sort((a, b) => b.finalScore - a.finalScore || String(a.recordedAt || '').localeCompare(String(b.recordedAt || '')))
                .slice(0, GHOST_LEADERBOARD_SIZE)
        }))
        .sort((a, b) => modeRank(a.resistanceMode) - modeRank(b.resistanceMode) || Number(a.autoSteer) - Number(b.autoSteer));
}

function getLeaderboardLabel(resistanceMode, autoSteer) {
    const modeLabel = GHOST_MODE_LABELS[resistanceMode] || resistanceMode || 'Unknown Mode';
    return autoSteer ? `${modeLabel} · ${AUTO_STEER_LABEL}` : modeLabel;
}

function describeGhostRide(ride) {
    const parts = [];
    if (ride.ftp) parts.push(`FTP ${ride.ftp}W`);
    const avatarOption = ride.avatarType && document.querySelector(`#avatarSelect option[value="${CSS.escape(ride.avatarType)}"]`);
    if (avatarOption) parts.push(avatarOption.textContent);
    return parts.join(' · ');
}

function setWorkoutGhostStatus(text, isError = false) {
    const statusEl = document.getElementById('workoutGhostStatus');
    statusEl.textContent = text;
    statusEl.className = `text-[11px] truncate ${isError ? 'text-blue-300' : 'text-gray-400'}`;
}

function createWorkoutGhostRideButton(ride, idx) {
    const isSelected = Boolean(state.ghost && ride.file && state.ghost.file === ride.file);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('aria-pressed', String(isSelected));
    btn.title = !ride.file ? 'Ghost ride file unavailable' : (isSelected ? 'Click again to ride without this ghost' : 'Race against this ride as ghost');
    btn.disabled = !ride.file;
    btn.className = `w-full text-left rounded-xl px-2.5 py-2 border transition cursor-pointer flex items-center gap-2.5 disabled:opacity-50 disabled:cursor-not-allowed ${isSelected
        ? 'bg-blue-500/20 border-blue-400 shadow-md shadow-blue-500/15'
        : 'bg-gray-950/80 hover:bg-blue-500/10 border-gray-800 hover:border-blue-400/50'}`;

    const medalEl = document.createElement('span');
    medalEl.className = 'shrink-0 text-base leading-none';
    medalEl.textContent = GHOST_RANK_MEDALS[idx];
    medalEl.setAttribute('aria-label', `Rank ${idx + 1}`);

    const textEl = document.createElement('div');
    textEl.className = 'min-w-0 flex-1';
    const riderEl = document.createElement('div');
    riderEl.className = 'text-xs font-bold text-white truncate';
    riderEl.textContent = ride.riderName || 'Unknown rider';
    const workoutEl = document.createElement('div');
    workoutEl.className = 'text-[10px] text-gray-400 truncate';
    workoutEl.textContent = ride.workoutName || 'Ghost Ride';
    textEl.append(riderEl, workoutEl);

    const recorded = ride.recordedAt ? new Date(ride.recordedAt) : null;
    if (recorded && !isNaN(recorded)) {
        const timeEl = document.createElement('div');
        timeEl.className = 'text-[10px] text-gray-400 truncate';
        timeEl.textContent = recorded.toLocaleDateString();
        if (ride.file) {
            timeEl.textContent += ` ${recorded.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })}`;
        }
        textEl.appendChild(timeEl);
    }

    const detailParts = [
        describeGhostRide(ride),
        ride.maxStreakSeconds ? `🔥${ride.maxStreakSeconds}s` : '',
        ride.birdsHitCount ? `🦅${ride.birdsHitCount}` : '',
        ride.file ? '' : 'Ghost unavailable'
    ].filter(Boolean).join(' · ');
    if (detailParts) {
        const detailEl = document.createElement('div');
        detailEl.className = 'text-[10px] text-gray-400 truncate';
        detailEl.textContent = detailParts;
        textEl.appendChild(detailEl);
    }

    const scoreEl = document.createElement('div');
    scoreEl.className = 'shrink-0 text-right font-mono font-black text-blue-200 text-xs';
    scoreEl.textContent = ride.finalScore !== null ? `${formatSwissNumber(ride.finalScore)} pts` : '';
    if (isSelected) {
        const badgeEl = document.createElement('div');
        badgeEl.className = 'text-[9px] font-sans font-black uppercase tracking-wider text-blue-300';
        badgeEl.textContent = '👻 Ghost';
        scoreEl.appendChild(badgeEl);
    }

    btn.append(medalEl, textEl, scoreEl);
    btn.addEventListener('click', () => toggleWorkoutGhostRide(ride, isSelected));
    return btn;
}

// Shows the top matching rides per mode; the section stays hidden without server.js
async function renderWorkoutGhostRides(forceReload = false) {
    const section = document.getElementById('workoutGhostSection');
    if (!section || !state.workout || !/^https?:$/.test(window.location.protocol)) return;
    const token = ++workoutGhostRenderToken;
    let rides;
    try {
        rides = await getGhostRideList(forceReload);
    } catch {
        if (token === workoutGhostRenderToken) section.classList.add('hidden');
        return;
    }
    if (token !== workoutGhostRenderToken) return;
    section.classList.remove('hidden');

    const listEl = document.getElementById('workoutGhostList');
    listEl.replaceChildren();
    const groups = buildWorkoutGhostLeaderboards(rides);
    const unclassifiedCount = rides.filter((ride) => Number.isFinite(ride.finalScore) && !getGhostWorkout(ride)).length;
    const unavailableNotice = unclassifiedCount ? `${unclassifiedCount} score(s) excluded: workout data unavailable` : '';
    if (groups.length === 0) {
        const emptyEl = document.createElement('p');
        emptyEl.className = 'col-span-full text-xs text-gray-400';
        emptyEl.textContent = 'No saved rides in this workout category yet.';
        listEl.appendChild(emptyEl);
        setWorkoutGhostStatus(unavailableNotice, Boolean(unavailableNotice));
        return;
    }
    groups.forEach((group) => {
        const groupEl = document.createElement('div');
        groupEl.className = 'flex flex-col gap-1.5';
        const modeEl = document.createElement('span');
        modeEl.className = 'self-start text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-500/15 border border-blue-400/40 text-blue-300';
        modeEl.textContent = getLeaderboardLabel(group.resistanceMode, group.autoSteer);
        if (group.autoSteer) modeEl.title = 'Rides flown with "I have no steering device" (auto-aim) are ranked separately';
        groupEl.appendChild(modeEl);
        group.rides.forEach((ride, idx) => groupEl.appendChild(createWorkoutGhostRideButton(ride, idx)));
        listEl.appendChild(groupEl);
    });
    setWorkoutGhostStatus(unavailableNotice || (state.ghost ? '' : '— pick a ride to race it as ghost (optional)'), Boolean(unavailableNotice));
}

async function toggleWorkoutGhostRide(ride, isSelected) {
    if (isSelected) {
        clearGhostRide();
        return;
    }
    const buttons = document.querySelectorAll('#workoutGhostList button');
    buttons.forEach((b) => { b.disabled = true; });
    setWorkoutGhostStatus('Loading ghost ride…');
    try {
        const res = await fetch(`${GHOST_RIDES_API_URL}/${encodeURIComponent(ride.file)}`, { cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        loadGhostRideFromText(await res.text(), ride.file);
    } catch (err) {
        buttons.forEach((b) => { b.disabled = false; });
        setWorkoutGhostStatus(`Could not load the ghost ride: ${err.message}`, true);
    }
}

const RIDER_NAME_STORAGE_KEY = 'loop_kicker_journey_rider_name';

function setRideSaveStatus(text, tone = 'info') {
    const el = document.getElementById('summaryRideSaveStatus');
    const toneClass = { info: 'text-gray-400', success: 'text-blue-300', error: 'text-blue-300' }[tone];
    el.textContent = text;
    el.className = `text-xs font-bold ${toneClass}${text ? '' : ' hidden'}`;
}

const RIDE_SCORES_API_URL = 'api/loop-kicker-journey/scores';
// Ignores leaderboard responses of an earlier summary or one that arrives after saving
let rideLeaderboardToken = 0;

// Score & ghost saving needs server.js; every ride can be saved, also one ended early with End Race
function prepareRideSaveForm() {
    const form = document.getElementById('summaryRideSaveSection');
    const isServer = /^https?:$/.test(window.location.protocol);
    // Uploaded .zwo workouts are never sent to the server, so they cannot become public
    const isPresetWorkout = Boolean(state.selectedPresetKey && PRESET_WORKOUTS[state.selectedPresetKey] === state.workoutXml);
    const canSave = isServer && isPresetWorkout;
    document.getElementById('summaryCustomWorkoutNotice').classList.toggle('hidden', !isServer || isPresetWorkout);
    form.classList.toggle('hidden', !canSave);
    form.classList.toggle('flex', canSave);
    rideLeaderboardToken += 1;
    if (!canSave) return;
    const input = document.getElementById('summaryRiderNameInput');
    input.value = localStorage.getItem(RIDER_NAME_STORAGE_KEY) || '';
    input.disabled = false;
    document.getElementById('summarySaveRideBtn').disabled = false;
    ['summaryRiderNameInput', 'summarySaveRideBtn'].forEach((id) => document.getElementById(id).classList.remove('hidden'));
    document.querySelector('label[for="summaryRiderNameInput"]').classList.remove('hidden');
    setRideSaveStatus('');
    loadProvisionalLeaderboardRank();
}

// Shows the rank this ride would get and the current top 3, before it is saved
async function loadProvisionalLeaderboardRank() {
    const token = rideLeaderboardToken;
    const score = Math.round(state.totalScore);
    renderLeaderboardRank({ rank: null, total: null, top: [], saved: false });
    const params = new URLSearchParams({
        workoutKey: getWorkoutKey(),
        resistanceMode: state.resistanceMode,
        autoSteer: String(Boolean(state.rideUsedAutoSteer)),
        score: String(score)
    });
    try {
        const res = await fetch(`${RIDE_SCORES_API_URL}?${params}`, { cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (token !== rideLeaderboardToken) return;
        renderLeaderboardRank({ rank: data.rank, total: data.total + 1, top: data.top, saved: false });
    } catch {
        if (token === rideLeaderboardToken) document.getElementById('summaryLeaderboardTop').textContent = 'Leaderboard not available';
    }
}

function renderLeaderboardRank({ rank, total, top, saved, ownEntry = null }) {
    const modeLabel = getLeaderboardLabel(state.resistanceMode, Boolean(state.rideUsedAutoSteer));
    document.getElementById('summaryLeaderboardLabel').textContent = saved ? 'Saved · Your Rank' : 'Your Rank · not saved yet';
    document.getElementById('summaryLeaderboardMedal').textContent = (rank && GHOST_RANK_MEDALS[rank - 1]) || '🏁';
    document.getElementById('summaryLeaderboardRankValue').textContent = rank ? `Rank #${rank} of ${total}` : 'Rank #–';
    document.getElementById('summaryLeaderboardScore').textContent = `${formatSwissNumber(Math.round(state.totalScore))} pts`;
    
    const details = [
        ownEntry ? `${ownEntry.riderName}` : '',
        state.workout.name,
        modeLabel,
        `🔥 ${state.maxStreakSeconds || 0}s`,
        `🦅 ${state.birdsHitCount || 0}`
    ].filter(Boolean).join(' · ');
    document.getElementById('summaryLeaderboardRankDetail').textContent = details;

    const listEl = document.getElementById('summaryLeaderboardTop');
    listEl.replaceChildren();
    top.slice(0, GHOST_LEADERBOARD_SIZE).forEach((entry, idx) => {
        const isOwn = ownEntry && entry.ghostFile === ownEntry.ghostFile;
        const itemEl = document.createElement('li');
        itemEl.className = `flex items-center gap-1.5 ${isOwn ? 'text-blue-300 font-black' : 'text-gray-200'}`;
        const medalEl = document.createElement('span');
        medalEl.textContent = GHOST_RANK_MEDALS[idx];
        const nameEl = document.createElement('span');
        nameEl.className = 'flex-1 min-w-0 truncate';
        nameEl.textContent = entry.riderName || 'Unknown rider';
        
        const detailsEl = document.createElement('span');
        detailsEl.className = 'shrink-0 text-xs text-gray-400 ml-1';
        const streakText = entry.maxStreakSeconds ? `🔥${entry.maxStreakSeconds}s` : '';
        const birdText = entry.birdsHitCount ? `🦅${entry.birdsHitCount}` : '';
        detailsEl.textContent = [streakText, birdText].filter(Boolean).join(' ');
        
        const scoreEl = document.createElement('span');
        scoreEl.className = 'font-mono font-bold';
        scoreEl.textContent = formatSwissNumber(entry.score);
        itemEl.append(medalEl, nameEl, detailsEl, scoreEl);
        listEl.appendChild(itemEl);
    });
    if (top.length === 0 && rank) listEl.textContent = 'No rides yet — be the first!';
}

// Stores the finished ride on server.js: as ghost file (selectable in Ghost Battle) and as highscore
// ranked per workout + terrain
async function saveRideToServer() {
    const input = document.getElementById('summaryRiderNameInput');
    const btn = document.getElementById('summarySaveRideBtn');
    const riderName = input.value.trim().slice(0, 30);
    if (!riderName) {
        input.focus();
        return;
    }
    localStorage.setItem(RIDER_NAME_STORAGE_KEY, riderName);
    const ghostFile = { ...buildGhostRideFile(), riderName };
    input.disabled = true;
    btn.disabled = true;
    setRideSaveStatus('Saving…');
    try {
        const res = await fetch(GHOST_RIDES_API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(ghostFile)
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const result = await res.json();
        rideLeaderboardToken += 1;
        ['summaryRiderNameInput', 'summarySaveRideBtn'].forEach((id) => document.getElementById(id).classList.add('hidden'));
        document.querySelector('label[for="summaryRiderNameInput"]').classList.add('hidden');
        renderLeaderboardRank({ rank: result.rank, total: result.total, top: result.top, saved: true, ownEntry: result.entry });
        setRideSaveStatus('');
        renderWorkoutGhostRides(true);
    } catch (err) {
        input.disabled = false;
        btn.disabled = false;
        setRideSaveStatus(`Not saved: ${err.message}`, 'error');
    }
}

// Sim mode (keyboard/mouse watts) is active whenever no power-source trainer or rower is connected.
function syncSimModeWithPowerDevices() {
    const powerDeviceConnected = bleTrainer.connected || bleRower.connected;
    if (state.simMode === powerDeviceConnected) setSimMode(!powerDeviceConnected);
}

function setSimMode(enabled) {
    state.simMode = enabled;
    const bar = document.getElementById('simControlBar');
    if (state.simMode) {
        bar.classList.remove('hidden');
        const sliderVal = parseInt(document.getElementById('simWattSlider').value, 10);
        state.actualWatts = !isNaN(sliderVal) ? Math.max(0, sliderVal) : 0;
        document.getElementById('simWattSlider').value = state.actualWatts;
        document.getElementById('simWattReadout').textContent = `${state.actualWatts} W`;
    } else {
        bar.classList.add('hidden');
        if (!bleTrainer.connected && !bleRower.connected) {
            state.actualWatts = 0;
            if (!bleCadenceSensor.connected) state.cadence = 0;
        }
    }
    if (typeof syncZeroWattPauseState === 'function') syncZeroWattPauseState();
    updateHeaderAndSetupVisibility();
    updateLiveHud();
}
