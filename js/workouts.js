// =========================================================================
// 1. PRESET WORKOUTS & ZWIFT (.ZWO) XML PARSER
// =========================================================================
const WORKOUT_TRAINING_GOALS = {
    express30_active_recovery: {
        title: 'Active Recovery',
        description: 'Spin easy to flush your legs and speed up recovery between hard sessions.'
    },
    endurance45_aerobic_base: {
        title: 'Aerobic Base',
        description: 'Build your aerobic engine and fat metabolism with steady, conversational-pace riding.'
    },
    express30_tabata_micro_bursts: {
        title: 'VO2max & Sprint Punch',
        description: 'Maximize the stimulus for your cardiovascular system and anaerobic capacity in minimal time.'
    },
    express30_billat_30_30: {
        title: 'VO2max',
        description: 'Improve aerobic capacity by keeping oxygen uptake high for longer while limiting fatigue.'
    },
    express30_sweet_spot: {
        title: 'Endurance & Tempo Toughness',
        description: 'Build endurance and sustained tempo power, even when you are slightly fatigued.'
    },
    express30_over_under: {
        title: 'Threshold Power (FTP)',
        description: 'Improve threshold power and lactate clearance under load for intense rides.'
    },
    express30_low_cadence_strength: {
        title: 'Climbing & Torque',
        description: 'Build climbing-specific leg strength and torque through low-cadence pedaling.'
    }
};

function getWorkoutTrainingGoal(presetKey, workout) {
    if (!presetKey || !workout) return null;
    return WORKOUT_TRAINING_GOALS[presetKey] || null;
}

