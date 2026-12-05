// =========================================================================
// 9. LIVE HUD UPDATER & 1HZ WORKOUT TICK
// =========================================================================
let powerHintDirection = null;

function updatePowerHint(targetWatts, toleranceWatts) {
    const hint = document.getElementById('powerHint');
    const hintText = document.getElementById('powerHintText');
    const direction = state.currentScreen === 'game' && state.isRunning && !state.isCountdownActive && state.actualWatts > 0
        ? (state.actualWatts < targetWatts - toleranceWatts ? 'low'
            : state.actualWatts > targetWatts + toleranceWatts ? 'high' : null)
        : null;

    if (!direction) {
        powerHintDirection = null;
        hint.classList.add('hidden');
        hintText.textContent = '';
        return;
    }

    if (direction === powerHintDirection) return;

    powerHintDirection = direction;
    hint.classList.add('hidden');
    hintText.textContent = direction === 'low' ? '↑ More power' : '↓ Less power';
    void hint.offsetWidth;
    hint.classList.remove('hidden');
}

function updateLiveHud() {
    if (!state.workout) return;
    updateGhostHud();
    const tolW = getAccuracyToleranceWatts();
    const targetWatts = getTargetWattsAtSecond(state.workout, state.elapsedSec, state.ftp);

    const summaryZoneEl = document.getElementById('summaryZoneLabel');
    if (summaryZoneEl) {
        summaryZoneEl.textContent = `Time in ±${tolW}W Gate Zone`;
    }

    const errorWatts = Math.abs(state.actualWatts - targetWatts);
    const inZone = state.actualWatts > 0 && errorWatts <= tolW;
    const isBullseye = state.actualWatts > 0 && errorWatts <= Math.max(2, tolW * 0.25);

    // Canyon terrain slope physics & timeline updates
    const gradSign = state.currentGradientPct > 0 ? '+' : '';
    const targetGradSign = state.targetGradientPct > 0 ? '+' : '';
    const formattedSlope = `${gradSign}${state.currentGradientPct.toFixed(1)}%`;
    const formattedTarget = state.resistanceMode === 'erg'
        ? `ERG Lock: ${targetWatts}W`
        : `Target Slope: ${targetGradSign}${state.targetGradientPct.toFixed(1)}%`;

    const currentGradEl = document.getElementById('currentGradientDisplay');
    if (currentGradEl) currentGradEl.textContent = formattedSlope;
    const targetGradEl = document.getElementById('targetGradientLabel');
    if (targetGradEl) targetGradEl.textContent = formattedTarget;

    const modeLabels = {
        flat: 'Flat',
        hilly: 'Hilly',
        erg: 'ERG Lock'
    };
    const shortModeLabels = {
        flat: 'Flat',
        hilly: 'Hilly',
        erg: 'ERG Lock'
    };
    const gradModeTagEl = document.getElementById('gradientModeTag');
    if (gradModeTagEl) gradModeTagEl.textContent = modeLabels[state.resistanceMode] || 'Hilly';

    const tlTitleEl = document.getElementById('timelineWorkoutTitle');
    if (tlTitleEl && state.workout) tlTitleEl.textContent = state.workout.name;
    const tlModeEl = document.getElementById('timelineResistanceModeBadge');
    if (tlModeEl) tlModeEl.textContent = shortModeLabels[state.resistanceMode] || 'Hilly';
    const tlValEl = document.getElementById('timelineResistanceValue');
    if (tlValEl) tlValEl.textContent = state.resistanceMode === 'erg' ? `${targetWatts}W` : formattedSlope;
    const tlTargetEl = document.getElementById('timelineResistanceTarget');
    if (tlTargetEl) tlTargetEl.textContent = formattedTarget;

    // Arena Glow
    const arenaCard = document.getElementById('hudArenaCard');
    if (arenaCard) {
        if (!state.isRunning) {
            arenaCard.classList.remove('in-zone-glow', 'bullseye-glow');
        } else if (isBullseye) {
            arenaCard.classList.add('bullseye-glow');
            arenaCard.classList.remove('in-zone-glow');
        } else if (inZone) {
            arenaCard.classList.add('in-zone-glow');
            arenaCard.classList.remove('bullseye-glow');
        } else {
            arenaCard.classList.remove('in-zone-glow', 'bullseye-glow');
        }
    }

    // Upper-Right Points, Streak Progress Bar, Centered Watts, Heart Rate & Cadence
    const scoreEl = document.getElementById('totalScoreDisplay');
    if (scoreEl) {
        const formattedScore = formatSwissNumber(state.totalScore);
        if (scoreEl.textContent !== formattedScore) {
            scoreEl.textContent = formattedScore;
            scoreEl.classList.remove('hud-score-pop');
            void scoreEl.offsetWidth;
            scoreEl.classList.add('hud-score-pop');
        }
    }
    const streakEl = document.getElementById('streakSecondsText');
    if (streakEl) streakEl.textContent = `${formatSwissNumber(state.streakSeconds)}s`;
    updateStreakBar();
    const actualWattsEl = document.getElementById('actualWattsDisplay');
    if (actualWattsEl) actualWattsEl.textContent = formatSwissNumber(state.actualWatts);
    updatePowerHint(targetWatts, tolW);
    const heartRateEl = document.getElementById('heartRateDisplay');
    if (heartRateEl) {
        heartRateEl.textContent = (state.heartRate !== null && state.heartRate > 0)
            ? formatSwissNumber(state.heartRate)
            : '--';
    }
    const cadenceEl = document.getElementById('cadenceDisplay');
    if (cadenceEl) cadenceEl.textContent = formatSwissNumber(state.cadence);

    const countdownOverlayEl = document.getElementById('startCountdownOverlay');
    if (countdownOverlayEl) {
        const showGoFlash = state.currentScreen === 'game'
            && !state.isCountdownActive
            && state.countdownGoFlashUntilMs > performance.now();
        const showCountdown = state.currentScreen === 'game' && (state.isCountdownActive || showGoFlash);
        countdownOverlayEl.classList.toggle('hidden', !showCountdown);
        countdownOverlayEl.classList.toggle('flex', showCountdown);
        if (showCountdown) {
            const numEl = document.getElementById('startCountdownNumber');
            const labelEl = document.getElementById('startCountdownLabel');
            const subEl = document.getElementById('startCountdownSubtitle');
            if (state.isCountdownActive) {
                if (numEl) numEl.textContent = String(Math.max(1, state.countdownRemainingSec));
                if (labelEl) labelEl.textContent = 'Get Ready — Start Pedaling!';
                if (subEl) subEl.textContent = `Target first gate: ${targetWatts} W · Live: ${state.actualWatts} W`;
            } else {
                if (numEl) numEl.textContent = 'GO!';
                if (labelEl) labelEl.textContent = 'Flight Started!';
                if (subEl) subEl.textContent = 'Fly through the gates!';
            }
        }
    }

    const pauseOverlayEl = document.getElementById('zeroWattPauseOverlay');
    if (pauseOverlayEl) {
        const showZeroWattPause = state.currentScreen === 'game'
            && state.hasStartedSession
            && !state.isCountdownActive
            && !state.isRunning
            && state.isAutoPaused;
        pauseOverlayEl.classList.toggle('hidden', !showZeroWattPause);
        pauseOverlayEl.classList.toggle('flex', showZeroWattPause);
    }

    updateFtpTestHudUI();
    updateExpectedWorkoutMetricsUI();
    drawWorkoutTimeline();
}

