/**
 * Temporal API pixel lab — vanilla ES modules, no build step.
 *
 * Feature-detect native Temporal first. Safari < 27.3 and older iOS need a
 * polyfill; Chrome 144+, Firefox 139+, and current desktop Chromium do not.
 */

const POLYFILL_URL = 'https://esm.sh/temporal-polyfill@1.0.9';
const BEST_KEY = 'temporal-lab-best-run';
const LAST_KEY = 'temporal-lab-last-run';
const WEEKDAYS = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const ZONES = [
    { id: 'America/Phoenix', label: 'PHOENIX' },
    { id: 'Asia/Tokyo', label: 'TOKYO' },
    { id: 'Europe/London', label: 'LONDON' },
    { id: 'America/New_York', label: 'NEW YORK' }
];

const nativeTemporal = Boolean(globalThis.Temporal);

const $ = (id) => document.getElementById(id);

function showBootError(message) {
    const el = $('boot-error');
    el.hidden = false;
    el.textContent = message;
}

async function ensureTemporal() {
    if (globalThis.Temporal) return 'native';
    const mod = await import(POLYFILL_URL);
    const TemporalNS = mod.Temporal ?? mod.default?.Temporal ?? mod.default;
    if (!TemporalNS) {
        throw new Error('temporal-polyfill loaded but Temporal export was missing');
    }
    globalThis.Temporal = TemporalNS;
    return 'polyfill';
}

function setBadge(mode) {
    const badge = $('temporal-badge');
    if (mode === 'native') {
        badge.textContent = 'native Temporal';
        badge.classList.remove('polyfill');
    } else {
        badge.textContent = 'polyfill';
        badge.classList.add('polyfill');
    }
}

function parseUaFallback(ua) {
    const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    let browser = 'Unknown browser';
    let version = '';
    let engine = 'Unknown engine';
    let os = 'Unknown OS';

    if (/Android/i.test(ua)) os = 'Android';
    else if (ios) os = 'iOS';
    else if (/Windows/i.test(ua)) os = 'Windows';
    else if (/Mac OS X/i.test(ua)) os = 'macOS';
    else if (/Linux/i.test(ua)) os = 'Linux';
    else if (/CrOS/i.test(ua)) os = 'Chrome OS';

    if (/EdgA?\/([\d.]+)/.test(ua)) {
        browser = 'Edge';
        version = RegExp.$1;
        engine = ios ? 'WebKit' : 'Blink';
    } else if (/SamsungBrowser\/([\d.]+)/.test(ua)) {
        browser = 'Samsung Internet';
        version = RegExp.$1;
        engine = 'Blink';
    } else if (/Firefox\/([\d.]+)/.test(ua) || /FxiOS\/([\d.]+)/.test(ua)) {
        browser = 'Firefox';
        version = RegExp.$1;
        engine = ios ? 'WebKit' : 'Gecko';
    } else if (/CriOS\/([\d.]+)/.test(ua)) {
        browser = 'Chrome';
        version = RegExp.$1;
        engine = 'WebKit';
    } else if (/Chrome\/([\d.]+)/.test(ua) && !/Chromium/.test(ua)) {
        browser = /Brave/i.test(ua) ? 'Brave' : 'Chrome';
        version = RegExp.$1;
        engine = ios ? 'WebKit' : 'Blink';
    } else if (/Version\/([\d.]+).*Safari/.test(ua)) {
        browser = 'Safari';
        version = RegExp.$1;
        engine = 'WebKit';
    }

    if (ios) engine = 'WebKit';
    return { browser, version, engine, os, source: 'UA string', raw: ua };
}