const PRESET_WORKOUTS = {
    kickr_arcade: `<?xml version="1.0" encoding="UTF-8"?>
<workout_file>
    <author>Loop Kicker Journey Arcade</author>
    <name>KICKR Arcade Pyramid</name>
    <description>Progressive watt accuracy pyramid flying through 3D Sky Donut Gates.</description>
    <sportType>bike</sportType>
    <workout>
        <Warmup Duration="90" PowerLow="0.50" PowerHigh="0.70"/>
        <SteadyState Duration="90" Power="0.75"/>
        <SteadyState Duration="90" Power="0.88"/>
        <SteadyState Duration="60" Power="1.00"/>
        <SteadyState Duration="90" Power="0.88"/>
        <SteadyState Duration="90" Power="0.75"/>
        <Cooldown Duration="90" PowerLow="0.70" PowerHigh="0.50"/>
    </workout>
</workout_file>`,
    sky_sine_ramps: `<?xml version="1.0" encoding="UTF-8"?>
<workout_file>
    <author>Loop Kicker Journey Sky Master</author>
    <name>Sky Serpent Up &amp; Down Ramps</name>
    <description>Continuous ascending and descending watt ramps where the 3D donut gates weave smoothly up and down through the clouds.</description>
    <sportType>bike</sportType>
    <workout>
        <Warmup Duration="45" PowerLow="0.50" PowerHigh="0.76"/>
        <Ramp Duration="45" PowerLow="0.76" PowerHigh="1.05"/>
        <Ramp Duration="40" PowerLow="1.05" PowerHigh="0.62"/>
        <Ramp Duration="45" PowerLow="0.62" PowerHigh="1.15"/>
        <Ramp Duration="40" PowerLow="1.15" PowerHigh="0.58"/>
        <Ramp Duration="50" PowerLow="0.58" PowerHigh="1.22"/>
        <SteadyState Duration="20" Power="1.22"/>
        <Ramp Duration="45" PowerLow="1.22" PowerHigh="0.55"/>
        <Ramp Duration="45" PowerLow="0.55" PowerHigh="1.08"/>
        <Ramp Duration="35" PowerLow="1.08" PowerHigh="0.72"/>
        <Ramp Duration="45" PowerLow="0.72" PowerHigh="1.26"/>
        <Ramp Duration="45" PowerLow="1.26" PowerHigh="0.60"/>
        <Ramp Duration="50" PowerLow="0.60" PowerHigh="1.18"/>
        <Ramp Duration="40" PowerLow="1.18" PowerHigh="0.66"/>
        <Ramp Duration="45" PowerLow="0.66" PowerHigh="1.30"/>
        <Ramp Duration="50" PowerLow="1.30" PowerHigh="0.54"/>
        <Ramp Duration="45" PowerLow="0.54" PowerHigh="1.12"/>
        <Ramp Duration="40" PowerLow="1.12" PowerHigh="0.68"/>
        <Ramp Duration="35" PowerLow="0.68" PowerHigh="1.24"/>
        <Cooldown Duration="55" PowerLow="1.24" PowerHigh="0.46"/>
    </workout>
</workout_file>`,
    alpine_switchback_ramps: `<?xml version="1.0" encoding="UTF-8"?>
<workout_file>
    <author>Loop Kicker Journey Alpine</author>
    <name>Alpine Switchback Double Ramps</name>
    <description>Multi-stage mountain switchbacks combining double upward power ramps, summit sprints, and steep downward descent ramps.</description>
    <sportType>bike</sportType>
    <workout>
        <Warmup Duration="60" PowerLow="0.48" PowerHigh="0.74"/>
        <Ramp Duration="45" PowerLow="0.74" PowerHigh="0.96"/>
        <Ramp Duration="40" PowerLow="0.96" PowerHigh="1.18"/>
        <SteadyState Duration="20" Power="1.24"/>
        <Ramp Duration="50" PowerLow="1.24" PowerHigh="0.58"/>
        <Ramp Duration="45" PowerLow="0.58" PowerHigh="0.92"/>
        <Ramp Duration="35" PowerLow="0.92" PowerHigh="0.72"/>
        <Ramp Duration="45" PowerLow="0.72" PowerHigh="1.14"/>
        <Ramp Duration="35" PowerLow="1.14" PowerHigh="1.30"/>
        <Ramp Duration="55" PowerLow="1.30" PowerHigh="0.54"/>
        <SteadyState Duration="25" Power="0.85"/>
        <Ramp Duration="45" PowerLow="0.85" PowerHigh="1.20"/>
        <Ramp Duration="40" PowerLow="1.20" PowerHigh="0.66"/>
        <Ramp Duration="45" PowerLow="0.66" PowerHigh="1.06"/>
        <Ramp Duration="40" PowerLow="1.06" PowerHigh="1.28"/>
        <Ramp Duration="50" PowerLow="1.28" PowerHigh="0.56"/>
        <Ramp Duration="45" PowerLow="0.56" PowerHigh="0.98"/>
        <Ramp Duration="35" PowerLow="0.98" PowerHigh="0.70"/>
        <Ramp Duration="45" PowerLow="0.70" PowerHigh="1.22"/>
        <Ramp Duration="45" PowerLow="1.22" PowerHigh="0.62"/>
        <Ramp Duration="40" PowerLow="0.62" PowerHigh="1.34"/>
        <Cooldown Duration="65" PowerLow="1.34" PowerHigh="0.45"/>
    </workout>
</workout_file>`,
    mach_dive_climb_level: `<?xml version="1.0" encoding="UTF-8"?>
<workout_file>
    <author>Loop Kicker Journey Arcade</author>
    <name>Mach Canyon Dive &amp; Climb Level</name>
    <description>High-speed canyon level featuring sharp V-dive ramps (high-to-low-to-high) and inverted apex climb/dive ramps.</description>
    <sportType>bike</sportType>
    <workout>
        <Warmup Duration="45" PowerLow="0.52" PowerHigh="0.82"/>
        <SteadyState Duration="25" Power="1.12"/>
        <Ramp Duration="35" PowerLow="1.12" PowerHigh="0.56"/>
        <Ramp Duration="35" PowerLow="0.56" PowerHigh="1.20"/>
        <SteadyState Duration="20" Power="1.20"/>
        <Ramp Duration="35" PowerLow="1.20" PowerHigh="0.60"/>
        <Ramp Duration="40" PowerLow="0.60" PowerHigh="1.28"/>
        <Ramp Duration="35" PowerLow="1.28" PowerHigh="0.54"/>
        <SteadyState Duration="25" Power="0.86"/>
        <Ramp Duration="35" PowerLow="0.86" PowerHigh="1.18"/>
        <Ramp Duration="30" PowerLow="1.18" PowerHigh="0.68"/>
        <Ramp Duration="35" PowerLow="0.68" PowerHigh="1.26"/>
        <Ramp Duration="40" PowerLow="1.26" PowerHigh="0.52"/>
        <Ramp Duration="40" PowerLow="0.52" PowerHigh="1.15"/>
        <SteadyState Duration="25" Power="0.64"/>
        <Ramp Duration="35" PowerLow="0.64" PowerHigh="1.32"/>
        <Ramp Duration="35" PowerLow="1.32" PowerHigh="0.58"/>
        <Ramp Duration="35" PowerLow="0.58" PowerHigh="1.22"/>
        <Ramp Duration="35" PowerLow="1.22" PowerHigh="0.62"/>
        <Ramp Duration="30" PowerLow="0.62" PowerHigh="1.36"/>
        <Cooldown Duration="50" PowerLow="1.36" PowerHigh="0.46"/>
    </workout>
</workout_file>`,
    inferno_mega_ramps: `<?xml version="1.0" encoding="UTF-8"?>
<workout_file>
    <author>Loop Kicker Journey Boss Level</author>
    <name>Dragon Boss Mega-Ramp Gauntlet</name>
    <description>Ultimate 24-ramp gauntlet with relentless ascending and descending watt slopes across every training zone.</description>
    <sportType>bike</sportType>
    <workout>
        <Warmup Duration="50" PowerLow="0.50" PowerHigh="0.80"/>
        <Ramp Duration="35" PowerLow="0.80" PowerHigh="1.10"/>
        <Ramp Duration="30" PowerLow="1.10" PowerHigh="0.64"/>
        <Ramp Duration="35" PowerLow="0.64" PowerHigh="1.18"/>
        <Ramp Duration="30" PowerLow="1.18" PowerHigh="0.58"/>
        <Ramp Duration="40" PowerLow="0.58" PowerHigh="1.26"/>
        <Ramp Duration="35" PowerLow="1.26" PowerHigh="0.70"/>
        <Ramp Duration="35" PowerLow="0.70" PowerHigh="1.04"/>
        <Ramp Duration="30" PowerLow="1.04" PowerHigh="0.54"/>
        <Ramp Duration="40" PowerLow="0.54" PowerHigh="1.30"/>
        <SteadyState Duration="20" Power="1.30"/>
        <Ramp Duration="40" PowerLow="1.30" PowerHigh="0.56"/>
        <Ramp Duration="35" PowerLow="0.56" PowerHigh="0.98"/>
        <Ramp Duration="30" PowerLow="0.98" PowerHigh="0.66"/>
        <Ramp Duration="35" PowerLow="0.66" PowerHigh="1.20"/>
        <Ramp Duration="35" PowerLow="1.20" PowerHigh="0.60"/>
        <Ramp Duration="40" PowerLow="0.60" PowerHigh="1.34"/>
        <Ramp Duration="35" PowerLow="1.34" PowerHigh="0.62"/>
        <Ramp Duration="35" PowerLow="0.62" PowerHigh="1.12"/>
        <Ramp Duration="30" PowerLow="1.12" PowerHigh="0.72"/>
        <Ramp Duration="35" PowerLow="0.72" PowerHigh="1.28"/>
        <Ramp Duration="35" PowerLow="1.28" PowerHigh="0.55"/>
        <Ramp Duration="35" PowerLow="0.55" PowerHigh="1.38"/>
        <Cooldown Duration="55" PowerLow="1.38" PowerHigh="0.45"/>
    </workout>
</workout_file>`,
    dragon_rollercoaster: `<?xml version="1.0" encoding="UTF-8"?>
<workout_file>
    <author>Loop Kicker Journey Sky Master</author>
    <name>Dragon Canyon Rollercoaster</name>
    <description>High-action 28-segment sky rollercoaster with rapid climbs, steep dives, up/down ramps, and sprint gates.</description>
    <sportType>bike</sportType>
    <workout>
        <Warmup Duration="45" PowerLow="0.48" PowerHigh="0.72"/>
        <SteadyState Duration="30" Power="0.88"/>
        <SteadyState Duration="25" Power="0.62"/>
        <Ramp Duration="30" PowerLow="0.62" PowerHigh="1.08"/>
        <Ramp Duration="25" PowerLow="1.08" PowerHigh="0.58"/>
        <SteadyState Duration="25" Power="1.18"/>
        <SteadyState Duration="30" Power="0.76"/>
        <SteadyState Duration="30" Power="0.96"/>
        <SteadyState Duration="20" Power="1.24"/>
        <Ramp Duration="35" PowerLow="1.24" PowerHigh="0.55"/>
        <Ramp Duration="40" PowerLow="0.65" PowerHigh="1.12"/>
        <Ramp Duration="25" PowerLow="1.12" PowerHigh="0.60"/>
        <SteadyState Duration="30" Power="0.92"/>
        <SteadyState Duration="25" Power="1.10"/>
        <SteadyState Duration="20" Power="1.28"/>
        <Ramp Duration="35" PowerLow="1.28" PowerHigh="0.56"/>
        <SteadyState Duration="30" Power="0.84"/>
        <SteadyState Duration="30" Power="1.02"/>
        <SteadyState Duration="25" Power="0.66"/>
        <SteadyState Duration="25" Power="1.16"/>
        <SteadyState Duration="30" Power="0.74"/>
        <Ramp Duration="40" PowerLow="0.70" PowerHigh="1.20"/>
        <Ramp Duration="30" PowerLow="1.20" PowerHigh="0.58"/>
        <SteadyState Duration="30" Power="0.95"/>
        <SteadyState Duration="25" Power="1.14"/>
        <SteadyState Duration="20" Power="1.32"/>
        <Ramp Duration="35" PowerLow="1.32" PowerHigh="0.64"/>
        <Cooldown Duration="50" PowerLow="0.68" PowerHigh="0.45"/>
    </workout>
</workout_file>`,
    criterium_chaos: `<?xml version="1.0" encoding="UTF-8"?>
<workout_file>
    <author>Loop Kicker Journey Pro Race</author>
    <name>Pro Criterium Corner Sprints</name>
    <description>Punchy city criterium simulation with 32 watt changes: explosive corner sprints and variable pack surges.</description>
    <sportType>bike</sportType>
    <workout>
        <Warmup Duration="60" PowerLow="0.50" PowerHigh="0.78"/>
        <SteadyState Duration="30" Power="0.92"/>
        <SteadyState Duration="20" Power="1.25"/>
        <SteadyState Duration="35" Power="0.68"/>
        <SteadyState Duration="20" Power="1.30"/>
        <SteadyState Duration="40" Power="0.84"/>
        <SteadyState Duration="30" Power="1.04"/>
        <SteadyState Duration="20" Power="1.28"/>
        <SteadyState Duration="40" Power="0.60"/>
        <SteadyState Duration="35" Power="0.96"/>
        <SteadyState Duration="25" Power="1.18"/>
        <SteadyState Duration="35" Power="0.74"/>
        <SteadyState Duration="20" Power="1.34"/>
        <SteadyState Duration="45" Power="0.58"/>
        <Ramp Duration="45" PowerLow="0.72" PowerHigh="1.15"/>
        <SteadyState Duration="25" Power="0.65"/>
        <SteadyState Duration="30" Power="1.08"/>
        <SteadyState Duration="20" Power="1.32"/>
        <SteadyState Duration="35" Power="0.78"/>
        <SteadyState Duration="35" Power="0.94"/>
        <SteadyState Duration="20" Power="1.26"/>
        <SteadyState Duration="40" Power="0.62"/>
        <SteadyState Duration="35" Power="0.88"/>
        <SteadyState Duration="30" Power="1.06"/>
        <SteadyState Duration="25" Power="1.22"/>
        <SteadyState Duration="35" Power="0.70"/>
        <SteadyState Duration="30" Power="0.98"/>
        <SteadyState Duration="20" Power="1.36"/>
        <SteadyState Duration="40" Power="0.64"/>
        <SteadyState Duration="30" Power="1.12"/>
        <SteadyState Duration="25" Power="1.40"/>
        <Cooldown Duration="75" PowerLow="0.68" PowerHigh="0.45"/>
    </workout>
</workout_file>`,
    micro_burst_storm: `<?xml version="1.0" encoding="UTF-8"?>
<workout_file>
    <author>Loop Kicker Journey HIIT Lab</author>
    <name>30/15 VO2max Micro-Burst Storm</name>
    <description>34 rapid-fire watt transitions combining 30/15 VO2max micro-bursts with mid-flight sawtooth steps.</description>
    <sportType>bike</sportType>
    <workout>
        <Warmup Duration="60" PowerLow="0.50" PowerHigh="0.75"/>
        <SteadyState Duration="30" Power="0.90"/>
        <SteadyState Duration="30" Power="0.60"/>
        <IntervalsT Repeat="7" OnDuration="30" OffDuration="15" OnPower="1.20" OffPower="0.56"/>
        <SteadyState Duration="45" Power="0.52"/>
        <SteadyState Duration="30" Power="0.78"/>
        <SteadyState Duration="30" Power="0.94"/>
        <SteadyState Duration="30" Power="1.08"/>
        <SteadyState Duration="30" Power="0.82"/>
        <SteadyState Duration="45" Power="0.55"/>
        <IntervalsT Repeat="7" OnDuration="30" OffDuration="15" OnPower="1.24" OffPower="0.54"/>
        <Cooldown Duration="60" PowerLow="0.65" PowerHigh="0.45"/>
    </workout>
</workout_file>`,
    sawtooth_alps: `<?xml version="1.0" encoding="UTF-8"?>
<workout_file>
    <author>Loop Kicker Journey Alpine</author>
    <name>Alpine Sawtooth Multi-Peak</name>
    <description>Four jagged alpine staircase climbs where each 40-second step ratchets the 3D donut gates higher into the sky.</description>
    <sportType>bike</sportType>
    <workout>
        <Warmup Duration="75" PowerLow="0.50" PowerHigh="0.72"/>
        <SteadyState Duration="45" Power="0.76"/>
        <SteadyState Duration="45" Power="0.88"/>
        <SteadyState Duration="40" Power="1.00"/>
        <SteadyState Duration="30" Power="1.15"/>
        <SteadyState Duration="50" Power="0.56"/>
        <SteadyState Duration="45" Power="0.78"/>
        <SteadyState Duration="45" Power="0.92"/>
        <SteadyState Duration="40" Power="1.04"/>
        <SteadyState Duration="30" Power="1.18"/>
        <SteadyState Duration="50" Power="0.58"/>
        <SteadyState Duration="45" Power="0.80"/>
        <SteadyState Duration="45" Power="0.94"/>
        <SteadyState Duration="40" Power="1.06"/>
        <SteadyState Duration="30" Power="1.22"/>
        <SteadyState Duration="55" Power="0.55"/>
        <SteadyState Duration="45" Power="0.82"/>
        <SteadyState Duration="45" Power="0.96"/>
        <SteadyState Duration="40" Power="1.08"/>
        <SteadyState Duration="30" Power="1.26"/>
        <SteadyState Duration="45" Power="0.62"/>
        <SteadyState Duration="35" Power="0.90"/>
        <SteadyState Duration="25" Power="1.12"/>
        <SteadyState Duration="20" Power="1.30"/>
        <SteadyState Duration="45" Power="0.60"/>
        <Cooldown Duration="60" PowerLow="0.65" PowerHigh="0.45"/>
    </workout>
</workout_file>`,
    tabata_inferno: `<?xml version="1.0" encoding="UTF-8"?>
<workout_file>
    <author>Loop Kicker Journey Blitz</author>
    <name>Dragon Fire Tabata Inferno</name>
    <description>Explosive 20s/20s anaerobic sky sprints interleaved with multi-step threshold stairs.</description>
    <sportType>bike</sportType>
    <workout>
        <Warmup Duration="60" PowerLow="0.50" PowerHigh="0.76"/>
        <SteadyState Duration="30" Power="0.92"/>
        <SteadyState Duration="30" Power="0.58"/>
        <IntervalsT Repeat="6" OnDuration="20" OffDuration="20" OnPower="1.30" OffPower="0.52"/>
        <SteadyState Duration="35" Power="0.72"/>
        <SteadyState Duration="35" Power="0.88"/>
        <SteadyState Duration="35" Power="1.04"/>
        <SteadyState Duration="35" Power="0.86"/>
        <SteadyState Duration="40" Power="0.56"/>
        <IntervalsT Repeat="6" OnDuration="20" OffDuration="20" OnPower="1.34" OffPower="0.50"/>
        <Cooldown Duration="60" PowerLow="0.65" PowerHigh="0.45"/>
    </workout>
</workout_file>`,
    sweet_spot: `<?xml version="1.0" encoding="UTF-8"?>
<workout_file>
    <author>Loop Kicker Journey Pro</author>
    <name>Sweet Spot Precision</name>
    <description>Hold steady Sweet Spot intervals within 5% of target watts for massive combo multipliers.</description>
    <sportType>bike</sportType>
    <workout>
        <Warmup Duration="120" PowerLow="0.50" PowerHigh="0.75"/>
        <IntervalsT Repeat="3" OnDuration="150" OffDuration="60" OnPower="0.90" OffPower="0.60"/>
        <Cooldown Duration="150" PowerLow="0.65" PowerHigh="0.45"/>
    </workout>
</workout_file>`,
    hiit_sprints: `<?xml version="1.0" encoding="UTF-8"?>
<workout_file>
    <author>Loop Kicker Journey Blitz</author>
    <name>Over-Under Surge Blitz</name>
    <description>Rapid altitude transitions between threshold and VO2max sky gates.</description>
    <sportType>bike</sportType>
    <workout>
        <Warmup Duration="120" PowerLow="0.50" PowerHigh="0.80"/>
        <IntervalsT Repeat="4" OnDuration="60" OffDuration="60" OnPower="1.08" OffPower="0.85"/>
        <Cooldown Duration="120" PowerLow="0.70" PowerHigh="0.45"/>
    </workout>
</workout_file>`,
    quick_blitz: `<?xml version="1.0" encoding="UTF-8"?>
<workout_file>
    <author>Loop Kicker Journey Arcade</author>
    <name>Quick 3-Minute Accuracy Sprint</name>
    <description>Fast 3-minute dragon flight challenge to test your Wahoo KICKR watt control.</description>
    <sportType>bike</sportType>
    <workout>
        <Warmup Duration="30" PowerLow="0.55" PowerHigh="0.75"/>
        <SteadyState Duration="45" Power="0.85"/>
        <SteadyState Duration="45" Power="1.00"/>
        <SteadyState Duration="30" Power="1.15"/>
        <Cooldown Duration="30" PowerLow="0.75" PowerHigh="0.50"/>
    </workout>
</workout_file>`,
    express30_active_recovery: `<?xml version="1.0" encoding="UTF-8"?>
<workout_file>
    <author>Loop Kicker Journey 30-Minute Express</author>
    <name>30m Active Recovery Spin</name>
    <description>Active recovery: 30 minutes of easy spinning at 45–55% FTP with a relaxed, high cadence. Flushes the legs and supports recovery after hard days without adding training stress.</description>
    <sportType>bike</sportType>
    <workout>
        <Warmup Duration="300" PowerLow="0.40" PowerHigh="0.50"/>
        <SteadyState Duration="420" Power="0.52" Cadence="95"/>
        <SteadyState Duration="180" Power="0.48" Cadence="100"/>
        <SteadyState Duration="420" Power="0.55" Cadence="90"/>
        <SteadyState Duration="180" Power="0.48" Cadence="100"/>
        <Cooldown Duration="300" PowerLow="0.50" PowerHigh="0.40"/>
    </workout>
</workout_file>`,
    endurance45_aerobic_base: `<?xml version="1.0" encoding="UTF-8"?>
<workout_file>
    <author>Loop Kicker Journey Endurance</author>
    <name>45m Endurance Base Ride</name>
    <description>Aerobic base: 35 minutes of relaxed rolling at 68–72% FTP with light cadence variations, framed by a 5-minute warm-up and cool-down. Easy enough to talk, ideal for building endurance between harder sessions.</description>
    <sportType>bike</sportType>
    <workout>
        <Warmup Duration="300" PowerLow="0.45" PowerHigh="0.65"/>
        <SteadyState Duration="600" Power="0.68" Cadence="90"/>
        <SteadyState Duration="300" Power="0.72" Cadence="95"/>
        <SteadyState Duration="600" Power="0.70" Cadence="85"/>
        <SteadyState Duration="300" Power="0.72" Cadence="100"/>
        <SteadyState Duration="300" Power="0.68" Cadence="90"/>
        <Cooldown Duration="300" PowerLow="0.65" PowerHigh="0.45"/>
    </workout>
</workout_file>`,
    express30_tabata_micro_bursts: `<?xml version="1.0" encoding="UTF-8"?>
<workout_file>
    <author>Loop Kicker Journey 30-Minute Express</author>
    <name>30m Tabata Micro-Bursts</name>
    <description>VO2max &amp; sprint punch: 3 × (8 × 20s @ 150% / 10s @ 50% FTP) with 4-minute recoveries. Maximum cardiovascular and anaerobic stimulus in minimal time — ride hard sessions like this at most 2–3× per week.</description>
    <sportType>bike</sportType>
    <workout>
        <Warmup Duration="240" PowerLow="0.60" PowerHigh="0.85"/>
        <IntervalsT Repeat="2" OnDuration="10" OffDuration="20" OnPower="1.25" OffPower="0.60"/>
        <IntervalsT Repeat="8" OnDuration="20" OffDuration="10" OnPower="1.50" OffPower="0.50"/>
        <SteadyState Duration="240" Power="0.50"/>
        <IntervalsT Repeat="8" OnDuration="20" OffDuration="10" OnPower="1.50" OffPower="0.50"/>
        <SteadyState Duration="240" Power="0.50"/>
        <IntervalsT Repeat="8" OnDuration="20" OffDuration="10" OnPower="1.50" OffPower="0.50"/>
        <Cooldown Duration="300" PowerLow="0.60" PowerHigh="0.45"/>
    </workout>
</workout_file>`,
    express30_billat_30_30: `<?xml version="1.0" encoding="UTF-8"?>
<workout_file>
    <author>Loop Kicker Journey 30-Minute Express</author>
    <name>30m Billat 30/30s</name>
    <description>VO2max: 2 sets of 8 × (30s @ 120% / 30s @ 55% FTP) with a 3-minute set break. Keeps oxygen uptake high for a long time without flooding the legs with lactate — ride hard sessions like this at most 2–3× per week.</description>
    <sportType>bike</sportType>
    <workout>
        <Warmup Duration="240" PowerLow="0.55" PowerHigh="0.85"/>
        <IntervalsT Repeat="2" OnDuration="10" OffDuration="20" OnPower="1.25" OffPower="0.60"/>
        <IntervalsT Repeat="8" OnDuration="30" OffDuration="30" OnPower="1.20" OffPower="0.55"/>
        <SteadyState Duration="180" Power="0.50"/>
        <IntervalsT Repeat="8" OnDuration="30" OffDuration="30" OnPower="1.20" OffPower="0.55"/>
        <Cooldown Duration="360" PowerLow="0.60" PowerHigh="0.45"/>
    </workout>
</workout_file>`,
    express30_sweet_spot: `<?xml version="1.0" encoding="UTF-8"?>
<workout_file>
    <author>Loop Kicker Journey 30-Minute Express</author>
    <name>30m Sweet Spot Express</name>
    <description>Endurance &amp; tempo toughness: 2 × (9m @ 92% / 2m @ 55% FTP). The best trade-off between effort and effect, even when you are already slightly fatigued.</description>
    <sportType>bike</sportType>
    <workout>
        <Warmup Duration="240" PowerLow="0.55" PowerHigh="0.85"/>
        <IntervalsT Repeat="2" OnDuration="10" OffDuration="20" OnPower="1.25" OffPower="0.60"/>
        <IntervalsT Repeat="2" OnDuration="540" OffDuration="120" OnPower="0.92" OffPower="0.55"/>
        <Cooldown Duration="180" PowerLow="0.60" PowerHigh="0.45"/>
    </workout>
</workout_file>`,
    express30_over_under: `<?xml version="1.0" encoding="UTF-8"?>
<workout_file>
    <author>Loop Kicker Journey 30-Minute Express</author>
    <name>30m Compressed Over-Unders</name>
    <description>Threshold power (FTP): 2 × (8m alternating 2m @ 95% / 2m @ 105% FTP, then 3m @ 55% FTP). Trains lactate clearance under load — ideal before hard group rides.</description>
    <sportType>bike</sportType>
    <workout>
        <Warmup Duration="240" PowerLow="0.55" PowerHigh="0.85"/>
        <IntervalsT Repeat="2" OnDuration="10" OffDuration="20" OnPower="1.25" OffPower="0.60"/>
        <SteadyState Duration="120" Power="0.95"/>
        <SteadyState Duration="120" Power="1.05"/>
        <SteadyState Duration="120" Power="0.95"/>
        <SteadyState Duration="120" Power="1.05"/>
        <SteadyState Duration="180" Power="0.55"/>
        <SteadyState Duration="120" Power="0.95"/>
        <SteadyState Duration="120" Power="1.05"/>
        <SteadyState Duration="120" Power="0.95"/>
        <SteadyState Duration="120" Power="1.05"/>
        <SteadyState Duration="180" Power="0.55"/>
        <Cooldown Duration="180" PowerLow="0.60" PowerHigh="0.45"/>
    </workout>
</workout_file>`,
    express30_low_cadence_strength: `<?xml version="1.0" encoding="UTF-8"?>
<workout_file>
    <author>Loop Kicker Journey 30-Minute Express</author>
    <name>30m Low-Cadence Strength Endurance</name>
    <description>Climbing &amp; torque: 3 × (5m @ 88% FTP at 55 rpm / 2m @ 55% FTP at 95 rpm). Simulates steep climbs and builds leg strength without an extreme heart rate.</description>
    <sportType>bike</sportType>
    <workout>
        <Warmup Duration="240" PowerLow="0.55" PowerHigh="0.85"/>
        <IntervalsT Repeat="2" OnDuration="10" OffDuration="20" OnPower="1.25" OffPower="0.60"/>
        <IntervalsT Repeat="3" OnDuration="300" OffDuration="120" OnPower="0.88" OffPower="0.55" Cadence="55" CadenceResting="95"/>
        <Cooldown Duration="240" PowerLow="0.60" PowerHigh="0.45"/>
    </workout>
</workout_file>`,
    ftp_ramp_test_standard: `<?xml version="1.0" encoding="UTF-8"?>
<workout_file>
    <author>Loop Kicker Journey Testing Lab</author>
    <name>Standard MAP / FTP Ramp Test</name>
    <description>5m warmup (80–100W) then +20W steps every minute from 100W to 580W (estimates FTP up to 435W). Stop pedaling for 5s when spent — your new FTP (75% of best 1m power) is saved automatically.</description>
    <sportType>bike</sportType>
    <ftpTest>ramp</ftpTest>
    <workout>
        <Warmup Duration="300" PowerLow="80" PowerHigh="100"/>
        <SteadyState Duration="60" Power="100"/>
        <SteadyState Duration="60" Power="120"/>
        <SteadyState Duration="60" Power="140"/>
        <SteadyState Duration="60" Power="160"/>
        <SteadyState Duration="60" Power="180"/>
        <SteadyState Duration="60" Power="200"/>
        <SteadyState Duration="60" Power="220"/>
        <SteadyState Duration="60" Power="240"/>
        <SteadyState Duration="60" Power="260"/>
        <SteadyState Duration="60" Power="280"/>
        <SteadyState Duration="60" Power="300"/>
        <SteadyState Duration="60" Power="320"/>
        <SteadyState Duration="60" Power="340"/>
        <SteadyState Duration="60" Power="360"/>
        <SteadyState Duration="60" Power="380"/>
        <SteadyState Duration="60" Power="400"/>
        <SteadyState Duration="60" Power="420"/>
        <SteadyState Duration="60" Power="440"/>
        <SteadyState Duration="60" Power="460"/>
        <SteadyState Duration="60" Power="480"/>
        <SteadyState Duration="60" Power="500"/>
        <SteadyState Duration="60" Power="520"/>
        <SteadyState Duration="60" Power="540"/>
        <SteadyState Duration="60" Power="560"/>
        <SteadyState Duration="60" Power="580"/>
    </workout>
</workout_file>`,
    ftp_ramp_test_lite: `<?xml version="1.0" encoding="UTF-8"?>
<workout_file>
    <author>Loop Kicker Journey Testing Lab</author>
    <name>Lite / Finer-Step FTP Ramp Test (+10W)</name>
    <description>Gentle 4m warmup (80–100W) then +10W steps every minute from 100W to 560W (estimates FTP up to 420W). Finer steps for precise pacing — stops automatically 5s after exhaustion.</description>
    <sportType>bike</sportType>
    <ftpTest>ramp</ftpTest>
    <workout>
        <Warmup Duration="240" PowerLow="80" PowerHigh="100"/>
        <SteadyState Duration="60" Power="100"/>
        <SteadyState Duration="60" Power="110"/>
        <SteadyState Duration="60" Power="120"/>
        <SteadyState Duration="60" Power="130"/>
        <SteadyState Duration="60" Power="140"/>
        <SteadyState Duration="60" Power="150"/>
        <SteadyState Duration="60" Power="160"/>
        <SteadyState Duration="60" Power="170"/>
        <SteadyState Duration="60" Power="180"/>
        <SteadyState Duration="60" Power="190"/>
        <SteadyState Duration="60" Power="200"/>
        <SteadyState Duration="60" Power="210"/>
        <SteadyState Duration="60" Power="220"/>
        <SteadyState Duration="60" Power="230"/>
        <SteadyState Duration="60" Power="240"/>
        <SteadyState Duration="60" Power="250"/>
        <SteadyState Duration="60" Power="260"/>
        <SteadyState Duration="60" Power="270"/>
        <SteadyState Duration="60" Power="280"/>
        <SteadyState Duration="60" Power="290"/>
        <SteadyState Duration="60" Power="300"/>
        <SteadyState Duration="60" Power="310"/>
        <SteadyState Duration="60" Power="320"/>
        <SteadyState Duration="60" Power="330"/>
        <SteadyState Duration="60" Power="340"/>
        <SteadyState Duration="60" Power="350"/>
        <SteadyState Duration="60" Power="360"/>
        <SteadyState Duration="60" Power="370"/>
        <SteadyState Duration="60" Power="380"/>
        <SteadyState Duration="60" Power="390"/>
        <SteadyState Duration="60" Power="400"/>
        <SteadyState Duration="60" Power="410"/>
        <SteadyState Duration="60" Power="420"/>
        <SteadyState Duration="60" Power="430"/>
        <SteadyState Duration="60" Power="440"/>
        <SteadyState Duration="60" Power="450"/>
        <SteadyState Duration="60" Power="460"/>
        <SteadyState Duration="60" Power="470"/>
        <SteadyState Duration="60" Power="480"/>
        <SteadyState Duration="60" Power="490"/>
        <SteadyState Duration="60" Power="500"/>
        <SteadyState Duration="60" Power="510"/>
        <SteadyState Duration="60" Power="520"/>
        <SteadyState Duration="60" Power="530"/>
        <SteadyState Duration="60" Power="540"/>
        <SteadyState Duration="60" Power="550"/>
        <SteadyState Duration="60" Power="560"/>
    </workout>
</workout_file>`
};