// Fills from left to right until the next ring-streak bonus, then starts over.
function updateStreakBar() {
    const fillEl = document.getElementById('streakBarFill');
    const nextEl = document.getElementById('streakNextBonusText');
    if (!fillEl) return;

    const streak = state.streakSeconds;
    const progress = streak % RING_STREAK_MILESTONE;
    const milestoneReached = streak > 0 && progress === 0;
    const pct = milestoneReached ? 100 : (progress / RING_STREAK_MILESTONE) * 100;
    const prevPct = parseFloat(fillEl.style.width) || 0;
    // Jump back instantly on reset/break instead of animating the bar backwards
    fillEl.style.transition = pct < prevPct ? 'none' : '';
    fillEl.style.width = `${pct}%`;
    const redness = Math.min(streak / (RING_STREAK_MILESTONE * 4), 1);
    fillEl.style.backgroundColor = `hsl(0 90% ${75 - redness * 33}%)`;

    if (nextEl) {
        const currentTier = Math.floor(streak / RING_STREAK_MILESTONE);
        nextEl.textContent = milestoneReached
            ? `Bonus +${formatSwissNumber(RING_STREAK_BONUS_PER_TIER * currentTier)}!`
            : `Next bonus in ${RING_STREAK_MILESTONE - progress}s · +${formatSwissNumber(RING_STREAK_BONUS_PER_TIER * (currentTier + 1))}`;
    }
}

function computeBestOneMinuteAvgWatts(samples = state.samples) {
    if (!samples || samples.length === 0) return 0;
    const windowLen = Math.min(60, samples.length);
    let rollingSum = 0;
    let bestAvg = 0;
    for (let i = 0; i < samples.length; i++) {
        rollingSum += Math.max(0, Number(samples[i].actualWatts) || 0);
        if (i >= windowLen) {
            rollingSum -= Math.max(0, Number(samples[i - windowLen].actualWatts) || 0);
        }
        if (i + 1 >= windowLen) {
            const avg = rollingSum / windowLen;
            if (avg > bestAvg) bestAvg = avg;
        }
    }
    return bestAvg;
}

function computeFtpFromSamples(samples = state.samples) {
    const bestOneMinWatts = computeBestOneMinuteAvgWatts(samples);
    const rawFtp = Math.round(bestOneMinWatts * 0.75);
    const clampedFtp = bestOneMinWatts > 0 ? Math.max(50, Math.min(600, rawFtp)) : state.ftp;
    return {
        bestOneMinWatts,
        calculatedFtp: clampedFtp
    };
}

function updateFtpTestHudUI() {
    const isFtpTest = Boolean(state.workout && state.workout.isFtpTest);
    const bannerEl = document.getElementById('ftpTestActiveBanner');
    const stopCountdownEl = document.getElementById('ftpTestStopCountdown');
    const hudRowEl = document.getElementById('ftpTestHudRow');

    if (bannerEl) {
        bannerEl.classList.toggle('hidden', !isFtpTest);
        bannerEl.classList.toggle('flex', isFtpTest);
    }
    if (hudRowEl) {
        hudRowEl.classList.toggle('hidden', !isFtpTest);
        hudRowEl.classList.toggle('flex', isFtpTest);
    }

    const showPauseFtpCountdown = isFtpTest
        && state.isAutoPaused
        && !state.isRunning
        && state.ftpTestPedalingStarted;
    const remSec = Math.max(0, FTP_TEST_STOP_THRESHOLD_SECONDS - state.ftpTestZeroPedalSeconds);

    const pauseCountdownBlock = document.getElementById('pauseFtpCountdownBlock');
    const pauseCard = document.getElementById('zeroWattPauseCard');
    if (pauseCountdownBlock) {
        pauseCountdownBlock.classList.toggle('hidden', !showPauseFtpCountdown);
        pauseCountdownBlock.classList.toggle('flex', showPauseFtpCountdown);
    }
    if (pauseCard) {
        pauseCard.classList.toggle('border-blue-400/60', !showPauseFtpCountdown);
        pauseCard.classList.toggle('border-blue-500/80', showPauseFtpCountdown);
        pauseCard.classList.toggle('shadow-blue-500/25', showPauseFtpCountdown);
    }
    if (showPauseFtpCountdown) {
        const valEl = document.getElementById('pauseFtpCountdownValue');
        const barEl = document.getElementById('pauseFtpCountdownBar');
        if (valEl) valEl.textContent = `${remSec}s`;
        if (barEl) {
            const pct = Math.max(0, Math.min(100, (remSec / Math.max(1, FTP_TEST_STOP_THRESHOLD_SECONDS)) * 100));
            barEl.style.width = `${pct}%`;
        }
    }

    if (!isFtpTest) return;

    if (stopCountdownEl) {
        const showCountdown = (state.isRunning || state.isAutoPaused) && state.ftpTestPedalingStarted && state.ftpTestZeroPedalSeconds > 0;
        stopCountdownEl.classList.toggle('hidden', !showCountdown);
        if (showCountdown) {
            stopCountdownEl.textContent = `Stopping in ${remSec}s`;
        }
    }

    const { bestOneMinWatts, calculatedFtp } = computeFtpFromSamples(state.samples);
    const bestEl = document.getElementById('ftpTestBestMinWatts');
    const estEl = document.getElementById('ftpTestEstWatts');
    if (bestEl) bestEl.textContent = formatSwissNumber(Math.round(bestOneMinWatts));
    if (estEl) estEl.textContent = state.samples.length > 0 ? formatSwissNumber(calculatedFtp) : '--';
}