async function readDeviceInfo() {
    const ua = navigator.userAgent || '';
    const fallback = parseUaFallback(ua);
    const uad = navigator.userAgentData;
    if (!uad) return fallback;

    try {
        const high = await uad.getHighEntropyValues([
            'fullVersionList',
            'uaFullVersion',
            'platformVersion',
            'model',
            'architecture'
        ]);
        const brands = (high.fullVersionList || uad.brands || [])
            .filter((b) => b.brand && !/Not.?A.?Brand/i.test(b.brand));

        const prefer = ['Brave', 'Microsoft Edge', 'Google Chrome', 'Chromium', 'Opera', 'Firefox'];
        let picked = brands[0];
        for (const name of prefer) {
            const hit = brands.find((b) => b.brand === name);
            if (hit) {
                picked = hit;
                break;
            }
        }

        let browser = picked?.brand || fallback.browser;
        if (browser === 'Google Chrome') browser = 'Chrome';
        if (browser === 'Microsoft Edge') browser = 'Edge';
        const version = picked?.version || high.uaFullVersion || fallback.version;

        let os = uad.platform || fallback.os;
        if (high.platformVersion) os += ` ${high.platformVersion}`;
        if (high.model) os += ` · ${high.model}`;

        const ios = os === 'iOS' || /iPhone|iPad|iPod/.test(ua);
        let engine = fallback.engine;
        if (ios) engine = 'WebKit';
        else if (/Firefox/i.test(browser)) engine = 'Gecko';
        else if (/Safari/i.test(browser) && !/Chrome|Chromium|Edge|Brave/i.test(browser)) engine = 'WebKit';
        else engine = 'Blink';

        return {
            browser,
            version,
            engine,
            os,
            source: 'navigator.userAgentData',
            raw: ua,
            mobile: Boolean(uad.mobile)
        };
    } catch {
        return fallback;
    }
}

function formatDeviceLine(info) {
    const ver = info.version ? ` ${info.version}` : '';
    return `${info.browser}${ver}`;
}

async function renderDeviceCheck(mode) {
    const info = await readDeviceInfo();
    const native = mode === 'native';
    $('device-verdict').textContent = native
        ? 'Native Temporal ✅'
        : 'Using polyfill: your browser predates Temporal';
    $('device-browser').textContent = formatDeviceLine(info);
    $('device-engine').textContent = `${info.engine}${info.version && info.engine === 'Blink' ? ` (Chromium ${info.version.split('.')[0]})` : ''}`;
    $('device-os').textContent = info.os;
    $('device-source').textContent = `Identity source: ${info.source}. UA: ${info.raw}`;

    $('copy-report').addEventListener('click', async () => {
        const stamp = Temporal.Now.zonedDateTimeISO().toString();
        const line = `${formatDeviceLine(info)} · ${native ? 'native' : 'polyfill'} · ${stamp}`;
        try {
            await navigator.clipboard.writeText(line);
            $('copy-status').textContent = 'Copied.';
        } catch {
            const ta = document.createElement('textarea');
            ta.value = line;
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            ta.remove();
            $('copy-status').textContent = 'Copied.';
        }
        $('copy-status').dataset.report = line;
    });
}

function formatClock(zdt) {
    const hh = String(zdt.hour).padStart(2, '0');
    const mm = String(zdt.minute).padStart(2, '0');
    const ss = String(zdt.second).padStart(2, '0');
    return `${hh}:${mm}:${ss}`;
}

function renderClocks() {
    const root = $('clocks');
    if (!root.childElementCount) {
        root.innerHTML = ZONES.map((z) => `
            <div class="clock" data-zone="${z.id}">
                <div class="city">${z.label}</div>
                <div class="time">--:--:--</div>
                <div class="meta"></div>
            </div>
        `).join('');
    }

    const phoenix = Temporal.Now.zonedDateTimeISO('America/Phoenix');
    const instant = phoenix.toInstant();
    $('shared-instant').textContent = `Same Instant: ${instant.toString()}`;

    for (const zone of ZONES) {
        const zdt = phoenix.withTimeZone(zone.id);
        const card = root.querySelector(`[data-zone="${zone.id}"]`);
        card.querySelector('.time').textContent = formatClock(zdt);
        card.querySelector('.meta').textContent =
            `${zdt.toPlainDate().toString()} · ${zdt.timeZoneId} · offset ${zdt.offset}`;
    }
}