function parseZwiftWorkoutXml(xmlText) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlText, 'text/xml');
    const parserError = doc.querySelector('parsererror');
    if (parserError) {
        throw new Error('Invalid Zwift XML format.');
    }

    const nameEl = doc.querySelector('workout_file > name, name');
    const authorEl = doc.querySelector('workout_file > author, author');
    const descEl = doc.querySelector('workout_file > description, description');
    const ftpTestEl = doc.querySelector('workout_file > ftpTest, ftpTest');
    const workoutEl = doc.querySelector('workout');

    if (!workoutEl) {
        throw new Error('No <workout> element found in Zwift file.');
    }

    const segments = [];
    const children = Array.from(workoutEl.children);

    function parseAttr(el, names, fallback) {
        for (const n of names) {
            const val = el.getAttribute(n) ?? el.getAttribute(n.toLowerCase());
            if (val !== null && val !== undefined && val !== '') {
                const num = parseFloat(val);
                if (!isNaN(num)) return num;
            }
        }
        return fallback;
    }

    function formatPowerSpec(p, withFtpSuffix = false) {
        if (p <= 3.5) {
            return `${Math.round(p * 100)}%${withFtpSuffix ? ' FTP' : ''}`;
        }
        return `${Math.round(p)}W`;
    }

    children.forEach((el) => {
        const tag = el.tagName.toLowerCase();
        if (tag === 'steadystate') {
            const duration = Math.max(1, Math.round(parseAttr(el, ['Duration'], 60)));
            const power = parseAttr(el, ['Power', 'PowerLow', 'PowerHigh'], 0.75);
            const cadence = parseAttr(el, ['Cadence'], null);
            segments.push({
                type: 'SteadyState',
                label: `Steady ${formatPowerSpec(power, true)}`,
                duration,
                startPower: power,
                endPower: power,
                cadence
            });
        } else if (tag === 'warmup' || tag === 'cooldown' || tag === 'ramp') {
            const duration = Math.max(1, Math.round(parseAttr(el, ['Duration'], 120)));
            const powerLow = parseAttr(el, ['PowerLow', 'Power'], 0.50);
            const powerHigh = parseAttr(el, ['PowerHigh', 'Power'], 0.75);
            const rampDirLabel = powerHigh >= powerLow ? 'Ramp Up' : 'Ramp Down';
            const labelPrefix = tag === 'warmup' ? 'Warmup' : (tag === 'cooldown' ? 'Cooldown' : rampDirLabel);
            segments.push({
                type: labelPrefix,
                label: `${labelPrefix} (${formatPowerSpec(powerLow)} → ${formatPowerSpec(powerHigh)})`,
                duration,
                startPower: powerLow,
                endPower: powerHigh,
                cadence: parseAttr(el, ['Cadence'], null)
            });
        } else if (tag === 'intervalst') {
            const repeat = Math.max(1, Math.round(parseAttr(el, ['Repeat'], 1)));
            const onDuration = Math.max(1, Math.round(parseAttr(el, ['OnDuration'], 60)));
            const offDuration = Math.max(1, Math.round(parseAttr(el, ['OffDuration'], 60)));
            const onPower = parseAttr(el, ['OnPower', 'PowerOnHigh', 'PowerOnLow'], 1.0);
            const offPower = parseAttr(el, ['OffPower', 'PowerOffHigh', 'PowerOffLow'], 0.55);
            for (let i = 1; i <= repeat; i++) {
                segments.push({
                    type: 'Interval On',
                    label: `Interval ${i}/${repeat} ON`,
                    duration: onDuration,
                    startPower: onPower,
                    endPower: onPower,
                    cadence: parseAttr(el, ['Cadence'], null)
                });
                segments.push({
                    type: 'Interval Off',
                    label: `Interval ${i}/${repeat} Recovery`,
                    duration: offDuration,
                    startPower: offPower,
                    endPower: offPower,
                    cadence: parseAttr(el, ['CadenceResting'], null)
                });
            }
        } else if (tag === 'freeride' || tag === 'maxeffort') {
            const duration = Math.max(1, Math.round(parseAttr(el, ['Duration'], 60)));
            const power = tag === 'maxeffort' ? 1.25 : 0.75;
            segments.push({
                type: tag === 'maxeffort' ? 'Max Effort' : 'Free Ride',
                label: tag === 'maxeffort' ? 'Max Effort Sprint' : 'Free Ride Zone',
                duration,
                startPower: power,
                endPower: power,
                cadence: null
            });
        }
    });

    if (segments.length === 0) {
        throw new Error('Zwift file contains no supported workout intervals.');
    }

    let accumulated = 0;
    segments.forEach((seg, idx) => {
        seg.index = idx;
        seg.startSec = accumulated;
        seg.endSec = accumulated + seg.duration;
        accumulated = seg.endSec;
    });

    const parsedName = nameEl ? nameEl.textContent.trim() : 'Custom Zwift Workout';
    const explicitFtpTest = ftpTestEl && ftpTestEl.textContent.trim().toLowerCase() !== 'false';
    const inferredFtpTest = /\bramp\s*test\b|\bftp\s*test\b/i.test(parsedName);

    return {
        name: parsedName,
        author: authorEl ? authorEl.textContent.trim() : 'Zwift Athlete',
        description: descEl ? descEl.textContent.trim() : '',
        isFtpTest: Boolean(explicitFtpTest || inferredFtpTest),
        segments,
        totalDuration: accumulated
    };
}