const WORKOUT_CATEGORIES = {
    recovery: { label: 'Recovery', zone: '45–55% FTP', hint: 'Easy spinning to flush the legs' },
    endurance: { label: 'Endurance', zone: '65–72% FTP', hint: 'Relaxed rolling for your aerobic base' },
    tempo: { label: 'Tempo', zone: '85–95% FTP', hint: 'Sweet Spot, Over-Unders & climbing strength' },
    intervals: { label: 'Intervals', zone: '>105% FTP', hint: 'Short, hard efforts like 30/30s or Tabata' },
    fun: { label: 'Fun', zone: '<30 min', hint: 'Short arcade flights just for fun' },
    ftp_test: { label: 'FTP Test', zone: 'Ramp to exhaustion', hint: 'Maximal ramp test to determine your FTP' }
};
const WORKOUT_CATEGORY_BADGE_CLASS = 'bg-blue-500/15 text-blue-300 border-blue-500/35';

function categorizeWorkout(workout, ftpInputVal = state.ftp) {
    const key = classifyWorkoutCategory(workout, ftpInputVal);
    return { key, meta: WORKOUT_CATEGORIES[key] };
}

function computeExpectedWorkoutMetrics(workout = state.workout, ftpInputVal = state.ftp) {
    if (!workout || !workout.totalDuration || workout.totalDuration <= 0) {
        return {
            expectedAvgWatts: 0,
            expectedTss: 0,
            intensityFactor: 0,
            peakWatts: 0,
            ftp: Math.max(50, Number(ftpInputVal) || 200)
        };
    }

    const count = Math.max(1, Math.round(workout.totalDuration));
    const ftp = Math.max(50, Number(ftpInputVal) || 200);
    const targetWattsBySec = new Array(count);
    let sumWatts = 0;
    let peakWatts = 0;
    let sumFourthPower = 0;
    let rollingSum = 0;
    const windowSize = Math.min(30, count);

    for (let i = 0; i < count; i++) {
        const w = getTargetWattsAtSecond(workout, i, ftp);
        targetWattsBySec[i] = w;
        sumWatts += w;
        if (w > peakWatts) peakWatts = w;
        rollingSum += w;
        if (i >= windowSize) {
            rollingSum -= targetWattsBySec[i - windowSize];
        }
        const currentWindowLen = Math.min(i + 1, windowSize);
        const rollingAvg = rollingSum / currentWindowLen;
        sumFourthPower += Math.pow(rollingAvg, 4);
    }

    const expectedAvgWatts = sumWatts / count;
    const normalizedPower = Math.pow(sumFourthPower / count, 0.25);
    const intensityFactor = normalizedPower / ftp;
    const expectedTss = ((count * normalizedPower * intensityFactor) / (ftp * 3600)) * 100;

    return {
        expectedAvgWatts,
        expectedTss,
        intensityFactor,
        peakWatts,
        ftp
    };
}

function updateExpectedWorkoutMetricsUI() {
    const avgEl = document.getElementById('expectedAvgWattsLabel');
    const ifEl = document.getElementById('expectedIfLabel');
    const tssEl = document.getElementById('expectedTssLabel');
    if (!avgEl && !tssEl && !ifEl) return;

    const { expectedAvgWatts, expectedTss, intensityFactor } = computeExpectedWorkoutMetrics(state.workout, state.ftp);
    if (avgEl) avgEl.textContent = `${Math.round(expectedAvgWatts)} W`;
    if (ifEl) ifEl.textContent = intensityFactor.toFixed(2);
    if (tssEl) tssEl.textContent = expectedTss.toFixed(1);

    const tagsContainer = document.getElementById('selectedWorkoutTags');
    if (tagsContainer && state.workout) {
        const cat = categorizeWorkout(state.workout, state.ftp);
        tagsContainer.innerHTML = '';
        const catBadge = document.createElement('span');
        catBadge.className = `px-2.5 py-1 rounded-xl border font-bold ${WORKOUT_CATEGORY_BADGE_CLASS}`;
        catBadge.textContent = `${cat.meta.label} · ${cat.meta.zone}`;
        tagsContainer.appendChild(catBadge);
    }
}

function computeTrainingMetrics() {
    const count = state.samples.length;
    if (count === 0) {
        return {
            durationSec: 0,
            avgWatts: 0,
            maxWatts: 0,
            expectedAvgWatts: 0,
            normalizedPower: 0,
            intensityFactor: 0,
            tss: 0,
            totalWorkJoules: 0,
            avgCadence: 0,
            avgHeartRate: null,
            maxHeartRate: null
        };
    }

    let sumWatts = 0;
    let sumTargetWatts = 0;
    let maxWatts = 0;
    let sumCadence = 0;
    let sumHeartRate = 0;
    let countHeartRate = 0;
    let maxHeartRate = 0;

    state.samples.forEach((s) => {
        sumWatts += s.actualWatts;
        sumTargetWatts += s.targetWatts;
        if (s.actualWatts > maxWatts) maxWatts = s.actualWatts;
        sumCadence += s.cadence;
        if (s.heartRate !== null && s.heartRate !== undefined && s.heartRate > 0) {
            sumHeartRate += s.heartRate;
            countHeartRate += 1;
            if (s.heartRate > maxHeartRate) maxHeartRate = s.heartRate;
        }
    });

    const avgWatts = sumWatts / count;
    const expectedAvgWatts = sumTargetWatts / count;
    const avgCadence = sumCadence / count;
    const avgHeartRate = countHeartRate > 0 ? sumHeartRate / countHeartRate : null;
    const resolvedMaxHeartRate = countHeartRate > 0 ? maxHeartRate : null;

    let sumFourthPower = 0;
    let rollingSum = 0;
    const windowSize = Math.min(30, count);
    for (let i = 0; i < count; i++) {
        rollingSum += state.samples[i].actualWatts;
        if (i >= windowSize) {
            rollingSum -= state.samples[i - windowSize].actualWatts;
        }
        const currentWindowLen = Math.min(i + 1, windowSize);
        const rollingAvg = rollingSum / currentWindowLen;
        sumFourthPower += Math.pow(rollingAvg, 4);
    }
    const normalizedPower = Math.pow(sumFourthPower / count, 0.25);
    const ftp = Math.max(50, state.ftp);
    const intensityFactor = normalizedPower / ftp;
    const tss = ((count * normalizedPower * intensityFactor) / (ftp * 3600)) * 100;

    return {
        durationSec: count,
        avgWatts,
        maxWatts,
        expectedAvgWatts,
        normalizedPower,
        intensityFactor,
        tss,
        totalWorkJoules: sumWatts,
        avgCadence,
        avgHeartRate,
        maxHeartRate: resolvedMaxHeartRate,
        ftp
    };
}