function nextNyeMidnightPhoenix() {
    const now = Temporal.Now.zonedDateTimeISO('America/Phoenix');
    let target = Temporal.ZonedDateTime.from({
        timeZone: 'America/Phoenix',
        year: now.year,
        month: 12,
        day: 31,
        hour: 0,
        minute: 0,
        second: 0
    });
    if (Temporal.ZonedDateTime.compare(now, target) >= 0) {
        target = target.add({ years: 1 });
    }
    return { now, target };
}

function formatDurationDays(duration) {
    const parts = [];
    if (duration.days) parts.push(`${duration.days}d`);
    parts.push(`${duration.hours}h`);
    parts.push(`${String(duration.minutes).padStart(2, '0')}m`);
    parts.push(`${String(duration.seconds).padStart(2, '0')}s`);
    return `${parts.join(' ')}  (${duration.toString()})`;
}

function renderCountdown() {
    const { now, target } = nextNyeMidnightPhoenix();
    const duration = now.until(target, { largestUnit: 'day' });
    $('nye-target').textContent = target.toString();
    $('nye-countdown').textContent = formatDurationDays(duration);
}

function dstCard(zone, title) {
    const start = Temporal.ZonedDateTime.from(`2027-03-13T12:00:00[${zone}]`);
    const plusDay = start.add({ days: 1 });
    const plusHours = start.add({ hours: 24 });
    const dayKeepsWall = plusDay.hour === start.hour && plusDay.minute === start.minute;
    const hoursKeepWall = plusHours.hour === start.hour && plusHours.minute === start.minute;
    return `
        <div class="stat">
            <div class="label">${title}</div>
            <div class="value">
                start ${start.toString()}<br>
                + 1 day → ${plusDay.toString()}<br>
                + 24 hours → ${plusHours.toString()}<br>
                +1 day wall clock: ${dayKeepsWall ? 'same 12:00' : 'shifted'}<br>
                +24 hours wall clock: ${hoursKeepWall ? 'same 12:00' : `shifted to ${String(plusHours.hour).padStart(2, '0')}:${String(plusHours.minute).padStart(2, '0')}`}
            </div>
        </div>
    `;
}

function renderDst() {
    $('dst-grid').innerHTML =
        dstCard('America/Phoenix', 'AMERICA/PHOENIX · NO DST') +
        dstCard('America/New_York', 'AMERICA/NEW_YORK · 2027-03-14');
}

function readPlainDate(input) {
    return Temporal.PlainDate.from(input.value);
}

function renderPlainDate() {
    const date = readPlainDate($('plain-date'));
    const other = readPlainDate($('plain-compare'));
    const months = Number($('plain-months').value) || 0;
    const added = date.add({ months });
    const subtracted = date.subtract({ months });
    const cmp = Temporal.PlainDate.compare(date, other);
    const cmpWord = cmp < 0 ? 'before' : cmp > 0 ? 'after' : 'same as';

    $('plain-fields').innerHTML = `
        ${date.toString()}<br>
        dayOfWeek: ${date.dayOfWeek} (${WEEKDAYS[date.dayOfWeek]})<br>
        daysInMonth: ${date.daysInMonth}<br>
        inLeapYear: ${date.inLeapYear}<br>
        month: ${date.month} (1-based) · day: ${date.day}
    `;
    $('plain-math').innerHTML = `
        + ${months} month(s) → ${added.toString()}
        ${date.day > added.daysInMonth || (date.day === 31 && added.day < 31) ? ' · month-end clamp' : ''}<br>
        − ${months} month(s) → ${subtracted.toString()}<br>
        compare(${date.toString()}, ${other.toString()}) = ${cmp} (${cmpWord})
    `;
}

function bindPlainDate() {
    const rerender = () => renderPlainDate();
    $('plain-date').addEventListener('change', rerender);
    $('plain-compare').addEventListener('change', rerender);
    $('plain-months').addEventListener('input', rerender);
    $('plain-add').addEventListener('click', () => {
        const date = readPlainDate($('plain-date')).add({ months: Number($('plain-months').value) || 0 });
        $('plain-date').value = date.toString();
        renderPlainDate();
    });
    $('plain-sub').addEventListener('click', () => {
        const date = readPlainDate($('plain-date')).subtract({ months: Number($('plain-months').value) || 0 });
        $('plain-date').value = date.toString();
        renderPlainDate();
    });
    renderPlainDate();
}