function resolveWatts(powerVal, ftp) {
    if (powerVal <= 3.5) {
        return Math.max(25, Math.round(powerVal * ftp));
    }
    return Math.max(25, Math.round(powerVal));
}

// Workouts shorter than this are "Fun"; longer ones are classified by their training zone
const TRAINING_WORKOUT_MIN_SEC = 30 * 60;
// Efforts shorter than this (e.g. 10s warm-up openers) do not define a workout's zone
const CATEGORY_PEAK_MIN_SEGMENT_SEC = 15;
// Upper bound (fraction of FTP) of each zone's sustained peak target power
const CATEGORY_PEAK_LIMITS = [
    { key: 'recovery', maxPeak: 0.60 },
    { key: 'endurance', maxPeak: 0.80 },
    { key: 'tempo', maxPeak: 1.05 }
];

function classifyWorkoutCategory(workout, ftp) {
    if (!workout) return 'fun';
    if (workout.isFtpTest) return 'ftp_test';
    if ((workout.totalDuration || 0) < TRAINING_WORKOUT_MIN_SEC) return 'fun';
    const safeFtp = Math.max(50, Number(ftp) || 200);
    // Relative powers are compared unrounded so the zone does not depend on the FTP value
    const toFtpFrac = (p) => (p <= 3.5 ? p : p / safeFtp);
    const peak = workout.segments
        .filter((seg) => seg.duration >= CATEGORY_PEAK_MIN_SEGMENT_SEC)
        .reduce((max, seg) => Math.max(max, toFtpFrac(seg.startPower), toFtpFrac(seg.endPower)), 0);
    const zone = CATEGORY_PEAK_LIMITS.find(({ maxPeak }) => peak < maxPeak + 1e-9);
    return zone ? zone.key : 'intervals';
}