function isZeroWattPauseCondition() {
    const hasDedicatedCadenceZero = !state.simMode && bleCadenceSensor.connected && state.cadence <= 0 && state.actualWatts < 20;
    return (Number(state.actualWatts) || 0) <= 0 || hasDedicatedCadenceZero;
}

function syncZeroWattPauseState() {
    if (state.currentScreen !== 'game' || !state.workout || !state.hasStartedSession || state.isCountdownActive) {
        return false;
    }
    const zeroWatts = isZeroWattPauseCondition();
    if (zeroWatts && state.isRunning) {
        state.isRunning = false;
        state.isAutoPaused = true;
        if (!bleCadenceSensor.connected) state.cadence = 0;
        syncActionButtonsUI();
        updateLiveHud();
        return true;
    }
    if (!zeroWatts && !state.isRunning && state.isAutoPaused) {
        state.isRunning = true;
        state.isAutoPaused = false;
        state.ftpTestZeroPedalSeconds = 0;
        syncActionButtonsUI();
        updateLiveHud();
        return true;
    }
    return false;
}

function executeWorkoutTick() {
    if (!state.workout || state.isCountdownActive) return;
    if (!state.isRunning && !state.isAutoPaused) return;
    if (state.isAutoPaused && (state.currentScreen !== 'game' || !state.hasStartedSession)) return;

    stepTerrainGradient();
    const targetWatts = getTargetWattsAtSecond(state.workout, state.elapsedSec, state.ftp);

    if ((bleTrainer.connected || bleRower.connected) && !state.simMode) {
        state.actualWatts = getThreeSecondAverageKickrWatts();
    }
    if (bleTrainer.connected) {
        if (state.resistanceMode === 'erg') {
            bleTrainer.setErgTargetWatts(targetWatts);
        } else {
            bleTrainer.setSimulationGrade(state.currentGradientPct);
        }
    }

    if (state.simMode) {
        const slider = document.getElementById('simWattSlider');
        state.actualWatts = parseInt(slider.value, 10) || 0;
        if (!bleCadenceSensor.connected) {
            state.cadence = state.actualWatts > 0 ? Math.round(88 + (Math.random() - 0.5) * 6) : 0;
        }
    }

    syncZeroWattPauseState();

    const isFtpTest = Boolean(state.workout && state.workout.isFtpTest);

    // Pause mode when the trainer / virtual power is 0 W: freeze workout progression, motion and music
    if (!state.isRunning) {
        if (!bleCadenceSensor.connected) state.cadence = 0;

        if (isFtpTest && state.ftpTestPedalingStarted) {
            state.ftpTestZeroPedalSeconds += 1;
            updateLiveHud();
            if (state.ftpTestZeroPedalSeconds >= FTP_TEST_STOP_THRESHOLD_SECONDS) {
                state.ftpTestAutoStopped = true;
                prepareWorkoutScreenshot();
                finishWorkoutAndShowSummary();
            }
            return;
        }

        updateLiveHud();
        return;
    }

    if (isFtpTest) {
        state.ftpTestPedalingStarted = true;
        state.ftpTestZeroPedalSeconds = 0;
    }

    // A ride counts as auto-steered (separate leaderboard) if auto-steer was on for any scored second
    if (state.autoSteer) state.rideUsedAutoSteer = true;
    const prevCombo = state.comboMultiplier;
    const tolW = getAccuracyToleranceWatts();

    if (isRelaxBreakStartSecond(state.workout, state.elapsedSec)) {
        spawnRelaxSplash();
    }

    // No rings to fly through (relax break / extra climb gap): no points, but the streak is kept alive
    if (isRingFreeSecond(state.workout, state.elapsedSec, state.ftp)) {
        const inZone = state.actualWatts > 0 && Math.abs(state.actualWatts - targetWatts) <= tolW;
        if (inZone) state.inZoneSeconds += 1;
        state.lastPointsAwarded = 0;
        spawnGhostCollectedPoints();
        state.samples.push({
            timestampMs: Date.now(),
            elapsedSec: state.elapsedSec,
            targetWatts,
            actualWatts: state.actualWatts,
            heartRate: state.heartRate,
            cadence: state.cadence,
            gradientPct: state.currentGradientPct,
            inZone,
            isBullseye: false,
            points: 0,
            totalScore: state.totalScore
        });
        advanceWorkoutSecond();
        return;
    }

    const gateY = wattsToSkyAltitudeY(targetWatts, state.ftp, state.currentGradientPct);
    const donutRadius = getDonutRadiusForTargetWatts(targetWatts, state.ftp, state.currentGradientPct);
    const dragonClearanceY = dragon3D
        ? (typeof dragon3D.dragonClearanceY === 'number' ? dragon3D.dragonClearanceY : dragon3D.dragonCurrentY)
        : Infinity;
    const dragonAltitudeDiff = Math.abs(dragonClearanceY - gateY);
    const dragonHorizontalDiff = dragon3D ? Math.abs(dragon3D.dragonSteerOffsetX) : Math.abs(state.dragonSteerOffsetX || 0);
    const radialDistFromGateCenter = Math.hypot(dragonHorizontalDiff, dragonAltitudeDiff);
    const missedGateLeftOrRight = dragonHorizontalDiff > donutRadius;
    const clearedGateThisSec = Boolean(dragon3D && dragon3D.lastClearedGateWorkoutSec === state.elapsedSec);
    const withinWattTolerance = state.actualWatts > 0 && Math.abs(state.actualWatts - targetWatts) <= tolW;
    const flewThroughDonut = withinWattTolerance && !missedGateLeftOrRight && (clearedGateThisSec || (dragonAltitudeDiff <= donutRadius && radialDistFromGateCenter <= donutRadius));
    const evalRes = evaluateAccuracyTick(
        state.actualWatts,
        targetWatts,
        state.streakSeconds,
        flewThroughDonut,
        dragonAltitudeDiff,
        donutRadius,
        tolW
    );

    if (evalRes.inZone) {
        state.streakSeconds += 1;
        if (state.streakSeconds > state.maxStreakSeconds) {
            state.maxStreakSeconds = state.streakSeconds;
        }
        state.inZoneSeconds += 1;
        state.comboMultiplier = evalRes.combo;
        state.lastPointsAwarded = evalRes.points;
        state.totalScore += evalRes.points;

        const arenaRect = document.getElementById('hudArenaCard').getBoundingClientRect();
        const burstX = arenaRect.left + arenaRect.width * 0.5 + (Math.random() - 0.5) * 120;
        const burstY = arenaRect.top + arenaRect.height * 0.45;
        fxEngine.spawnAccuracyBurst(burstX, burstY, evalRes.accuracyFactor, evalRes.isBullseye);
        spawnFloatingScorePopup(evalRes.points, evalRes.isBullseye, evalRes.ratioPct);

        // One ring spawns per workout second, so the in-zone streak equals consecutive rings cleared
        if (state.streakSeconds % RING_STREAK_MILESTONE === 0) {
            const tier = state.streakSeconds / RING_STREAK_MILESTONE;
            const bonusPts = RING_STREAK_BONUS_PER_TIER * tier;
            state.ringStreakLevelCounts[tier] = (state.ringStreakLevelCounts[tier] || 0) + 1;
            state.totalScore += bonusPts;
            spawnRingStreakSplash(state.streakSeconds, tier, bonusPts);
            fxEngine.spawnAccuracyBurst(arenaRect.left + arenaRect.width * 0.5, arenaRect.top + arenaRect.height * 0.3, 1, true);
            soundEngine.playRingStreakBonus(tier);
        } else if (state.comboMultiplier > prevCombo) {
            soundEngine.playComboUp();
        } else {
            soundEngine.playPointTick(evalRes.accuracyFactor, state.comboMultiplier);
        }
    } else {
        state.streakSeconds = 0;
        state.comboMultiplier = 1.0;
        state.lastPointsAwarded = 0;
    }
    spawnGhostCollectedPoints();

    state.samples.push({
        timestampMs: Date.now(),
        elapsedSec: state.elapsedSec,
        targetWatts,
        actualWatts: state.actualWatts,
        heartRate: state.heartRate,
        cadence: state.cadence,
        gradientPct: state.currentGradientPct,
        inZone: evalRes.inZone,
        isBullseye: evalRes.isBullseye,
        points: evalRes.points,
        totalScore: state.totalScore
    });

    advanceWorkoutSecond();
}