function formatRunDuration(duration) {
    const totalMs = Math.max(0, Math.round(duration.total({ unit: 'millisecond' })));
    const minutes = Math.floor(totalMs / 60000);
    const seconds = Math.floor((totalMs % 60000) / 1000);
    const millis = totalMs % 1000;
    return `${minutes}:${String(seconds).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
}

function formatAgo(instant) {
    const ago = instant.until(Temporal.Now.instant()).round({
        largestUnit: 'hour',
        smallestUnit: 'second'
    });
    const hours = ago.hours;
    const minutes = ago.minutes;
    const seconds = ago.seconds;
    if (hours) return `${hours}h ${minutes}m ${seconds}s ago`;
    if (minutes) return `${minutes}m ${seconds}s ago`;
    return `${seconds}s ago`;
}

function loadSaved(key) {
    try {
        const raw = localStorage.getItem(key);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        return {
            instant: Temporal.Instant.from(parsed.instant),
            duration: Temporal.Duration.from(parsed.duration)
        };
    } catch {
        return null;
    }
}

function saveRun(key, instant, duration) {
    localStorage.setItem(key, JSON.stringify({
        instant: instant.toString(),
        duration: duration.toString()
    }));
}

function phoenixStamp(instant) {
    return instant.toZonedDateTimeISO('America/Phoenix').toString();
}

/* -------------------------------------------------------------------------- */
/* Coin-Op Monkey Run                                                         */
/* Frame timing uses performance.now() + requestAnimationFrame. Temporal is    */
/* for calendar/clock semantics (when a run started, how long it lasted, how  */
/* long ago it was), not for per-frame deltas.                                */
/* -------------------------------------------------------------------------- */

function createRunner() {
    const canvas = $('runner');
    const ctx = canvas.getContext('2d');
    const overlay = $('runner-overlay');
    const overlayTitle = $('overlay-title');
    const overlayBody = $('overlay-body');
    const playBtn = $('play-again');

    const W = canvas.width;
    const H = canvas.height;
    const GROUND = 196;

    const state = {
        mode: 'idle',
        monkeyY: GROUND,
        monkeyVy: 0,
        onGround: true,
        crates: [],
        spawnIn: 0,
        speed: 3.2,
        score: 0,
        startInstant: null,
        endInstant: null,
        lastFrame: 0,
        raf: 0,
        previousLast: null
    };

    function drawPixelMonkey(x, y, jumping) {
        const px = (dx, dy, color, w = 4, h = 4) => {
            ctx.fillStyle = color;
            ctx.fillRect(x + dx, y + dy, w, h);
        };
        // tail
        px(-8, 16, '#c46a2d', 8, 4);
        px(-12, 12, '#c46a2d', 8, 4);
        // body
        px(0, 12, '#e0893a', 20, 16);
        px(4, 8, '#e0893a', 16, 8);
        // belly
        px(6, 16, '#f3c27a', 10, 10);
        // head
        px(4, 0, '#e0893a', 16, 12);
        px(0, 2, '#e0893a', 6, 6);
        px(18, 2, '#e0893a', 6, 6);
        // face
        px(8, 4, '#f6d7a8', 10, 8);
        px(10, 6, '#2b1a12', 2, 2);
        px(16, 6, '#2b1a12', 2, 2);
        px(13, 9, '#c44536', 4, 2);
        // legs
        if (jumping) {
            px(2, 26, '#c46a2d', 6, 6);
            px(14, 24, '#c46a2d', 6, 8);
        } else {
            px(2, 26, '#c46a2d', 6, 8);
            px(14, 26, '#c46a2d', 6, 8);
        }
    }

    function drawCrate(crate) {
        const { x, y, w, h } = crate;
        ctx.fillStyle = '#7a3e12';
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = '#c46a2d';
        ctx.fillRect(x + 3, y + 3, w - 6, h - 6);
        ctx.fillStyle = '#ffcc33';
        ctx.fillRect(x + 6, y + 8, w - 12, 6);
        ctx.fillStyle = '#1a0f2b';
        ctx.fillRect(x + w / 2 - 3, y + 16, 6, 8);
        ctx.fillStyle = '#3dffc5';
        ctx.fillRect(x + 4, y + h - 8, w - 8, 3);
        ctx.fillStyle = '#ff5d8f';
        ctx.fillRect(x + 5, y + 4, 4, 4);
    }

    function drawWorld() {
        ctx.imageSmoothingEnabled = false;
        ctx.fillStyle = '#102038';
        ctx.fillRect(0, 0, W, H);

        ctx.fillStyle = '#1b3358';
        for (let i = 0; i < 18; i++) {
            const sx = (i * 47 + (performance.now() / 40) % 47) % W;
            ctx.fillRect(sx, 18 + (i * 13) % 70, 2, 2);
        }

        ctx.fillStyle = '#243b2a';
        ctx.fillRect(0, GROUND + 28, W, H - GROUND - 28);
        ctx.fillStyle = '#3dffc5';
        ctx.fillRect(0, GROUND + 28, W, 3);
        ctx.fillStyle = '#ffcc33';
        for (let x = 0; x < W; x += 24) {
            ctx.fillRect(x, GROUND + 36, 12, 4);
        }

        for (const crate of state.crates) drawCrate(crate);
        drawPixelMonkey(56, state.monkeyY, !state.onGround);

        ctx.fillStyle = '#f6e7c1';
        ctx.font = '12px "Share Tech Mono", monospace';
        ctx.fillText('COIN-OP MONKEY  ·  SPACE / TAP', 12, 18);
    }

    function monkeyBox() {
        return { x: 60, y: state.monkeyY + 4, w: 16, h: 28 };
    }

    function hits(a, b) {
        return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
    }

    function spawnCrate() {
        const tall = Math.random() < 0.35;
        const h = tall ? 42 : 30;
        const w = tall ? 28 : 34;
        state.crates.push({
            x: W + 10,
            y: GROUND + 28 - h,
            w,
            h,
            scored: false
        });
        state.spawnIn = 70 + Math.random() * 70;
    }

    function refreshHud(liveDuration) {
        const best = loadSaved(BEST_KEY);
        const last = loadSaved(LAST_KEY);
        $('hud-run').textContent = liveDuration ? formatRunDuration(liveDuration) : '0:00.000';
        $('hud-best').textContent = best ? formatRunDuration(best.duration) : 'none yet';
        $('hud-last').textContent = last ? formatAgo(last.instant) : 'never';
        $('hud-score').textContent = String(state.score);
    }

    function showIdleOverlay() {
        overlay.classList.add('show');
        overlayTitle.textContent = 'READY';
        overlayBody.innerHTML = 'Tap or press Space to start.<br>Hop the coin-op crates.';
        playBtn.textContent = 'Play';
        refreshHud(null);
    }

    function showGameOver(result) {
        overlay.classList.add('show');
        overlayTitle.textContent = 'GAME OVER';
        const bestLine = result.isNewBest
            ? `<div class="new-best">NEW BEST</div>`
            : '';
        overlayBody.innerHTML = `
            ${bestLine}
            <dl>
                <dt>RUN</dt><dd>${formatRunDuration(result.duration)} · ${result.duration.toString()}</dd>
                <dt>BEST</dt><dd>${result.best ? formatRunDuration(result.best.duration) : 'none yet'}</dd>
                <dt>START</dt><dd>${phoenixStamp(result.start)}</dd>
                <dt>END</dt><dd>${phoenixStamp(result.end)}</dd>
                <dt>LAST PLAYED</dt><dd>${result.lastPlayed}</dd>
            </dl>
            <div>Space or tap to play again.</div>
        `;
        playBtn.textContent = 'Play again';
    }

    function startRun() {
        state.mode = 'running';
        state.monkeyY = GROUND;
        state.monkeyVy = 0;
        state.onGround = true;
        state.crates = [];
        state.spawnIn = 50;
        state.speed = 3.2;
        state.score = 0;
        state.startInstant = Temporal.Now.instant();
        state.endInstant = null;
        state.previousLast = loadSaved(LAST_KEY);
        overlay.classList.remove('show');
        refreshHud(Temporal.Duration.from({ milliseconds: 0 }));
    }

    function endRun() {
        state.mode = 'over';
        state.endInstant = Temporal.Now.instant();
        const duration = state.startInstant.until(state.endInstant);
        const previousBest = loadSaved(BEST_KEY);
        const isNewBest = !previousBest || Temporal.Duration.compare(duration, previousBest.duration) > 0;
        if (isNewBest) saveRun(BEST_KEY, state.startInstant, duration);

        const lastPlayed = state.previousLast
            ? formatAgo(state.previousLast.instant)
            : 'first run';
        saveRun(LAST_KEY, state.endInstant, duration);

        const best = loadSaved(BEST_KEY);
        showGameOver({
            duration,
            best,
            isNewBest,
            start: state.startInstant,
            end: state.endInstant,
            lastPlayed
        });
        refreshHud(duration);
    }

    function jump() {
        if (state.mode === 'idle' || state.mode === 'over') {
            startRun();
            return;
        }
        if (state.mode === 'running' && state.onGround) {
            state.monkeyVy = -9.4;
            state.onGround = false;
        }
    }

    function step(dt) {
        const frames = dt / (1000 / 60);
        state.monkeyVy += 0.48 * frames;
        state.monkeyY += state.monkeyVy * frames;
        if (state.monkeyY >= GROUND) {
            state.monkeyY = GROUND;
            state.monkeyVy = 0;
            state.onGround = true;
        }

        state.spawnIn -= frames * 1.6;
        if (state.spawnIn <= 0) spawnCrate();

        const box = monkeyBox();
        for (const crate of state.crates) {
            crate.x -= state.speed * frames;
            if (!crate.scored && crate.x + crate.w < box.x) {
                crate.scored = true;
                state.score += 1;
                state.speed = Math.min(7.2, state.speed + 0.08);
            }
            if (hits(box, crate)) {
                endRun();
                return;
            }
        }
        state.crates = state.crates.filter((c) => c.x + c.w > -20);

        const live = state.startInstant.until(Temporal.Now.instant());
        refreshHud(live);
    }

    function loop(now) {
        // Frame timing: performance.now() via rAF. Temporal stays on the HUD
        // for Instant/Duration/ago strings, not for physics deltas.
        if (!state.lastFrame) state.lastFrame = now;
        const dt = Math.min(40, now - state.lastFrame);
        state.lastFrame = now;
        if (state.mode === 'running') step(dt);
        drawWorld();
        state.raf = requestAnimationFrame(loop);
    }

    function onKey(event) {
        if (event.code === 'Space' || event.key === ' ') {
            event.preventDefault();
            jump();
        }
    }

    canvas.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        jump();
    });
    overlay.addEventListener('pointerdown', (event) => {
        if (event.target === playBtn) return;
        event.preventDefault();
        jump();
    });
    playBtn.addEventListener('click', (event) => {
        event.preventDefault();
        jump();
    });
    window.addEventListener('keydown', onKey);

    showIdleOverlay();
    state.raf = requestAnimationFrame(loop);
    setInterval(() => {
        if (state.mode !== 'running') refreshHud(
            state.startInstant && state.endInstant
                ? state.startInstant.until(state.endInstant)
                : null
        );
    }, 1000);

    return { jump, getState: () => state };
}

async function main() {
    let mode;
    try {
        mode = await ensureTemporal();
    } catch (error) {
        showBootError(`Could not load Temporal: ${error.message}`);
        $('temporal-badge').textContent = 'Temporal unavailable';
        $('temporal-badge').classList.add('polyfill');
        return;
    }

    setBadge(mode);
    createRunner();
    renderClocks();
    renderCountdown();
    renderDst();
    bindPlainDate();
    await renderDeviceCheck(mode);

    setInterval(() => {
        renderClocks();
        renderCountdown();
    }, 1000);

    document.documentElement.dataset.temporalReady = mode;
}

main();

// Keep a flag for tests: native detection happens before any polyfill load.
export { nativeTemporal };