function getBaseTargetWattsAtSecond(workout, sec, ftp) {
    if (!workout || workout.segments.length === 0) return 100;
    const clampedSec = Math.max(0, Math.min(sec, workout.totalDuration - 0.001));
    const seg = workout.segments.find(s => clampedSec >= s.startSec && clampedSec < s.endSec) || workout.segments[workout.segments.length - 1];
    const progress = seg.duration > 0 ? (clampedSec - seg.startSec) / seg.duration : 0;
    const interpPower = seg.startPower + (seg.endPower - seg.startPower) * progress;
    return resolveWatts(interpPower, ftp);
}

/**
 * Canyon terrain slope only affects the physical resistance (simulation grade / incline) sent to the
 * smart trainer and the 3D canyon elevation; it does not modify target watts.
 */
function getWindWattMultiplier(gradientPct) {
    return 1.0;
}

function getGradientPctAtSecond(sec) {
    if (!state.gradientProfile || state.gradientProfile.length === 0) {
        return state.currentGradientPct || 0.0;
    }
    const idx = Math.max(0, Math.min(state.gradientProfile.length - 1, Math.floor(sec)));
    return state.gradientProfile[idx].current || 0.0;
}

function getTargetWattsAtSecond(workout, sec, ftp) {
    return getBaseTargetWattsAtSecond(workout, sec, ftp);
}