function advanceWorkoutSecond() {
    state.elapsedSec += 1;

    if (state.elapsedSec < state.workout.totalDuration) {
        syncGradientAtSecond(state.elapsedSec);
        const nextTargetWatts = getTargetWattsAtSecond(state.workout, state.elapsedSec, state.ftp);
        if (bleTrainer.connected) {
            if (state.resistanceMode === 'erg') {
                bleTrainer.setErgTargetWatts(nextTargetWatts);
            } else {
                bleTrainer.setSimulationGrade(state.currentGradientPct);
            }
        }
    }

    updateLiveHud();

    if (state.elapsedSec >= state.workout.totalDuration) {
        prepareWorkoutScreenshot();
        finishWorkoutAndShowSummary();
    }
}

function syncActionButtonsUI() {
    const finishBtn = document.getElementById('finishWorkoutBtn');
    if (finishBtn) finishBtn.disabled = !state.hasStartedSession;
    updateHeaderAndSetupVisibility();
}

let dragon3D = null;
let startCountdownIntervalId = null;
let startCountdownGoTimeoutId = null;
let workoutTickIntervalId = null;

function restartWorkoutTickInterval() {
    if (workoutTickIntervalId !== null) {
        clearInterval(workoutTickIntervalId);
    }
    workoutTickIntervalId = setInterval(executeWorkoutTick, 1000);
}

function cancelStartCountdown() {
    if (startCountdownIntervalId !== null) {
        clearInterval(startCountdownIntervalId);
        startCountdownIntervalId = null;
    }
    if (startCountdownGoTimeoutId !== null) {
        clearTimeout(startCountdownGoTimeoutId);
        startCountdownGoTimeoutId = null;
    }
    state.isCountdownActive = false;
    state.countdownRemainingSec = 0;
    state.countdownGoFlashUntilMs = 0;
}

function beginActiveFlight() {
    if (!state.workout) return;
    if (!state.startTimeMs) {
        state.startTimeMs = Date.now();
    }
    state.hasStartedSession = true;
    state.forceShowSetupDuringTraining = false;
    if (isZeroWattPauseCondition()) {
        state.isRunning = false;
        state.isAutoPaused = true;
    } else {
        state.isRunning = true;
        state.isAutoPaused = false;
    }
    restartWorkoutTickInterval();
    syncActionButtonsUI();
    updateLiveHud();
}

function beginStartCountdown() {
    cancelStartCountdown();
    state.hasStartedSession = true;
    state.forceShowSetupDuringTraining = false;
    state.isRunning = false;
    state.isAutoPaused = false;
    state.isCountdownActive = true;
    state.countdownRemainingSec = START_COUNTDOWN_SECONDS;

    if (dragon3D) {
        dragon3D.subSec = 0;
        dragon3D.resetGhostToStart();
    }

    soundEngine.playCountdownTick(state.countdownRemainingSec);
    syncActionButtonsUI();
    updateLiveHud();

    startCountdownIntervalId = setInterval(() => {
        if (!state.isCountdownActive || state.currentScreen !== 'game') {
            cancelStartCountdown();
            updateLiveHud();
            return;
        }
        state.countdownRemainingSec -= 1;
        if (state.countdownRemainingSec > 0) {
            soundEngine.playCountdownTick(state.countdownRemainingSec);
            updateLiveHud();
            return;
        }

        // Countdown finished: start real avatar and ghost playback at the exact same instant
        clearInterval(startCountdownIntervalId);
        startCountdownIntervalId = null;
        state.isCountdownActive = false;
        state.countdownRemainingSec = 0;
        state.countdownGoFlashUntilMs = performance.now() + 750;
        state.startTimeMs = Date.now();
        if (dragon3D) {
            dragon3D.subSec = 0;
            dragon3D.resetGhostToStart();
        }
        soundEngine.playCountdownGo();
        beginActiveFlight();
        startCountdownGoTimeoutId = setTimeout(() => {
            startCountdownGoTimeoutId = null;
            state.countdownGoFlashUntilMs = 0;
            updateLiveHud();
        }, 780);
    }, 1000);
}

