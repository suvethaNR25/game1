(function (global) {
  'use strict';

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function lerpColor(c1, c2, t) {
    const r = Math.round(lerp(c1[0], c2[0], t));
    const g = Math.round(lerp(c1[1], c2[1], t));
    const b = Math.round(lerp(c1[2], c2[2], t));
    return `rgb(${r}, ${g}, ${b})`;
  }

  function tungstenColor(glow) {
    const stops = [
      { t: 0.0, c: [72, 66, 62] },
      { t: 0.25, c: [158, 42, 18] },
      { t: 0.52, c: [255, 118, 28] },
      { t: 0.78, c: [255, 196, 74] },
      { t: 1.0, c: [255, 244, 204] }
    ];
    const g = Math.max(0, Math.min(1, glow));
    for (let i = 0; i < stops.length - 1; i++) {
      if (g <= stops[i + 1].t) {
        const localT = (g - stops[i].t) / (stops[i + 1].t - stops[i].t);
        return lerpColor(stops[i].c, stops[i + 1].c, localT);
      }
    }
    return 'rgb(255, 244, 204)';
  }

  // Deterministic pseudo-random helper for static textures and motes
  function seeded(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
  }

  class LabRenderer {
    constructor(labCanvas, filamentCanvas, traceCanvas) {
      this.labCanvas = labCanvas;
      this.labCtx = labCanvas.getContext('2d');
      this.filamentCanvas = filamentCanvas;
      this.filamentCtx = filamentCanvas.getContext('2d');
      this.traceCanvas = traceCanvas;
      this.traceCtx = traceCanvas.getContext('2d');

      this.viewTransform = { scale: 1, offsetX: 0, offsetY: 0 };
      this.time = 0;

      this.bgCacheCanvas = null;
      this.bgCacheWorldW = 0;
      this.bgCacheWorldH = 0;

      // Animated vacuum lab descriptors populated when background cache builds
      this.vacuumTubes = [];
      this.glassAnodes = [];
      this.tungstenSensors = [];
      this.bolometerArrays = [];
      this.gauges = [];
      this.dustMotes = this.createDustMotes(28);
    }

    createDustMotes(count) {
      const motes = [];
      for (let i = 0; i < count; i++) {
        motes.push({
          x: 60 + seeded(i * 3 + 1) * 880,
          y: 80 + seeded(i * 3 + 2) * 480,
          r: 0.7 + seeded(i * 3 + 3) * 1.4,
          vx: (seeded(i * 5 + 1) - 0.5) * 8,
          vy: -3 - seeded(i * 5 + 2) * 6,
          phase: seeded(i * 7 + 4) * Math.PI * 2,
          alpha: 0.08 + seeded(i * 9 + 5) * 0.14
        });
      }
      return motes;
    }

    ensureBackgroundCache(sim) {
      if (
        this.bgCacheCanvas &&
        this.bgCacheWorldW === sim.worldWidth &&
        this.bgCacheWorldH === sim.worldHeight
      ) {
        return;
      }

      const scale = 2; // 2x supersampled static laboratory background
      const cache = document.createElement('canvas');
      cache.width = sim.worldWidth * scale;
      cache.height = sim.worldHeight * scale;
      const ctx = cache.getContext('2d');
      ctx.scale(scale, scale);

      this.vacuumTubes = [];
      this.glassAnodes = [];
      this.tungstenSensors = [];
      this.bolometerArrays = [];
      this.gauges = [];
      this.drawStaticVacuumLab(ctx, sim);

      this.bgCacheCanvas = cache;
      this.bgCacheWorldW = sim.worldWidth;
      this.bgCacheWorldH = sim.worldHeight;
    }

    drawStaticVacuumLab(ctx, sim) {
      const W = sim.worldWidth;
      const H = sim.worldHeight;

      // 1. Deep obsidian laboratory floor
      const floorGrad = ctx.createRadialGradient(W * 0.5, H * 0.5, 40, W * 0.5, H * 0.5, 620);
      floorGrad.addColorStop(0, '#0c121b');
      floorGrad.addColorStop(0.55, '#070b11');
      floorGrad.addColorStop(1, '#04060a');
      ctx.fillStyle = floorGrad;
      ctx.fillRect(0, 0, W, H);

      // 2. Heavy dark steel floor plating (80x80 plates with bolted corners)
      const tile = 80;
      for (let x = 20; x < W - 20; x += tile) {
        for (let y = 20; y < H - 20; y += tile) {
          const idx = Math.floor(x / tile) * 17 + Math.floor(y / tile);
          const shade = seeded(idx) * 0.018;
          ctx.fillStyle = `rgba(120, 155, 190, ${shade})`;
          ctx.fillRect(x + 2, y + 2, tile - 4, tile - 4);

          ctx.strokeStyle = 'rgba(72, 102, 132, 0.085)';
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 1.5, y + 1.5, tile - 3, tile - 3);

          // Tiny corner rivets on floor plates
          ctx.fillStyle = 'rgba(130, 165, 200, 0.12)';
          const rOff = 5.5;
          ctx.fillRect(x + rOff, y + rOff, 2, 2);
          ctx.fillRect(x + tile - rOff - 2, y + rOff, 2, 2);
          ctx.fillRect(x + rOff, y + tile - rOff - 2, 2, 2);
          ctx.fillRect(x + tile - rOff - 2, y + tile - rOff - 2, 2, 2);
        }
      }

      // Fine 40px instrumentation measurement hairline grid
      ctx.strokeStyle = 'rgba(92, 134, 174, 0.055)';
      ctx.lineWidth = 1;
      for (let x = 0; x <= W; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      for (let y = 0; y <= H; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }

      // 3. Recessed floor cable trenches & high-vacuum conduit runs
      this.drawFloorConduits(ctx, W, H);

      // 4. Central calibration reticle & watermark
      const cx = W / 2;
      const cy = H / 2;
      ctx.strokeStyle = 'rgba(74, 212, 198, 0.09)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx, cy, 165, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 179, 71, 0.07)';
      ctx.lineWidth = 1;
      ctx.setLineDash([5, 7]);
      ctx.beginPath();
      ctx.arc(cx, cy, 228, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Degree tick marks on outer ring
      ctx.strokeStyle = 'rgba(128, 172, 212, 0.14)';
      for (let a = 0; a < 24; a++) {
        const ang = (a / 24) * Math.PI * 2;
        const r1 = a % 6 === 0 ? 156 : 161;
        const r2 = 169;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
        ctx.lineTo(cx + Math.cos(ang) * r2, cy + Math.sin(ang) * r2);
        ctx.stroke();
      }

      ctx.fillStyle = 'rgba(128, 172, 212, 0.13)';
      ctx.font = '600 12px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('VACUUM LAB · BOLOMETER CALIBRATION BAY', cx, cy + 194);

      // 5. Perimeter dark steel bulkhead walls & vacuum manifold pipes
      this.drawPerimeterWallsAndPipes(ctx, W, H);

      // 6. Top & bottom central Vacuum Tube & Glass Anode Banks
      this.drawVacuumTubeBank(ctx, 318, 14, 364, 52, 7, 'top');
      this.drawVacuumTubeBank(ctx, 344, H - 66, 312, 52, 5, 'bottom');

      // 7. Side wall vertical glass-anode vacuum ballast conduits
      this.drawSideVacuumConduit(ctx, 10, 128, 22, 384, 'left');
      this.drawSideVacuumConduit(ctx, W - 32, 128, 22, 384, 'right');

      // 8. Sealed Vacuum Chambers (perimeter manifold bays + flush floor viewports)
      this.drawVacuumChamberUnit(ctx, 240, 36, 72, 42, 'CHAMBER V-1');
      this.drawVacuumChamberUnit(ctx, 688, 36, 72, 42, 'CHAMBER V-2');
      this.drawFloorVacuumChamber(ctx, 304, 154, 108, 62, 'VACUUM CHAMBER A', 1);
      this.drawFloorVacuumChamber(ctx, 304, 424, 108, 62, 'VACUUM CHAMBER B', 2);

      // 9. Flush Bolometer Arrays (calibration corridor + perimeter flanks)
      this.drawBolometerArray(ctx, 436, 114, 128, 42, 6, 2, 'BOLOMETER ARRAY N-01');
      this.drawBolometerArray(ctx, 436, 484, 128, 42, 6, 2, 'BOLOMETER ARRAY S-02');
      this.drawBolometerArray(ctx, 106, 260, 40, 120, 2, 5, 'ARRAY W-03');
      this.drawBolometerArray(ctx, 868, 260, 40, 120, 2, 5, 'ARRAY E-04');

      // 10. Perimeter & bay Tungsten-Glow Reference Sensors
      [
        { x: 214, y: 112, label: 'TG-1' },
        { x: 500, y: 94, label: 'TG-2' },
        { x: 786, y: 112, label: 'TG-3' },
        { x: 214, y: 528, label: 'TG-4' },
        { x: 500, y: 546, label: 'TG-5' },
        { x: 786, y: 528, label: 'TG-6' }
      ].forEach((probe, idx) => {
        this.drawStaticTungstenSensor(ctx, probe.x, probe.y, probe.label, idx);
      });

      // 11. Perimeter laboratory stations (preserving sim.props positions)
      sim.props.forEach((prop, idx) => {
        this.drawLabStation(ctx, prop, idx);
      });

      // 9. Atmospheric dark corner vignette
      const vig = ctx.createRadialGradient(cx, cy, 240, cx, cy, 690);
      vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vig.addColorStop(0.72, 'rgba(2, 4, 8, 0.25)');
      vig.addColorStop(1, 'rgba(1, 2, 5, 0.62)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, W, H);
    }

    drawFloorConduits(ctx, W, H) {
      const conduits = [
        [
          [140, 84],
          [140, 180],
          [320, 320]
        ],
        [
          [860, 84],
          [860, 180],
          [680, 320]
        ],
        [
          [130, 556],
          [130, 460],
          [320, 320]
        ],
        [
          [870, 556],
          [870, 460],
          [680, 320]
        ]
      ];

      ctx.save();
      conduits.forEach((pts) => {
        // Dark trench recess
        ctx.strokeStyle = 'rgba(3, 5, 9, 0.85)';
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
        ctx.stroke();

        // Twin insulated copper/steel cables inside trench
        ctx.strokeStyle = 'rgba(138, 92, 52, 0.22)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x - 1.5, y) : ctx.lineTo(x - 1.5, y)));
        ctx.stroke();

        ctx.strokeStyle = 'rgba(74, 148, 168, 0.16)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x + 2, y) : ctx.lineTo(x + 2, y)));
        ctx.stroke();
      });
      ctx.restore();
    }

    drawPerimeterWallsAndPipes(ctx, W, H) {
      // Dark outer steel frame
      ctx.strokeStyle = '#172330';
      ctx.lineWidth = 12;
      ctx.strokeRect(6, 6, W - 12, H - 12);

      ctx.strokeStyle = 'rgba(116, 156, 194, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(12, 12, W - 24, H - 24);

      // Horizontal vacuum manifold brass/copper pipes along top & bottom walls
      const drawPipe = (x1, y1, x2, y2) => {
        ctx.strokeStyle = '#3b2b1e';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(205, 146, 86, 0.42)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x1, y1 - 1);
        ctx.lineTo(x2, y2 - 1);
        ctx.stroke();
      };

      drawPipe(240, 24, 314, 24);
      drawPipe(686, 24, 760, 24);
      drawPipe(224, H - 24, 340, H - 24);
      drawPipe(660, H - 24, 776, H - 24);

      // Brass pipe flange collars
      [252, 300, 700, 748].forEach((fx) => {
        ctx.fillStyle = '#5c422c';
        ctx.fillRect(fx - 2, 18, 4, 12);
      });
      [238, 326, 674, 762].forEach((fx) => {
        ctx.fillStyle = '#5c422c';
        ctx.fillRect(fx - 2, H - 30, 4, 12);
      });

      // Analog vacuum gauges mounted along manifold
      this.drawStaticGauge(ctx, 276, 24, 11, -0.7);
      this.drawStaticGauge(ctx, 724, 24, 11, 0.4);
      this.drawStaticGauge(ctx, 282, H - 24, 11, -0.35);
      this.drawStaticGauge(ctx, 718, H - 24, 11, 0.65);
    }

    drawStaticGauge(ctx, x, y, r, baseAngle) {
      ctx.fillStyle = '#18222d';
      ctx.strokeStyle = '#8b6844';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#090e14';
      ctx.beginPath();
      ctx.arc(x, y, r - 2.5, 0, Math.PI * 2);
      ctx.fill();

      this.gauges.push({ x, y, r: r - 3, baseAngle });
    }

    drawVacuumTubeBank(ctx, x, y, w, h, count, side) {
      // Brushed dark metal amplifier chassis
      ctx.fillStyle = '#0f1722';
      ctx.strokeStyle = 'rgba(128, 172, 212, 0.25)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 7);
      ctx.fill();
      ctx.stroke();

      // Chassis mounting screws
      ctx.fillStyle = 'rgba(150, 180, 210, 0.35)';
      [
        [x + 7, y + 7],
        [x + w - 7, y + 7],
        [x + 7, y + h - 7],
        [x + w - 7, y + h - 7]
      ].forEach(([sx, sy]) => {
        ctx.beginPath();
        ctx.arc(sx, sy, 1.8, 0, Math.PI * 2);
        ctx.fill();
      });

      const spacing = w / (count + 1);
      for (let i = 0; i < count; i++) {
        const tx = x + spacing * (i + 1);
        const ty = y + 20;
        const tubeR = i % 2 === 0 ? 11.5 : 9.5;
        const kind = i === Math.floor(count / 2) ? 'cyan' : 'amber';
        this.drawStaticVacuumTube(ctx, tx, ty, tubeR, kind, i + (side === 'top' ? 0 : 10));
      }

      ctx.fillStyle = 'rgba(142, 165, 188, 0.5)';
      ctx.font = '600 8.5px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(
        side === 'top' ? 'HV VACUUM TRIODE BANK' : 'CATHODE RECTIFIER ARRAY',
        x + w / 2,
        y + h - 4
      );
    }

    drawStaticVacuumTube(ctx, x, y, r, kind, seedIdx) {
      // Ceramic / Bakelite socket collar
      ctx.fillStyle = '#1d1917';
      ctx.strokeStyle = '#5f4b3b';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(x, y, r + 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Dark evacuated glass envelope
      const glassGrad = ctx.createRadialGradient(x - r * 0.28, y - r * 0.28, 1, x, y, r);
      glassGrad.addColorStop(0, 'rgba(54, 74, 96, 0.42)');
      glassGrad.addColorStop(0.65, 'rgba(14, 21, 31, 0.88)');
      glassGrad.addColorStop(1, 'rgba(8, 12, 18, 0.96)');
      ctx.fillStyle = glassGrad;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();

      // Silver getter mirror arc at top of glass bulb
      ctx.strokeStyle = 'rgba(182, 206, 228, 0.26)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, r - 1.5, -Math.PI * 0.82, -Math.PI * 0.25);
      ctx.stroke();

      // Internal dark graphite anode plate & mica spacer ring
      ctx.strokeStyle = 'rgba(118, 134, 152, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(x - r * 0.42, y - r * 0.42, r * 0.84, r * 0.84);

      // Specular glass rim highlight
      ctx.strokeStyle = 'rgba(195, 225, 255, 0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(x, y, r - 0.5, 0, Math.PI * 2);
      ctx.stroke();

      this.vacuumTubes.push({
        x,
        y,
        r,
        kind,
        phase: seeded(seedIdx * 13 + 3) * Math.PI * 2,
        speed: 1.4 + seeded(seedIdx * 17 + 7) * 1.4
      });
    }

    drawSideVacuumConduit(ctx, x, y, w, h, side) {
      // Dark conduit housing
      ctx.fillStyle = '#0c131c';
      ctx.strokeStyle = 'rgba(116, 156, 194, 0.2)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 5);
      ctx.fill();
      ctx.stroke();

      // Three vertical glass anode / ballast vacuum tubes
      const segH = 92;
      const gap = 26;
      const startY = y + 26;
      for (let i = 0; i < 3; i++) {
        const ty = startY + i * (segH + gap);
        const cx = x + w / 2;

        // Brass anode/cathode end caps
        ctx.fillStyle = '#4a3726';
        ctx.fillRect(cx - 6, ty - 4, 12, 6);
        ctx.fillRect(cx - 6, ty + segH - 2, 12, 6);

        // Evacuated glass cylinder envelope
        ctx.fillStyle = 'rgba(10, 17, 25, 0.92)';
        ctx.strokeStyle = 'rgba(165, 208, 244, 0.28)';
        ctx.lineWidth = 1;
        ctx.fillRect(cx - 5.5, ty + 2, 11, segH - 4);
        ctx.strokeRect(cx - 5.5, ty + 2, 11, segH - 4);

        // Internal nickel anode sleeve & mica spacers
        ctx.fillStyle = 'rgba(84, 104, 124, 0.35)';
        ctx.fillRect(cx - 3, ty + 16, 6, segH - 32);
        ctx.fillStyle = 'rgba(175, 200, 224, 0.35)';
        ctx.fillRect(cx - 4.5, ty + 14, 9, 2);
        ctx.fillRect(cx - 4.5, ty + segH - 16, 9, 2);

        // Specular glass highlight stripe
        ctx.fillStyle = 'rgba(210, 236, 255, 0.18)';
        ctx.fillRect(cx - 3.5, ty + 4, 1.5, segH - 8);

        this.vacuumTubes.push({
          x: cx,
          y: ty + segH / 2,
          r: 8.5,
          kind: side === 'left' && i === 1 ? 'cyan' : 'amber',
          phase: seeded((i + 20) * (side === 'left' ? 3 : 7)) * Math.PI * 2,
          speed: 1.8
        });
      }
    }

    drawVacuumChamberUnit(ctx, x, y, w, h, label) {
      // Heavy sealed stainless chamber housing
      ctx.fillStyle = '#0d1520';
      ctx.strokeStyle = 'rgba(128, 172, 212, 0.28)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 6);
      ctx.fill();
      ctx.stroke();

      // Bolted flange rim
      ctx.strokeStyle = 'rgba(170, 202, 232, 0.14)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 4, y + 4, w - 8, h - 8);

      // Twin glass anode cylinders inside chamber viewport
      this.drawStaticGlassAnode(ctx, x + 22, y + 20, 9, 24, 'cyan', x);
      this.drawStaticGlassAnode(ctx, x + w - 22, y + 20, 9, 24, 'amber', x + 7);

      ctx.fillStyle = 'rgba(142, 165, 188, 0.56)';
      ctx.font = '600 7.5px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(label, x + w / 2, y + h - 4);
    }

    drawFloorVacuumChamber(ctx, x, y, w, h, label, chamberIdx) {
      // Flush floor-recessed armored vacuum pit bezel
      ctx.fillStyle = 'rgba(4, 7, 12, 0.92)';
      ctx.strokeStyle = 'rgba(118, 162, 202, 0.24)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 8);
      ctx.fill();
      ctx.stroke();

      // Inner gasket seal & corner flange bolts
      ctx.strokeStyle = 'rgba(90, 130, 166, 0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(x + 5, y + 5, w - 10, h - 10, 5);
      ctx.stroke();

      ctx.fillStyle = 'rgba(155, 185, 215, 0.28)';
      [
        [x + 6, y + 6],
        [x + w - 6, y + 6],
        [x + 6, y + h - 6],
        [x + w - 6, y + h - 6]
      ].forEach(([bx, by]) => {
        ctx.beginPath();
        ctx.arc(bx, by, 1.5, 0, Math.PI * 2);
        ctx.fill();
      });

      // Evacuated interior chamber cavity
      const pitGrad = ctx.createRadialGradient(x + w / 2, y + h / 2, 4, x + w / 2, y + h / 2, w * 0.55);
      pitGrad.addColorStop(0, '#0a131d');
      pitGrad.addColorStop(1, '#04070b');
      ctx.fillStyle = pitGrad;
      ctx.beginPath();
      ctx.roundRect(x + 9, y + 9, w - 18, h - 18, 4);
      ctx.fill();

      // Horizontal paired Glass Anode Tubes mounted inside the vacuum chamber
      const tubeY = y + h / 2 - 2;
      this.drawStaticGlassAnode(ctx, x + 28, tubeY, 10, 32, 'cyan', chamberIdx * 19 + 1, true);
      this.drawStaticGlassAnode(ctx, x + w - 28, tubeY, 10, 32, 'amber', chamberIdx * 19 + 2, true);

      // Internal copper bus bridge between glass anodes
      ctx.strokeStyle = 'rgba(196, 134, 76, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 38, tubeY);
      ctx.lineTo(x + w - 38, tubeY);
      ctx.stroke();

      // Armoured quartz glass viewport diagonal reflection
      ctx.strokeStyle = 'rgba(205, 232, 255, 0.08)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x + 16, y + h - 14);
      ctx.lineTo(x + 44, y + 14);
      ctx.moveTo(x + 56, y + h - 14);
      ctx.lineTo(x + 84, y + 14);
      ctx.stroke();

      ctx.fillStyle = 'rgba(128, 164, 196, 0.42)';
      ctx.font = '600 7.5px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(label, x + w / 2, y + h - 2);
    }

    drawStaticGlassAnode(ctx, cx, cy, radius, length, kind, seedIdx, horizontal = false) {
      ctx.save();
      ctx.translate(cx, cy);
      if (horizontal) {
        ctx.rotate(Math.PI / 2);
      }

      const halfL = length / 2;

      // Ceramic feedthrough end-collars
      ctx.fillStyle = '#2c221b';
      ctx.strokeStyle = '#755a44';
      ctx.lineWidth = 1.1;
      ctx.fillRect(-radius * 0.72, -halfL - 3, radius * 1.44, 5);
      ctx.strokeRect(-radius * 0.72, -halfL - 3, radius * 1.44, 5);
      ctx.fillRect(-radius * 0.72, halfL - 2, radius * 1.44, 5);
      ctx.strokeRect(-radius * 0.72, halfL - 2, radius * 1.44, 5);

      // Glass envelope body
      const glassGrad = ctx.createLinearGradient(-radius, 0, radius, 0);
      glassGrad.addColorStop(0, 'rgba(130, 178, 220, 0.22)');
      glassGrad.addColorStop(0.35, 'rgba(28, 44, 62, 0.65)');
      glassGrad.addColorStop(0.75, 'rgba(10, 18, 28, 0.88)');
      glassGrad.addColorStop(1, 'rgba(165, 210, 245, 0.2)');
      ctx.fillStyle = glassGrad;
      ctx.strokeStyle = 'rgba(176, 218, 250, 0.42)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.roundRect(-radius, -halfL, radius * 2, length, radius * 0.7);
      ctx.fill();
      ctx.stroke();

      // Silver getter cap on anode crown
      ctx.fillStyle = 'rgba(175, 198, 218, 0.22)';
      ctx.beginPath();
      ctx.roundRect(-radius + 1, -halfL + 1, radius * 2 - 2, 5, 3);
      ctx.fill();

      // Internal perforated anode sleeve
      ctx.strokeStyle = 'rgba(140, 165, 190, 0.5)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(-radius * 0.52, -halfL + 6, radius * 1.04, length - 12);

      // Specular glass highlight line
      ctx.strokeStyle = 'rgba(225, 244, 255, 0.34)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-radius * 0.58, -halfL + 4);
      ctx.lineTo(-radius * 0.58, halfL - 4);
      ctx.stroke();

      ctx.restore();

      this.glassAnodes.push({
        x: cx,
        y: cy,
        radius,
        length,
        horizontal,
        kind,
        phase: seeded(seedIdx * 11 + 5) * Math.PI * 2,
        speed: 1.5 + seeded(seedIdx * 7 + 2) * 1.3
      });
    }

    drawBolometerArray(ctx, x, y, w, h, cols, rows, label) {
      // Recessed ceramic & dark steel detector housing
      ctx.fillStyle = 'rgba(7, 12, 19, 0.94)';
      ctx.strokeStyle = 'rgba(92, 152, 184, 0.28)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 5);
      ctx.fill();
      ctx.stroke();

      // Gold busbar frame around micro-bridge matrix
      const padX = 8;
      const padTop = 7;
      const padBottom = 13;
      const gridW = w - padX * 2;
      const gridH = h - padTop - padBottom;
      ctx.strokeStyle = 'rgba(202, 152, 72, 0.3)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + padX - 2, y + padTop - 2, gridW + 4, gridH + 4);

      const cellW = gridW / cols;
      const cellH = gridH / rows;
      const cells = [];

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const cx = x + padX + c * cellW + cellW / 2;
          const cy = y + padTop + r * cellH + cellH / 2;
          const cw = Math.max(4, cellW - 4);
          const ch = Math.max(4, cellH - 4);

          ctx.fillStyle = '#0e1a26';
          ctx.strokeStyle = 'rgba(116, 166, 200, 0.26)';
          ctx.lineWidth = 0.9;
          ctx.fillRect(cx - cw / 2, cy - ch / 2, cw, ch);
          ctx.strokeRect(cx - cw / 2, cy - ch / 2, cw, ch);

          cells.push({ x: cx, y: cy, w: cw, h: ch, phase: (r * cols + c) * 0.45 });
        }
      }

      this.bolometerArrays.push({ x, y, w, h, cells });

      ctx.fillStyle = 'rgba(128, 172, 202, 0.5)';
      ctx.font = '600 7.2px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(label, x + w / 2, y + h - 3);
    }

    drawStaticTungstenSensor(ctx, x, y, label, idx) {
      // Brass & ceramic recessed sensor well
      ctx.fillStyle = '#151c24';
      ctx.strokeStyle = 'rgba(182, 134, 82, 0.45)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(x, y, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Quartz dome window
      const dome = ctx.createRadialGradient(x - 3, y - 3, 1, x, y, 9.5);
      dome.addColorStop(0, 'rgba(92, 134, 174, 0.26)');
      dome.addColorStop(1, 'rgba(6, 10, 15, 0.95)');
      ctx.fillStyle = dome;
      ctx.beginPath();
      ctx.arc(x, y, 9.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(182, 220, 250, 0.28)';
      ctx.lineWidth = 0.9;
      ctx.stroke();

      ctx.fillStyle = 'rgba(142, 172, 198, 0.45)';
      ctx.font = '600 7px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(label, x, y + 14);

      this.tungstenSensors.push({
        x,
        y,
        phase: seeded(idx * 9 + 1) * Math.PI * 2,
        heat: 0
      });
    }

    drawLabStation(ctx, prop, idx) {
      // Bench shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.beginPath();
      ctx.roundRect(prop.x + 3, prop.y + 4, prop.w, prop.h, 6);
      ctx.fill();

      // Dark slate & brushed steel station housing
      const grad = ctx.createLinearGradient(prop.x, prop.y, prop.x, prop.y + prop.h);
      grad.addColorStop(0, '#16212f');
      grad.addColorStop(1, '#0e1620');
      ctx.fillStyle = grad;
      ctx.strokeStyle = 'rgba(128, 172, 212, 0.26)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(prop.x, prop.y, prop.w, prop.h, 6);
      ctx.fill();
      ctx.stroke();

      // Station-specific miniature vacuum tube lab details
      if (idx === 0) {
        // CALIBRATION BENCH: twin small glass tubes on left + label on right
        this.drawStaticVacuumTube(ctx, prop.x + 20, prop.y + 23, 6, 'amber', 40);
        this.drawStaticVacuumTube(ctx, prop.x + 42, prop.y + 23, 6, 'amber', 41);
      } else if (idx === 1) {
        // CRYO REGULATOR: dual cyan vacuum pressure domes
        this.drawStaticVacuumTube(ctx, prop.x + 22, prop.y + 23, 6.5, 'cyan', 50);
        this.drawStaticVacuumTube(ctx, prop.x + 44, prop.y + 23, 6.5, 'cyan', 51);
      } else if (idx === 2) {
        // SHIELDED CONSOLE: miniature dark CRT scope screen
        ctx.fillStyle = '#061214';
        ctx.strokeStyle = 'rgba(74, 212, 198, 0.35)';
        ctx.lineWidth = 1;
        ctx.fillRect(prop.x + 12, prop.y + 11, 32, 24);
        ctx.strokeRect(prop.x + 12, prop.y + 11, 32, 24);
        ctx.strokeStyle = 'rgba(74, 212, 198, 0.55)';
        ctx.beginPath();
        ctx.moveTo(prop.x + 14, prop.y + 23);
        ctx.lineTo(prop.x + 22, prop.y + 23);
        ctx.lineTo(prop.x + 26, prop.y + 16);
        ctx.lineTo(prop.x + 31, prop.y + 28);
        ctx.lineTo(prop.x + 35, prop.y + 23);
        ctx.lineTo(prop.x + 42, prop.y + 23);
        ctx.stroke();
      } else {
        // THERMAL LOGGING: twin warm vacuum pre-amp tubes on right
        this.drawStaticVacuumTube(ctx, prop.x + prop.w - 42, prop.y + 23, 6, 'amber', 60);
        this.drawStaticVacuumTube(ctx, prop.x + prop.w - 20, prop.y + 23, 6, 'amber', 61);
      }

      ctx.fillStyle = 'rgba(154, 178, 202, 0.65)';
      ctx.font = '600 9.5px Consolas, monospace';
      ctx.textBaseline = 'middle';
      if (idx === 3) {
        ctx.textAlign = 'left';
        ctx.fillText(prop.label, prop.x + 14, prop.y + prop.h / 2 + 1);
      } else {
        ctx.textAlign = 'right';
        ctx.fillText(prop.label, prop.x + prop.w - 14, prop.y + prop.h / 2 + 1);
      }
    }

    computeConeExcitation(px, py, sim) {
      const dx = px - sim.rig.x;
      const dy = py - sim.rig.y;
      const dist = Math.hypot(dx, dy);
      if (dist > sim.rig.beamRange * 0.95) return 0;

      const angToPoint = Math.atan2(dy, dx);
      let diff = angToPoint - sim.rig.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;

      if (Math.abs(diff) > sim.rig.beamHalfAngle) return 0;
      const angFactor = 1 - Math.abs(diff) / sim.rig.beamHalfAngle;
      const distFactor = 1 - dist / (sim.rig.beamRange * 0.95);
      return Math.max(0, Math.min(1, angFactor * (0.45 + 0.55 * distFactor)));
    }

    drawAnimatedVacuumEffects(ctx, dt, sim) {
      // 1. Subtle glowing cathode filaments inside vacuum tubes
      for (let i = 0; i < this.vacuumTubes.length; i++) {
        const t = this.vacuumTubes[i];
        const pulse = 0.78 + 0.22 * Math.sin(this.time * t.speed + t.phase);
        const isCyan = t.kind === 'cyan';

        const haloR = t.r * 2.1;
        const grad = ctx.createRadialGradient(t.x, t.y, 1, t.x, t.y, haloR);
        if (isCyan) {
          grad.addColorStop(0, `rgba(110, 232, 240, ${0.32 * pulse})`);
          grad.addColorStop(0.45, `rgba(56, 178, 210, ${0.12 * pulse})`);
          grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        } else {
          grad.addColorStop(0, `rgba(255, 168, 72, ${0.34 * pulse})`);
          grad.addColorStop(0.45, `rgba(235, 92, 24, ${0.13 * pulse})`);
          grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        }
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(t.x, t.y, haloR, 0, Math.PI * 2);
        ctx.fill();

        // Tiny glowing cathode pin in tube center
        ctx.fillStyle = isCyan
          ? `rgba(175, 248, 255, ${0.72 * pulse})`
          : `rgba(255, 212, 128, ${0.75 * pulse})`;
        ctx.beginPath();
        ctx.arc(t.x, t.y, Math.max(1.4, t.r * 0.2), 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Glass Anode internal discharge & collector filament glow
      for (let i = 0; i < this.glassAnodes.length; i++) {
        const a = this.glassAnodes[i];
        const empBoost = sim && sim.empStrength ? sim.empStrength * 0.4 : 0;
        const pulse = 0.72 + 0.28 * Math.sin(this.time * a.speed + a.phase) + empBoost;
        const isCyan = a.kind === 'cyan';

        ctx.save();
        ctx.translate(a.x, a.y);
        if (a.horizontal) {
          ctx.rotate(Math.PI / 2);
        }

        const glowR = a.radius * 1.9;
        const halo = ctx.createRadialGradient(0, 0, 1, 0, 0, glowR);
        if (isCyan) {
          halo.addColorStop(0, `rgba(120, 238, 248, ${0.38 * pulse})`);
          halo.addColorStop(0.6, `rgba(54, 172, 212, ${0.14 * pulse})`);
          halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
        } else {
          halo.addColorStop(0, `rgba(255, 176, 82, ${0.42 * pulse})`);
          halo.addColorStop(0.6, `rgba(232, 92, 26, ${0.15 * pulse})`);
          halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
        }
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(0, 0, glowR, 0, Math.PI * 2);
        ctx.fill();

        // Central anode-cathode filament spine
        ctx.strokeStyle = isCyan
          ? `rgba(190, 250, 255, ${0.65 * Math.min(1, pulse)})`
          : `rgba(255, 224, 148, ${0.7 * Math.min(1, pulse)})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, -a.length * 0.28);
        ctx.lineTo(0, a.length * 0.28);
        ctx.stroke();

        ctx.restore();
      }

      // 3. Reactive Bolometer Array pixel matrix
      for (let i = 0; i < this.bolometerArrays.length; i++) {
        const arr = this.bolometerArrays[i];
        const centerExcite = sim ? this.computeConeExcitation(arr.x + arr.w / 2, arr.y + arr.h / 2, sim) : 0;
        const activeGlow = sim ? sim.sensor.glow : 0;

        for (let c = 0; c < arr.cells.length; c++) {
          const cell = arr.cells[c];
          const wave = 0.22 + 0.16 * Math.sin(this.time * 2.2 + cell.phase);
          const cellExcite = sim && sim.started
            ? Math.max(wave, centerExcite * (0.6 + 0.4 * activeGlow))
            : wave;

          if (cellExcite > 0.36) {
            const warm = Math.min(1, (cellExcite - 0.36) / 0.64);
            ctx.fillStyle = `rgba(255, ${Math.round(lerp(158, 224, warm))}, ${Math.round(lerp(64, 128, warm))}, ${0.22 + warm * 0.6})`;
          } else {
            ctx.fillStyle = `rgba(74, 212, 198, ${0.12 + cellExcite * 0.55})`;
          }
          ctx.fillRect(cell.x - cell.w / 2 + 1, cell.y - cell.h / 2 + 1, Math.max(2, cell.w - 2), Math.max(2, cell.h - 2));
        }
      }

      // 4. Perimeter Tungsten-Glow Reference Sensors (heat up when swept or near emitter)
      const smooth = 1 - Math.exp(-9 * dt);
      for (let i = 0; i < this.tungstenSensors.length; i++) {
        const probe = this.tungstenSensors[i];
        let targetHeat = 0.14 + 0.04 * Math.sin(this.time * 1.9 + probe.phase);

        if (sim && sim.started) {
          const coneHit = this.computeConeExcitation(probe.x, probe.y, sim);
          targetHeat = Math.max(targetHeat, coneHit * (0.45 + 0.55 * sim.sensor.glow));
          for (let tIdx = 0; tIdx < sim.targets.length; tIdx++) {
            const tgt = sim.targets[tIdx];
            const d = Math.hypot(tgt.x - probe.x, tgt.y - probe.y);
            if (d < 170) {
              targetHeat = Math.max(targetHeat, (1 - d / 170) * (tgt.locked ? 0.85 : 0.52));
            }
          }
        }

        probe.heat += (targetHeat - probe.heat) * smooth;
        const h = Math.max(0, Math.min(1, probe.heat));
        const col = tungstenColor(h);

        if (h > 0.22) {
          const bloom = ctx.createRadialGradient(probe.x, probe.y, 1, probe.x, probe.y, 18 * (0.6 + h));
          bloom.addColorStop(0, `rgba(255, 206, 118, ${0.42 * h})`);
          bloom.addColorStop(0.55, `rgba(255, 112, 32, ${0.18 * h})`);
          bloom.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = bloom;
          ctx.beginPath();
          ctx.arc(probe.x, probe.y, 18 * (0.6 + h), 0, Math.PI * 2);
          ctx.fill();
        }

        // Mini coiled tungsten filament inside quartz probe window
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.6;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(probe.x - 5.5, probe.y);
        ctx.lineTo(probe.x - 3, probe.y - 3);
        ctx.lineTo(probe.x, probe.y + 3);
        ctx.lineTo(probe.x + 3, probe.y - 3);
        ctx.lineTo(probe.x + 5.5, probe.y);
        ctx.stroke();
      }

      // 5. Gentle pressure gauge needle drift
      ctx.strokeStyle = '#ffb347';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < this.gauges.length; i++) {
        const g = this.gauges[i];
        const ang = g.baseAngle + Math.sin(this.time * 0.9 + i * 1.7) * 0.14;
        ctx.beginPath();
        ctx.moveTo(g.x, g.y);
        ctx.lineTo(g.x + Math.cos(ang) * g.r, g.y + Math.sin(ang) * g.r);
        ctx.stroke();
      }

      // 6. Faint drifting dust motes in the dark laboratory air
      for (let i = 0; i < this.dustMotes.length; i++) {
        const m = this.dustMotes[i];
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (m.y < 70) m.y = 570;
        if (m.x < 45) m.x = 955;
        if (m.x > 955) m.x = 45;

        const twinkle = 0.6 + 0.4 * Math.sin(this.time * 1.6 + m.phase);
        ctx.fillStyle = `rgba(186, 214, 240, ${m.alpha * twinkle})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    resizeLabCanvas() {
      const rect = this.labCanvas.parentElement.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(300, Math.floor(rect.width));
      const h = Math.max(220, Math.floor(rect.height));

      if (this.labCanvas.width !== w * dpr || this.labCanvas.height !== h * dpr) {
        this.labCanvas.width = w * dpr;
        this.labCanvas.height = h * dpr;
      }
      return { cssWidth: w, cssHeight: h, dpr };
    }

    screenToWorld(clientX, clientY) {
      const rect = this.labCanvas.getBoundingClientRect();
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      const { scale, offsetX, offsetY } = this.viewTransform;
      return {
        x: (sx - offsetX) / scale,
        y: (sy - offsetY) / scale
      };
    }

    render(sim, input, dt) {
      this.time += dt;
      this.renderLab(sim, input, dt);
      this.renderFilamentScope(sim);
      this.renderTrace(sim);
    }

    renderLab(sim, input, dt = 0.016) {
      const { cssWidth, cssHeight, dpr } = this.resizeLabCanvas();
      const ctx = this.labCtx;

      this.ensureBackgroundCache(sim);

      ctx.save();
      ctx.scale(dpr, dpr);

      // Deep obsidian outer backdrop
      ctx.fillStyle = '#04060a';
      ctx.fillRect(0, 0, cssWidth, cssHeight);

      const pad = 16;
      const scale = Math.min(
        (cssWidth - pad * 2) / sim.worldWidth,
        (cssHeight - pad * 2) / sim.worldHeight
      );
      const offsetX = (cssWidth - sim.worldWidth * scale) / 2;
      const offsetY = (cssHeight - sim.worldHeight * scale) / 2;
      this.viewTransform = { scale, offsetX, offsetY };

      ctx.translate(offsetX, offsetY);
      ctx.scale(scale, scale);

      // Cached dark vacuum tube laboratory background
      ctx.drawImage(this.bgCacheCanvas, 0, 0, sim.worldWidth, sim.worldHeight);

      // Animated vacuum-tube & glass-anode glow, bolometer arrays, tungsten sensors, gauge drift, and dust motes
      this.drawAnimatedVacuumEffects(ctx, dt, sim);

      // Draw sensor aperture cone underneath rig
      this.drawSensorCone(ctx, sim);

      // Draw hidden heat sources (only become visible via IR reveal or lock)
      this.drawTargets(ctx, sim);

      // Subtle EMP interference pulse wave (Level 3)
      if (sim.empStrength > 0.02) {
        const pulseR = (1 - sim.empPulseRemaining / 1.1) * 580;
        ctx.strokeStyle = `rgba(255, 179, 71, ${0.34 * sim.empStrength})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(sim.worldWidth / 2, sim.worldHeight / 2, pulseR, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = `rgba(255, 165, 64, ${0.07 * sim.empStrength})`;
        ctx.fillRect(0, 0, sim.worldWidth, sim.worldHeight);
      }

      // Draw ping ripples
      sim.pingEffects.forEach((p) => {
        const prog = p.life / p.maxLife;
        const radius = 36 + prog * 340;
        const alpha = (1 - prog) * 0.45;
        ctx.strokeStyle = p.strong
          ? `rgba(255, 208, 102, ${alpha})`
          : `rgba(74, 212, 198, ${alpha})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, radius, p.angle - 0.34, p.angle + 0.34);
        ctx.stroke();
      });

      // Subtle azimuth bearing ring around rig when active
      if (sim.started && !sim.paused && !sim.allTargetsLocked()) {
        const ringR = rig.radius + 17;
        ctx.save();
        ctx.translate(rig.x, rig.y);

        ctx.strokeStyle = input.precision
          ? 'rgba(255, 195, 92, 0.28)'
          : 'rgba(74, 212, 198, 0.2)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(0, 0, ringR, 0, Math.PI * 2);
        ctx.stroke();

        // Cardinal / 45-degree bearing ticks
        for (let t = 0; t < 8; t++) {
          const ang = (t / 8) * Math.PI * 2;
          const inner = t % 2 === 0 ? ringR - 4 : ringR - 2;
          ctx.beginPath();
          ctx.moveTo(Math.cos(ang) * inner, Math.sin(ang) * inner);
          ctx.lineTo(Math.cos(ang) * ringR, Math.sin(ang) * ringR);
          ctx.stroke();
        }

        // Bearing marker dot along sensor direction
        ctx.fillStyle = input.precision ? '#ffd166' : '#4ad4c6';
        ctx.beginPath();
        ctx.arc(Math.cos(rig.angle) * ringR, Math.sin(rig.angle) * ringR, 2.4, 0, Math.PI * 2);
        ctx.fill();

        const deg = ((Math.round((rig.angle * 180) / Math.PI) % 360) + 360) % 360;
        ctx.fillStyle = input.precision ? 'rgba(255, 216, 130, 0.78)' : 'rgba(154, 196, 224, 0.65)';
        ctx.font = '600 9px Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillText(`${String(deg).padStart(3, '0')}°`, 0, ringR + 5);

        ctx.restore();
      }

      // Draw mobile bolometer rig
      this.drawRig(ctx, sim);

      // Mouse aim reticle + guide vector when in mouse aim mode
      if (
        input.aimMode === 'mouse' &&
        input.mouseActive &&
        input.mouseWorld &&
        sim.started &&
        !sim.paused &&
        !sim.allTargetsLocked()
      ) {
        const mx = input.mouseWorld.x;
        const my = input.mouseWorld.y;
        if (mx >= 0 && mx <= sim.worldWidth && my >= 0 && my <= sim.worldHeight) {
          const reticleColor = input.precision
            ? 'rgba(255, 195, 92, 0.72)'
            : 'rgba(74, 212, 198, 0.5)';
          const rSize = input.precision ? 8 : 12;

          ctx.save();
          ctx.strokeStyle = input.precision
            ? 'rgba(255, 195, 92, 0.16)'
            : 'rgba(74, 212, 198, 0.12)';
          ctx.lineWidth = 1;
          ctx.setLineDash([4, 5]);
          ctx.beginPath();
          ctx.moveTo(rig.x + Math.cos(rig.angle) * 26, rig.y + Math.sin(rig.angle) * 26);
          ctx.lineTo(mx, my);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.strokeStyle = reticleColor;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(mx, my, rSize, 0, Math.PI * 2);
          ctx.moveTo(mx - rSize - 4, my);
          ctx.lineTo(mx - rSize + 3, my);
          ctx.moveTo(mx + rSize - 3, my);
          ctx.lineTo(mx + rSize + 4, my);
          ctx.moveTo(mx, my - rSize - 4);
          ctx.lineTo(mx, my - rSize + 3);
          ctx.moveTo(mx, my + rSize - 3);
          ctx.lineTo(mx, my + rSize + 4);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Transient hint if user clicks while off-target
      if (sim.statusHintTimer > 0 && sim.statusHint) {
        const alpha = Math.min(1, sim.statusHintTimer);
        ctx.fillStyle = `rgba(10, 15, 22, ${0.9 * alpha})`;
        ctx.strokeStyle = `rgba(255, 179, 71, ${0.6 * alpha})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(sim.worldWidth / 2 - 210, 74, 420, 32, 6);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = `rgba(255, 222, 158, ${alpha})`;
        ctx.font = '600 12px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(sim.statusHint, sim.worldWidth / 2, 90);
      }

      ctx.restore();
    }

    drawSensorCone(ctx, sim) {
      const { rig, sensor } = sim;
      const g = sensor.glow;
      const half = rig.beamHalfAngle;
      const range = rig.beamRange;

      ctx.save();
      ctx.translate(rig.x, rig.y);
      ctx.rotate(rig.angle);

      const coneGrad = ctx.createRadialGradient(0, 0, 14, 0, 0, range);
      const r = Math.round(lerp(74, 255, g));
      const gr = Math.round(lerp(212, 188, g));
      const b = Math.round(lerp(198, 82, g));
      const baseAlpha = lerp(0.18, 0.36, g);

      coneGrad.addColorStop(0, `rgba(${r}, ${gr}, ${b}, ${baseAlpha})`);
      coneGrad.addColorStop(0.55, `rgba(${r}, ${gr}, ${b}, ${baseAlpha * 0.45})`);
      coneGrad.addColorStop(1, `rgba(${r}, ${gr}, ${b}, 0)`);

      ctx.fillStyle = coneGrad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, range, -half, half);
      ctx.closePath();
      ctx.fill();

      // Core sensitivity sweet-spot lines
      ctx.strokeStyle = `rgba(${r}, ${gr}, ${b}, ${lerp(0.24, 0.58, g)})`;
      ctx.lineWidth = 1;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(range * 0.85, 0);
      ctx.stroke();
      ctx.setLineDash([]);

      // Outer cone edges
      ctx.strokeStyle = `rgba(${r}, ${gr}, ${b}, 0.28)`;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(-half) * range * 0.72, Math.sin(-half) * range * 0.72);
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(half) * range * 0.72, Math.sin(half) * range * 0.72);
      ctx.stroke();

      ctx.restore();
    }

    drawTargets(ctx, sim) {
      const { targets, lockProgress } = sim;
      const activeTarget = sim.getActiveTarget();

      for (let i = 0; i < targets.length; i++) {
        const target = targets[i];
        if (target.revealAlpha <= 0.01 && !target.locked) continue;

        const alpha = target.locked ? 1 : target.revealAlpha;
        ctx.save();
        ctx.translate(target.x, target.y);

        // Pulsing IR thermal halo
        const pulse = 1 + Math.sin(this.time * 3.5 + i) * 0.08;
        const haloGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, 56 * pulse);
        haloGrad.addColorStop(0, `rgba(255, 214, 122, ${0.8 * alpha})`);
        haloGrad.addColorStop(0.4, `rgba(255, 136, 40, ${0.38 * alpha})`);
        haloGrad.addColorStop(1, 'rgba(255, 90, 20, 0)');
        ctx.fillStyle = haloGrad;
        ctx.beginPath();
        ctx.arc(0, 0, 56 * pulse, 0, Math.PI * 2);
        ctx.fill();

        // Emitter housing
        ctx.fillStyle = `rgba(34, 24, 18, ${alpha})`;
        ctx.strokeStyle = target.locked
          ? '#58d68d'
          : `rgba(255, 190, 88, ${alpha})`;
        ctx.lineWidth = target.locked ? 2.5 : 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, target.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Glowing inner heat core
        ctx.fillStyle = `rgba(255, 228, 158, ${alpha})`;
        ctx.beginPath();
        ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
        ctx.fill();

        // Lock progress ring around the active unlocked target
        if (lockProgress > 0.02 && !target.locked && target === activeTarget) {
          ctx.strokeStyle = '#ffd166';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, target.radius + 10, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * lockProgress);
          ctx.stroke();
        }

        if (target.locked) {
          ctx.strokeStyle = 'rgba(88, 214, 141, 0.8)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.arc(0, 0, target.radius + 12, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.fillStyle = '#8ef0b4';
          ctx.font = '700 11px Consolas, monospace';
          ctx.textAlign = 'center';
          ctx.fillText(`EMITTER #0${target.id} · ${target.emitterTempK} K LOCKED`, 0, -target.radius - 18);
        }

        ctx.restore();
      }
    }

    drawRig(ctx, sim) {
      const { rig, sensor, lockProgress } = sim;

      ctx.save();
      ctx.translate(rig.x, rig.y);

      // Lock progress ring around rig as well for immediate feedback
      if (lockProgress > 0.02 && !sim.allTargetsLocked()) {
        ctx.strokeStyle = 'rgba(255, 209, 102, 0.9)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, rig.radius + 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * lockProgress);
        ctx.stroke();
      }

      ctx.rotate(rig.angle);

      // Chassis wheels
      ctx.fillStyle = '#182432';
      [
        [-14, -19],
        [10, -19],
        [-14, 13],
        [10, 13]
      ].forEach(([wx, wy]) => {
        ctx.fillRect(wx, wy, 9, 6);
      });

      // Main sensor cart body
      ctx.fillStyle = '#1e2f42';
      ctx.strokeStyle = '#6084a8';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-18, -16, 36, 32, 8);
      ctx.fill();
      ctx.stroke();

      // Bolometer collimator barrel with quartz vacuum sensor window
      ctx.fillStyle = '#273a4e';
      ctx.strokeStyle = '#8cb1d4';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(2, -9, 24, 18, 4);
      ctx.fill();
      ctx.stroke();

      // Recessed quartz tungsten-glow sensor housing inside barrel
      ctx.fillStyle = '#070d14';
      ctx.strokeStyle = 'rgba(148, 200, 238, 0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(7, -6.5, 16, 13, 3);
      ctx.fill();
      ctx.stroke();

      // Copper bridge electrode leads
      ctx.strokeStyle = 'rgba(202, 146, 84, 0.7)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(9, -5);
      ctx.lineTo(12, -5);
      ctx.moveTo(9, 5);
      ctx.lineTo(12, 5);
      ctx.stroke();

      // Multi-coil tungsten-glow micro-filament inside sensor aperture
      const fColor = tungstenColor(sensor.glow);
      if (sensor.glow > 0.12) {
        ctx.shadowColor = fColor;
        ctx.shadowBlur = 16 * sensor.glow + 3;
      }
      ctx.strokeStyle = fColor;
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(12, -5);
      ctx.lineTo(18, -3);
      ctx.lineTo(13, 0);
      ctx.lineTo(18, 3);
      ctx.lineTo(12, 5);
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Center cap
      ctx.fillStyle = '#0e1722';
      ctx.beginPath();
      ctx.arc(-4, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#4ad4c6';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.restore();
    }

    renderFilamentScope(sim) {
      const ctx = this.filamentCtx;
      const w = this.filamentCanvas.width;
      const h = this.filamentCanvas.height;
      const glow = sim.sensor.glow;

      ctx.clearRect(0, 0, w, h);

      // Dark vacuum chamber background
      ctx.fillStyle = '#05080d';
      ctx.fillRect(0, 0, w, h);

      // Subtle thermal bloom inside glass bulb
      if (glow > 0.04) {
        const bloom = ctx.createRadialGradient(w / 2, h / 2 - 4, 8, w / 2, h / 2 - 4, 125);
        bloom.addColorStop(0, `rgba(255, 224, 145, ${0.44 * glow})`);
        bloom.addColorStop(0.45, `rgba(255, 115, 29, ${0.24 * glow})`);
        bloom.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = bloom;
        ctx.fillRect(0, 0, w, h);
      }

      // Bakelite base pins & getter mirror accents
      ctx.fillStyle = '#251e1a';
      ctx.fillRect(16, h / 2 - 14, 10, 20);
      ctx.fillRect(w - 26, h / 2 - 14, 10, 20);

      // Quartz vacuum tube envelope outline
      ctx.strokeStyle = 'rgba(148, 192, 232, 0.26)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(24, 16, w - 48, h - 44, 20);
      ctx.stroke();

      // Subtle glass specular highlight along top curve
      ctx.strokeStyle = 'rgba(210, 232, 255, 0.14)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(42, 22);
      ctx.lineTo(w - 42, 22);
      ctx.stroke();

      // Mica support discs
      ctx.strokeStyle = 'rgba(120, 148, 175, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(68, 28);
      ctx.lineTo(68, h - 38);
      ctx.moveTo(w - 68, 28);
      ctx.lineTo(w - 68, h - 38);
      ctx.stroke();

      // Left and right electrode leads
      ctx.strokeStyle = '#6c8298';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(28, h / 2 - 4);
      ctx.lineTo(74, h / 2 - 4);
      ctx.moveTo(w - 28, h / 2 - 4);
      ctx.lineTo(w - 74, h / 2 - 4);
      ctx.stroke();

      // Coiled tungsten micro-filament
      const startX = 74;
      const endX = w - 74;
      const centerY = h / 2 - 4;
      const coils = 10;
      const fColor = tungstenColor(glow);

      ctx.save();
      if (glow > 0.12) {
        ctx.shadowColor = fColor;
        ctx.shadowBlur = 18 * glow + 4;
      }
      ctx.strokeStyle = fColor;
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();

      const steps = 160;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = lerp(startX, endX, t);
        const envelope = Math.sin(t * Math.PI);
        const y = centerY + Math.sin(t * Math.PI * 2 * coils) * 16 * (0.45 + 0.55 * envelope);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();

      // Filament Kelvin scale bar at bottom
      const barX = 24;
      const barY = h - 17;
      const barW = w - 48;
      const scaleGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
      scaleGrad.addColorStop(0, '#48423e');
      scaleGrad.addColorStop(0.3, '#9e2a12');
      scaleGrad.addColorStop(0.6, '#ff761c');
      scaleGrad.addColorStop(0.85, '#ffc44a');
      scaleGrad.addColorStop(1, '#fff4cc');
      ctx.fillStyle = scaleGrad;
      ctx.fillRect(barX, barY, barW, 4);

      const markerX = barX + barW * glow;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(markerX - 1.5, barY - 3, 3, 10);
    }

    renderTrace(sim) {
      const ctx = this.traceCtx;
      const w = this.traceCanvas.width;
      const h = this.traceCanvas.height;

      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#05080d';
      ctx.fillRect(0, 0, w, h);

      // Subtle oscilloscope grid
      ctx.strokeStyle = 'rgba(128, 172, 212, 0.08)';
      ctx.lineWidth = 1;
      for (let x = 0; x < w; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }

      // Lock threshold line (72%)
      const threshY = h - 8 - (h - 16) * global.BolometerGame.LOCK_SIGNAL_THRESHOLD;
      ctx.strokeStyle = 'rgba(255, 179, 71, 0.35)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(0, threshY);
      ctx.lineTo(w, threshY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Signal trace
      const hist = sim.traceHistory;
      ctx.strokeStyle = sim.sensor.smoothedSignal >= global.BolometerGame.LOCK_SIGNAL_THRESHOLD
        ? '#ffd166'
        : '#4ad4c6';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < hist.length; i++) {
        const x = (i / (hist.length - 1)) * w;
        const y = h - 8 - (h - 16) * hist[i];
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }

  global.BolometerGame = global.BolometerGame || {};
  global.BolometerGame.LabRenderer = LabRenderer;
})(window);