// Every RELAX_BREAK_INTERVAL_SEC the rings pause for RELAX_BREAK_DURATION_SEC so riders can stretch their back
const RELAX_BREAK_INTERVAL_SEC = 180;
const RELAX_BREAK_DURATION_SEC = 5;
// After a ring height change, the first ring(s) of the new level are left out to give extra climbing distance
const LEVEL_CHANGE_GAP_SEC = 2;
const LEVEL_CHANGE_MIN_DELTA_FTP_FRAC = 0.05;
const LEVEL_CHANGE_MIN_DELTA_WATTS = 10;

function isRelaxBreakSecond(workout, sec) {
    if (!workout || workout.isFtpTest || sec < RELAX_BREAK_INTERVAL_SEC || sec >= workout.totalDuration) return false;
    return Math.floor(sec) % RELAX_BREAK_INTERVAL_SEC < RELAX_BREAK_DURATION_SEC;
}

function isRelaxBreakStartSecond(workout, sec) {
    return isRelaxBreakSecond(workout, sec) && Math.floor(sec) % RELAX_BREAK_INTERVAL_SEC === 0;
}

function isLevelChangeGapSecond(workout, sec, ftp) {
    if (!workout || sec >= workout.totalDuration) return false;
    const minDelta = Math.max(LEVEL_CHANGE_MIN_DELTA_WATTS, (ftp || 0) * LEVEL_CHANGE_MIN_DELTA_FTP_FRAC);
    for (let i = 0; i < LEVEL_CHANGE_GAP_SEC; i++) {
        const s = Math.floor(sec) - i;
        if (s < 1) break;
        const delta = Math.abs(getBaseTargetWattsAtSecond(workout, s, ftp) - getBaseTargetWattsAtSecond(workout, s - 1, ftp));
        if (delta >= minDelta) return true;
    }
    return false;
}

function isRingFreeSecond(workout, sec, ftp) {
    return isRelaxBreakSecond(workout, sec) || isLevelChangeGapSecond(workout, sec, ftp);
}

function getActiveSegmentAtSecond(workout, sec) {
    if (!workout || workout.segments.length === 0) return null;
    const clampedSec = Math.max(0, Math.min(sec, workout.totalDuration - 0.001));
    return workout.segments.find(s => clampedSec >= s.startSec && clampedSec < s.endSec) || workout.segments[workout.segments.length - 1];
}