function startFlight() {
    if (!state.workout || state.isRunning || state.isCountdownActive) return;
    soundEngine.init();
    if (state.elapsedSec >= state.workout.totalDuration) {
        resetWorkoutSession();
    }
    if (!state.hasStartedSession) {
        beginStartCountdown();
        return;
    }
    beginActiveFlight();
}

function pauseFlight() {
    if (state.isCountdownActive) {
        cancelStartCountdown();
        state.hasStartedSession = false;
        state.isRunning = false;
        state.isAutoPaused = false;
        syncActionButtonsUI();
        updateLiveHud();
        return;
    }
    if (!state.isRunning && !state.isAutoPaused) return;
    state.isRunning = false;
    state.isAutoPaused = false;
    syncActionButtonsUI();
    updateLiveHud();
}

function resetWorkoutSession() {
    cancelStartCountdown();
    ghostLastLeader = 0;
    state.isRunning = false;
    state.isAutoPaused = false;
    state.hasStartedSession = false;
    state.forceShowSetupDuringTraining = false;
    state.elapsedSec = 0;
    state.startTimeMs = null;
    if (state.workout) {
        state.gradientProfile = buildSessionGradientProfile();
    }
    regenerateRandomCanyonPath();
    syncGradientAtSecond(0);
    state.totalScore = 0;
    state.lastPointsAwarded = 0;
    state.streakSeconds = 0;
    state.maxStreakSeconds = 0;
    state.ringStreakLevelCounts = {};
    state.comboMultiplier = 1.0;
    state.inZoneSeconds = 0;
    state.gatesPassedCount = 0;
    state.birdsHitCount = 0;
    state.steerLeftPressed = false;
    state.steerRightPressed = false;
    state.mouseSteerInput = 0;
    state.dragonSteerOffsetX = 0;
    state.dragonHeadingAngle = 0;
    state.dragonWorldX = getSimulatedTurnOffsetX(0);
    state.samples = [];
    state.flightTrack = [];
    state.rideUsedAutoSteer = false;
    state.ftpTestPedalingStarted = false;
    state.ftpTestZeroPedalSeconds = 0;
    state.ftpTestAutoStopped = false;
    state.preparedScreenshotDataUrl = null;
    state.preparedScreenshotTimestamp = null;
    updateScreenshotButtonsUI(false);

    if (dragon3D) {
        dragon3D.seedInitialGates();
    }

    syncActionButtonsUI();
    updateLiveHud();
}

