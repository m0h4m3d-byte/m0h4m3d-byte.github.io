/**
 * Developer: Mohamed Gaber
 * Description: Animated dot field for the hero section.
 * The dots drift in slow noise currents and get pushed away from a breathing
 * ring that follows the mouse, so the field pulses and flows like a jellyfish.
 * Plain JavaScript + canvas, no libraries. Respects prefers-reduced-motion.
 */
(function () {
    'use strict';

    var hero = document.getElementById('hero');
    if (!hero || !window.requestAnimationFrame || !document.createElement('canvas').getContext) return;

    var reduceMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

    var canvas = document.createElement('canvas');
    canvas.className = 'hero-particles';
    canvas.setAttribute('aria-hidden', 'true');
    hero.insertBefore(canvas, hero.firstChild);

    var ctx = canvas.getContext('2d');
    if (!ctx) {
        hero.removeChild(canvas);
        return;
    }

    // ---------------------------------------------------------------- tuning
    var CFG = {
        pxPerDot: 600,       // one dot per N css pixels of hero area
        maxDots: 2100,
        minDots: 1.0,
        maxDpr: 2,
        ringRadius: 0.175,    // ring size, in hero heights
        ringWidth: 0.107,
        ringWidth2: 0.05,
        ringPush: 0.2,
        follow: 0.15,         // how fast the ring chases the mouse
        maxAlpha: 0.90,
        ambientAlpha: 0.14,
        ambientMax: 0.34,
        ringGain: 1.0,
        lensGain: 0.5,
        color: '150, 236, 255'
    };

    // ------------------------------------------------------- simplex noise 3D
    var grad3 = [1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1, 0,
        1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, -1,
        0, 1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1];
    var perm = new Uint8Array(512);
    var permMod12 = new Uint8Array(512);
    (function buildPerm() {
        var p = new Uint8Array(256);
        for (var i = 0; i < 256; i++) p[i] = i;
        var seed = 20260101;
        function rand() {
            seed = (seed * 16807) % 2147483647;
            return seed / 2147483647;
        }
        for (var i = 255; i > 0; i--) {
            var j = Math.floor(rand() * (i + 1));
            var tmp = p[i]; p[i] = p[j]; p[j] = tmp;
        }
        for (var i = 0; i < 512; i++) {
            perm[i] = p[i & 255];
            permMod12[i] = perm[i] % 12;
        }
    })();

    var F3 = 1 / 3, G3 = 1 / 6;

    function noise3(xin, yin, zin) {
        var s = (xin + yin + zin) * F3;
        var i = Math.floor(xin + s), j = Math.floor(yin + s), k = Math.floor(zin + s);
        var t = (i + j + k) * G3;
        var x0 = xin - (i - t), y0 = yin - (j - t), z0 = zin - (k - t);
        var i1, j1, k1, i2, j2, k2;
        if (x0 >= y0) {
            if (y0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
            else if (x0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 0; k2 = 1; }
            else { i1 = 0; j1 = 0; k1 = 1; i2 = 1; j2 = 0; k2 = 1; }
        } else {
            if (y0 < z0) { i1 = 0; j1 = 0; k1 = 1; i2 = 0; j2 = 1; k2 = 1; }
            else if (x0 < z0) { i1 = 0; j1 = 1; k1 = 0; i2 = 0; j2 = 1; k2 = 1; }
            else { i1 = 0; j1 = 1; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
        }
        var x1 = x0 - i1 + G3, y1 = y0 - j1 + G3, z1 = z0 - k1 + G3;
        var x2 = x0 - i2 + 2 * G3, y2 = y0 - j2 + 2 * G3, z2 = z0 - k2 + 2 * G3;
        var x3 = x0 - 1 + 3 * G3, y3 = y0 - 1 + 3 * G3, z3 = z0 - 1 + 3 * G3;
        var ii = i & 255, jj = j & 255, kk = k & 255;
        var n = 0, g, tt;
        tt = 0.6 - x0 * x0 - y0 * y0 - z0 * z0;
        if (tt > 0) { g = permMod12[ii + perm[jj + perm[kk]]] * 3; tt *= tt; n += tt * tt * (grad3[g] * x0 + grad3[g + 1] * y0 + grad3[g + 2] * z0); }
        tt = 0.6 - x1 * x1 - y1 * y1 - z1 * z1;
        if (tt > 0) { g = permMod12[ii + i1 + perm[jj + j1 + perm[kk + k1]]] * 3; tt *= tt; n += tt * tt * (grad3[g] * x1 + grad3[g + 1] * y1 + grad3[g + 2] * z1); }
        tt = 0.6 - x2 * x2 - y2 * y2 - z2 * z2;
        if (tt > 0) { g = permMod12[ii + i2 + perm[jj + j2 + perm[kk + k2]]] * 3; tt *= tt; n += tt * tt * (grad3[g] * x2 + grad3[g + 1] * y2 + grad3[g + 2] * z2); }
        tt = 0.6 - x3 * x3 - y3 * y3 - z3 * z3;
        if (tt > 0) { g = permMod12[ii + 1 + perm[jj + 1 + perm[kk + 1]]] * 3; tt *= tt; n += tt * tt * (grad3[g] * x3 + grad3[g + 1] * y3 + grad3[g + 2] * z3); }
        return 32 * n;
    }

    function smoothstep(a, b, x) {
        var t = (x - a) / (b - a);
        if (t < 0) t = 0; else if (t > 1) t = 1;
        return t * t * (3 - 2 * t);
    }

    // ------------------------------------------------------------ dimensions
    var width = 0, height = 0, aspect = 1, dpr = 1;
    var dots = [];
    var levels = 16;
    var buckets = [];
    for (var b = 0; b < levels; b++) buckets.push([]);

    function buildDots() {
        var count = Math.round((width * height) / CFG.pxPerDot);
        if (count < CFG.minDots) count = CFG.minDots;
        if (count > CFG.maxDots) count = CFG.maxDots;

        var rows = Math.max(1, Math.round(Math.sqrt(count / aspect)));
        var cols = Math.max(1, Math.round(count / rows));
        var cellX = aspect / cols;
        var cellY = 1 / rows;

        dots.length = 0;
        for (var r = 0; r < rows; r++) {
            for (var c = 0; c < cols; c++) {
                if (dots.length >= count) break;
                var jx = (Math.random() - 0.5) * cellX * 0.85;
                var jy = (Math.random() - 0.5) * cellY * 0.85;
                dots.push({
                    rx: (c + 0.5) * cellX - aspect / 2 + jx,
                    ry: (r + 0.5) * cellY - 0.5 + jy,
                    ox: 0,
                    oy: 0,
                    size: 0.85 + Math.random() * 0.4,
                    scale: Math.random() * 0.4 + 0.3
                });
            }
        }
    }

    function resize() {
        var rect = hero.getBoundingClientRect();
        width = Math.round(rect.width);
        height = Math.round(rect.height);
        if (!width || !height) return;

        aspect = width / height;
        dpr = Math.min(window.devicePixelRatio || 1, CFG.maxDpr);
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        canvas.style.width = width + 'px';
        canvas.style.height = height + 'px';
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        buildDots();
        drawFrame(0);
    }

    // ----------------------------------------------------------- pointer/ring
    var ringX = 0, ringY = 0;
    var targetX = 0, targetY = 0;
    var pointerActive = false;

    function setPointer(clientX, clientY) {
        var rect = hero.getBoundingClientRect();
        var x = clientX - rect.left;
        var y = clientY - rect.top;
        if (x < 0 || y < 0 || x > rect.width || y > rect.height) {
            pointerActive = false;
            return;
        }
        pointerActive = true;
        targetX = (x / rect.width - 0.5) * aspect;
        targetY = 0.5 - y / rect.height;
    }

    hero.addEventListener('pointermove', function (e) {
        if (e.pointerType === 'touch') return;
        setPointer(e.clientX, e.clientY);
    }, { passive: true });

    hero.addEventListener('pointerleave', function () {
        pointerActive = false;
    });

    // ------------------------------------------------------------------ draw
    function drawFrame(time) {
        if (!width || !height) return;

        ctx.clearRect(0, 0, width, height);

        var R = CFG.ringRadius + Math.sin(time) * 0.03 + Math.cos(time * 3) * 0.02;

        if (pointerActive) {
            targetX = targetX;
        } else {
            var a = time * 0.25;
            targetX = Math.cos(a) * 0.85 + noise3(time * 0.2, 0.5, 0.5) * 0.06;
            targetY = Math.sin(a) * 0.45 + noise3(0.5, time * 0.22, 0.5) * 0.05;
        }
        ringX += (targetX - ringX) * CFG.follow;
        ringY += (targetY - ringY) * CFG.follow;

        var i, d, n1, n2, n3, n4, nS, dx, dy, dist, ring, inner, bright;

        for (i = 0; i < buckets.length; i++) buckets[i].length = 0;

        for (i = 0; i < dots.length; i++) {
            d = dots[i];

            // slow currents
            n1 = noise3(d.rx * 6 + 88.494, d.ry * 6 + 32.4397, time * 0.175);
            n2 = noise3(d.rx * 6 + 50.904, d.ry * 6 + 120.947, time * 0.175);
            var dispX = n1 * 0.04;
            var dispY = n2 * 0.04;

            n3 = noise3(d.rx * 30 + 18.4924, d.ry * 30 + 72.9744, time * 0.25);
            n4 = noise3(d.rx * 30 + 50.904, d.ry * 30 + 120.947, time * 0.25);
            dispX += n3 * 0.007;
            dispY += n4 * 0.007;

            var cx = d.rx + dispX;
            var cy = d.ry + dispY;

            dx = cx - ringX;
            dy = cy - ringY;
            dist = Math.sqrt(dx * dx + dy * dy) + 0.0001;

            // ring bump + inner lens
            ring = smoothstep(R - CFG.ringWidth2 * 2, R, dist) - smoothstep(R, R + CFG.ringWidth2, dist);
            ring = ring * ring * ring;
            inner = smoothstep(R + CFG.ringWidth2, R, dist);

            bright = ring * 3 + inner * 0.4;
            bright += noise3(d.rx * 45 + 11.4924, d.ry * 45 + 12.9744, time * 0.25) * inner * 0.5;

            nS = noise3(d.rx * 3 + 18.4924, d.ry * 3 + 72.9744, time * 0.25);
            var base = (nS + 1.5) * 0.5;
            bright += base * base * 0.6;

            // push away from the ring, then relax back
            var push = Math.pow(ring, 0.75) * CFG.ringPush;
            d.ox = d.ox * 0.8 - (ringX - cx) * push;
            d.oy = d.oy * 0.8 - (ringY - cy) * push;

            d.scale += (bright - d.scale) * 0.2;

            var ambient = CFG.ambientAlpha + (CFG.ambientMax - CFG.ambientAlpha) * smoothstep(0.05, 0.3, d.scale);
            var gain = pointerActive ? CFG.ringGain : CFG.ringGain * 0.45;
            var ringA = Math.min(1, (ring + inner * CFG.lensGain) * gain);
            var alpha = Math.min(1, ambient + ringA);
            if (alpha <= 0.01) continue;

            var x = ((cx + d.ox * 0.25) / aspect + 0.5) * width;
            var y = (0.5 - (cy + d.oy * 0.25)) * height;
            var radius = (0.75 + d.scale * 0.55) * d.size + ringA * 1.4;

            var edge = Math.min(x, y, width - x, height - y);
            alpha = alpha * smoothstep(0, 26, edge);
            if (alpha <= 0.01) continue;

            var lvl = (alpha * (levels - 1)) | 0;
            if (lvl > levels - 1) lvl = levels - 1;
            buckets[lvl].push(x, y, radius);
        }

        for (var l = 0; l < levels; l++) {
            var bucket = buckets[l];
            if (!bucket.length) continue;
            var a = ((l + 1) / levels) * CFG.maxAlpha;
            ctx.fillStyle = 'rgba(' + CFG.color + ',' + a.toFixed(3) + ')';
            ctx.beginPath();
            for (var k = 0; k < bucket.length; k += 3) {
                ctx.moveTo(bucket[k] + bucket[k + 2], bucket[k + 1]);
                ctx.arc(bucket[k], bucket[k + 1], bucket[k + 2], 0, 6.283185307179586);
            }
            ctx.fill();
        }
    }

    // ------------------------------------------------------------- the loop
    var lastTime = 0, elapsed = 0, rafId = null, visible = true;

    function tick(now) {
        rafId = window.requestAnimationFrame(tick);
        if (!lastTime) lastTime = now;
        var dt = (now - lastTime) / 1000;
        lastTime = now;
        if (dt > 0.1) dt = 0.1;
        elapsed += dt;
        drawFrame(elapsed);
    }

    function start() {
        if (rafId !== null || reduceMotionQuery.matches) return;
        lastTime = 0;
        rafId = window.requestAnimationFrame(tick);
    }

    function stop() {
        if (rafId !== null) {
            window.cancelAnimationFrame(rafId);
            rafId = null;
        }
    }

    function sync() {
        if (visible && !document.hidden && !reduceMotionQuery.matches) start();
        else stop();
    }

    // pause while the hero is off screen
    if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (entries) {
            visible = entries[0].isIntersecting;
            sync();
        }, { threshold: 0 }).observe(hero);
    }

    document.addEventListener('visibilitychange', sync);

    if (reduceMotionQuery.addEventListener) {
        reduceMotionQuery.addEventListener('change', function () {
            if (reduceMotionQuery.matches) {
                stop();
                drawFrame(0);
            } else {
                sync();
            }
        });
    }

    var resizeTimer = null;
    window.addEventListener('resize', function () {
        if (resizeTimer) window.clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(resize, 150);
    }, { passive: true });

    resize();
    sync();

    // keep the canvas matched to the hero when the layout changes
    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(hero);
})();