function finishWorkoutAndShowSummary() {
    cancelStartCountdown();
    const wasAutoStoppedFtpTest = state.ftpTestAutoStopped;
    state.isRunning = false;
    state.isAutoPaused = false;
    state.hasStartedSession = false;
    state.forceShowSetupDuringTraining = false;
    state.ftpTestZeroPedalSeconds = 0;
    state.ftpTestAutoStopped = false;
    syncActionButtonsUI();

    if (state.samples.length === 0) {
        const targetWatts = getTargetWattsAtSecond(state.workout, 0, state.ftp);
        state.samples.push({
            timestampMs: Date.now(),
            elapsedSec: 0,
            targetWatts,
            actualWatts: state.actualWatts || targetWatts,
            heartRate: state.heartRate,
            cadence: state.cadence || 85,
            inZone: true,
            isBullseye: false,
            points: 50
        });
    }

    const previousFtp = state.ftp;
    const metrics = computeTrainingMetrics();
    const isFtpTest = Boolean(state.workout && state.workout.isFtpTest);
    let calculatedFtpResult = null;

    if (isFtpTest) {
        const { bestOneMinWatts, calculatedFtp } = computeFtpFromSamples(state.samples);
        calculatedFtpResult = {
            bestOneMinWatts,
            calculatedFtp,
            previousFtp
        };
        if (bestOneMinWatts > 0 && calculatedFtp >= 50 && calculatedFtp <= 600) {
            const ftpInputEl = document.getElementById('ftpInput');
            if (ftpInputEl) ftpInputEl.value = calculatedFtp;
            applyFtpWatts(calculatedFtp);
        }
    }

    const inZonePct = (state.inZoneSeconds / Math.max(1, state.samples.length)) * 100;
    const wattMatchPct = metrics.expectedAvgWatts > 0
        ? (metrics.avgWatts / metrics.expectedAvgWatts) * 100
        : 100;

    let rank = 'C';
    if (inZonePct >= 90) rank = 'S+';
    else if (inZonePct >= 80) rank = 'S';
    else if (inZonePct >= 65) rank = 'A';
    else if (inZonePct >= 50) rank = 'B';

    state.lastSummary = {
        ...metrics,
        ftp: isFtpTest && calculatedFtpResult ? calculatedFtpResult.calculatedFtp : metrics.ftp,
        calculatedFtp: calculatedFtpResult ? calculatedFtpResult.calculatedFtp : null,
        bestOneMinWatts: calculatedFtpResult ? calculatedFtpResult.bestOneMinWatts : null,
        startTimeMs: state.startTimeMs || (Date.now() - metrics.durationSec * 1000),
        endTimeMs: Date.now(),
        workoutName: state.workout.name,
        resistanceMode: state.resistanceMode
    };

    const summaryHeaderBadgeEl = document.getElementById('summaryHeaderBadge');
    const summarySubtitleEl = document.getElementById('summarySubtitle');
    const ftpCardEl = document.getElementById('summaryFtpTestCard');

    if (isFtpTest && calculatedFtpResult) {
        if (summaryHeaderBadgeEl) {
            summaryHeaderBadgeEl.textContent = 'FTP RAMP TEST COMPLETED';
            summaryHeaderBadgeEl.className = 'text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full bg-blue-500/25 text-blue-200 border border-blue-400/40';
        }
        if (summarySubtitleEl) {
            summarySubtitleEl.textContent = wasAutoStoppedFtpTest
                ? `Auto-stopped after ${FTP_TEST_STOP_THRESHOLD_SECONDS}s without pedaling — your new FTP is saved for future trainings.`
                : 'FTP Ramp Test finished — your newly calculated FTP has been saved for future trainings.';
        }
        if (ftpCardEl) {
            ftpCardEl.classList.remove('hidden');
            const bestMinEl = document.getElementById('summaryBestOneMinWatts');
            const calcFtpEl = document.getElementById('summaryCalculatedFtp');
            const deltaEl = document.getElementById('summaryFtpDeltaLabel');
            if (bestMinEl) bestMinEl.textContent = Math.round(calculatedFtpResult.bestOneMinWatts);
            if (calcFtpEl) calcFtpEl.textContent = calculatedFtpResult.calculatedFtp;
            if (deltaEl) {
                const diff = calculatedFtpResult.calculatedFtp - calculatedFtpResult.previousFtp;
                const diffSign = diff > 0 ? '+' : '';
                deltaEl.textContent = diff === 0
                    ? `Unchanged (${calculatedFtpResult.previousFtp} W)`
                    : `Prev ${calculatedFtpResult.previousFtp} W (${diffSign}${diff} W)`;
                deltaEl.className = diff > 0
                    ? 'px-2 py-0.5 rounded-full bg-blue-500/20 border border-blue-400/50 text-[11px] font-mono font-bold text-blue-300'
                    : 'px-2 py-0.5 rounded-full bg-gray-900/90 border border-gray-700 text-[11px] font-mono font-bold text-gray-300';
            }
        }
    } else {
        if (summaryHeaderBadgeEl) {
            summaryHeaderBadgeEl.textContent = 'DRAGON FLIGHT COMPLETED';
            summaryHeaderBadgeEl.className = 'text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/30';
        }
        if (summarySubtitleEl) {
            summarySubtitleEl.textContent = 'Awesome flight! Here is your complete 3D gate accuracy & power breakdown.';
        }
        if (ftpCardEl) {
            ftpCardEl.classList.add('hidden');
        }
    }

    document.getElementById('summaryWorkoutTitle').textContent = state.workout.name;
    document.getElementById('summaryTerrainMode').textContent = GHOST_MODE_LABELS[state.resistanceMode] || state.resistanceMode;
    document.getElementById('summaryRankBadge').textContent = rank;
    document.getElementById('summaryTotalScore').textContent = formatSwissNumber(state.totalScore);
    document.getElementById('summaryMaxStreak').textContent = `Streak ${formatSwissNumber(state.maxStreakSeconds)}s • ${state.gatesPassedCount} Gates`;
    const streakLevels = Object.entries(state.ringStreakLevelCounts)
        .sort(([levelA], [levelB]) => Number(levelA) - Number(levelB))
        .map(([level, count]) => `Level ${level} × ${formatSwissNumber(count)}`)
        .join(' · ');
    document.getElementById('summaryRingStreakLevels').textContent = streakLevels || 'No streak levels reached';
    document.getElementById('summaryBirdsHit').textContent = formatSwissNumber(state.birdsHitCount);
    document.getElementById('summaryTimeInZone').textContent = `${inZonePct.toFixed(1)}%`;
    document.getElementById('summaryTimeInZoneSec').textContent = `${state.inZoneSeconds}s of ${metrics.durationSec}s`;
    document.getElementById('summaryWattMatchPct').textContent = `${wattMatchPct.toFixed(1)}%`;
    document.getElementById('summaryExpectedWatts').textContent = `Target Avg: ${Math.round(metrics.expectedAvgWatts)} W`;

    document.getElementById('summaryAvgWatts').textContent = Math.round(metrics.avgWatts);
    document.getElementById('summaryMaxWatts').textContent = Math.round(metrics.maxWatts);
    document.getElementById('summaryDuration').textContent = formatDuration(metrics.durationSec);
    document.getElementById('summaryTss').textContent = metrics.tss.toFixed(1);
    document.getElementById('summaryFtpUsed').textContent = previousFtp;
    document.getElementById('summaryNp').textContent = Math.round(metrics.normalizedPower);
    document.getElementById('summaryIf').textContent = metrics.intensityFactor.toFixed(2);
    document.getElementById('summaryWorkKj').textContent = (metrics.totalWorkJoules / 1000).toFixed(1);
    document.getElementById('summaryAvgCadence').textContent = Math.round(metrics.avgCadence);

    const ghostResultEl = document.getElementById('summaryGhostResult');
    ghostResultEl.textContent = getGhostRaceResultText();
    ghostResultEl.classList.toggle('hidden', !state.ghost);

    prepareRideSaveForm();

    syncSummaryScreenshotDialogUI();
    setScreen('summary');

    soundEngine.playFinishFanfare();
    fxEngine.spawnAccuracyBurst(window.innerWidth * 0.35, window.innerHeight * 0.35, 1, true);
    fxEngine.spawnAccuracyBurst(window.innerWidth * 0.65, window.innerHeight * 0.35, 1, true);
}

let parsedPresetsCache = null;
function getParsedPresets() {
    if (!parsedPresetsCache) {
        parsedPresetsCache = Object.entries(PRESET_WORKOUTS).map(([key, xml]) => ({
            key,
            workout: parseZwiftWorkoutXml(xml)
        }));
    }
    return parsedPresetsCache;
}

function syncWorkoutCategoryTabsUI(presets) {
    document.querySelectorAll('[data-workout-category]').forEach((btn) => {
        const key = btn.getAttribute('data-workout-category');
        const active = key === state.workoutCategory;
        const meta = WORKOUT_CATEGORIES[key];
        btn.setAttribute('aria-selected', String(active));
        btn.title = meta ? `${meta.zone} – ${meta.hint}` : '';
        btn.className = active
            ? 'px-2.5 py-1 rounded-lg text-[11px] font-black bg-blue-500/20 text-blue-300 border border-blue-400/50 cursor-pointer transition'
            : 'px-2.5 py-1 rounded-lg text-[11px] font-semibold text-gray-400 hover:text-gray-200 hover:bg-gray-800 border border-transparent cursor-pointer transition';
        const countEl = btn.querySelector('[data-category-count]');
        if (countEl) countEl.textContent = presets.filter((p) => p.categoryKey === key).length;
    });
    const hintEl = document.getElementById('workoutCategoryHint');
    const meta = WORKOUT_CATEGORIES[state.workoutCategory];
    if (hintEl && meta) hintEl.textContent = `${meta.zone} · ${meta.hint}`;
}

function renderPresetWorkoutCards() {
    const grid = document.getElementById('presetCardsGrid');
    if (!grid) return;
    const presets = getParsedPresets().map((preset) => ({
        ...preset,
        categoryKey: categorizeWorkout(preset.workout, state.ftp).key
    }));
    syncWorkoutCategoryTabsUI(presets);
    const filtered = presets
        .filter(({ categoryKey }) => categoryKey === state.workoutCategory)
        .sort((a, b) => a.workout.totalDuration - b.workout.totalDuration);

    grid.innerHTML = '';
    if (filtered.length === 0) {
        const emptyDiv = document.createElement('div');
        emptyDiv.className = 'col-span-full rounded-2xl border border-gray-800 bg-gray-900/60 p-5 text-center text-xs text-gray-400';
        emptyDiv.textContent = 'No built-in workouts in this category yet — upload your own Zwift .zwo file.';
        grid.appendChild(emptyDiv);
        return;
    }

    filtered.forEach(({ key, workout, categoryKey }) => {
        const isSelected = state.selectedPresetKey === key;
        const card = document.createElement('button');
        card.type = 'button';
        card.setAttribute('data-preset-card', key);
        card.className = isSelected
            ? 'text-left rounded-2xl p-3 border transition cursor-pointer bg-blue-500/15 border-blue-400/60 shadow-md shadow-blue-500/10 flex flex-col justify-between gap-1.5'
            : 'text-left rounded-2xl p-3 border transition cursor-pointer bg-gray-900/80 hover:bg-gray-800/90 border-gray-800 hover:border-gray-700 flex flex-col justify-between gap-1.5';

        const topRow = document.createElement('div');
        topRow.className = 'flex items-start justify-between gap-2';
        const titleSpan = document.createElement('span');
        titleSpan.className = isSelected
            ? 'text-xs font-black text-white leading-snug'
            : 'text-xs font-bold text-gray-100 leading-snug';
        titleSpan.textContent = workout.name;
        const metaDiv = document.createElement('div');
        metaDiv.className = 'flex items-center gap-1 shrink-0';
        if (hasGhostRideForWorkout(key, workout)) metaDiv.appendChild(createGhostAvailableIcon());
        const durSpan = document.createElement('span');
        durSpan.className = 'px-1.5 py-0.5 rounded bg-gray-950 border border-gray-800 text-[10px] font-mono font-bold text-blue-300 whitespace-nowrap';
        durSpan.textContent = workout.isFtpTest ? `≤${formatDuration(workout.totalDuration)}` : formatDuration(workout.totalDuration);
        metaDiv.appendChild(durSpan);
        topRow.append(titleSpan, metaDiv);
        card.appendChild(topRow);

        const goal = categoryKey === 'fun' || categoryKey === 'ftp_test' ? null : getWorkoutTrainingGoal(key, workout);
        if (goal) {
            const goalTitle = document.createElement('div');
            goalTitle.className = 'text-[11px] font-black text-blue-300 leading-snug';
            goalTitle.textContent = goal.title;
            card.appendChild(goalTitle);
        }
        const descP = document.createElement('p');
        descP.className = 'text-[11px] text-gray-400 line-clamp-2 leading-snug';
        descP.textContent = goal ? goal.description : (workout.description || '');
        card.appendChild(descP);

        if (categoryKey !== 'fun' && !workout.isFtpTest) {
            const { expectedTss } = computeExpectedWorkoutMetrics(workout, state.ftp);
            const tssDiv = document.createElement('div');
            tssDiv.className = 'text-[10px] font-mono text-gray-300 pt-1 border-t border-gray-800/80';
            tssDiv.textContent = `TSS ${expectedTss.toFixed(0)}`;
            card.appendChild(tssDiv);
        }

        card.addEventListener('click', () => {
            loadWorkoutFromXml(PRESET_WORKOUTS[key], key);
        });
        grid.appendChild(card);
    });
}

function loadWorkoutFromXml(xmlString, presetKey = null) {
    const parsed = parseZwiftWorkoutXml(xmlString);
    state.workout = parsed;
    state.selectedPresetKey = presetKey;
    state.workoutXml = xmlString;
    if (state.ghost && state.ghost.workoutXml !== xmlString) {
        clearGhostRide();
    }
    const titleEl = document.getElementById('workoutTitleLabel');
    if (titleEl) titleEl.textContent = parsed.name;
    const tlTitleEl = document.getElementById('timelineWorkoutTitle');
    if (tlTitleEl) tlTitleEl.textContent = parsed.name;
    const descEl = document.getElementById('workoutDescriptionLabel');
    const goal = getWorkoutTrainingGoal(presetKey, parsed);
    const goalEl = document.getElementById('workoutTrainingGoal');
    goalEl.classList.toggle('hidden', !goal);
    if (goal) {
        document.getElementById('workoutTrainingGoalTitle').textContent = goal.title;
        document.getElementById('workoutTrainingGoalDescription').textContent = goal.description;
    }
    if (descEl) {
        descEl.classList.toggle('hidden', Boolean(goal));
        descEl.textContent = parsed.description || 'Structured target-watt flight through 3D Sky Donut Gates.';
    }
    const durEl = document.getElementById('workoutDurationLabel');
    if (durEl) durEl.textContent = formatDuration(parsed.totalDuration);
    const ftpHintEl = document.getElementById('workoutFtpTestHint');
    if (ftpHintEl) ftpHintEl.classList.toggle('hidden', !parsed.isFtpTest);
    const zwoBadge = document.getElementById('customZwoBadge');
    if (zwoBadge) zwoBadge.classList.toggle('hidden', Boolean(presetKey));
    renderPresetWorkoutCards();
    resetWorkoutSession();
    renderWorkoutGhostRides();
}
