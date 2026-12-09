/* ================================================================
 * FOULOSCOPIE — moteur de nuée (boids de Reynolds, 1986)
 * Partagé par murmuration.html et wallpaper.html.
 *
 * Script classique (pas de module ES) pour fonctionner aussi en file://,
 * comme dans Lively Wallpaper.
 *
 * Unités : pixels et « images à 60 Hz ». Le pas de temps `dt` vaut 1 quand
 * l'écran tourne à 60 Hz, 0,5 à 120 Hz, 2 à 30 Hz : les oiseaux gardent la
 * même vitesse à l'écran quel que soit le taux de rafraîchissement.
 * ================================================================ */
(function (global) {
  'use strict';

  const STEER = 0.09;          // force de braquage maximale par règle
  const MAX_K = 16;            // nombre maximal de voisins en mode topologique
  const MAX_RING = 8;          // portée de recherche des voisins, en cellules
  const NO_OBSTACLES = [];

  function createFlock(maxN) {
    const posX = new Float32Array(maxN), posY = new Float32Array(maxN);
    const velX = new Float32Array(maxN), velY = new Float32Array(maxN);
    const accX = new Float32Array(maxN), accY = new Float32Array(maxN);
    const domRule = new Uint8Array(maxN);    // 0 = séparation, 1 = alignement, 2 = cohésion

    // ── Grille spatiale à plat ────────────────────────────────────
    // Les indices des oiseaux sont triés par cellule dans `sorted` ;
    // la cellule c occupe sorted[cellStart[c] .. cellStart[c+1]-1].
    // Aucune allocation par image.
    const sorted = new Int32Array(maxN);
    const cellOf = new Int32Array(maxN);
    let cellStart = new Int32Array(2);
    let cols = 1, rows = 1, cs = 100;

    function buildGrid(n, W, H, cellSize) {
      cs = cellSize;
      cols = Math.max(1, Math.ceil(W / cs) + 1);
      rows = Math.max(1, Math.ceil(H / cs) + 1);
      const nc = cols * rows;
      if (cellStart.length < nc + 1) cellStart = new Int32Array(nc + 1);
      else cellStart.fill(0, 0, nc + 1);

      for (let i = 0; i < n; i++) {
        let cx = Math.floor(posX[i] / cs), cy = Math.floor(posY[i] / cs);
        cx = cx < 0 ? 0 : cx >= cols ? cols - 1 : cx;
        cy = cy < 0 ? 0 : cy >= rows ? rows - 1 : cy;
        const c = cy * cols + cx;
        cellOf[i] = c;
        cellStart[c]++;
      }
      let sum = 0;
      for (let c = 0; c < nc; c++) { sum += cellStart[c]; cellStart[c] = sum; }   // fin de c
      cellStart[nc] = n;
      for (let i = 0; i < n; i++) sorted[--cellStart[cellOf[i]]] = i;             // début de c
    }

    // ── k plus proches voisins de l'oiseau i (mode topologique) ────
    // Recherche par anneaux de cellules autour de l'oiseau : on s'arrête dès
    // que le k-ième voisin trouvé est plus proche que tout ce qui reste à
    // explorer. Résultat trié du plus proche au plus lointain dans knnJ / knnD.
    const knnJ = new Int32Array(MAX_K);
    const knnD = new Float32Array(MAX_K);      // distances au carré
    let gridN = 0;                             // nombre d'oiseaux dans la grille

    function knn(i, k) {
      const px = posX[i], py = posY[i];
      let cx0 = Math.floor(px / cs), cy0 = Math.floor(py / cs);
      cx0 = cx0 < 0 ? 0 : cx0 >= cols ? cols - 1 : cx0;
      cy0 = cy0 < 0 ? 0 : cy0 >= rows ? rows - 1 : cy0;
      let cnt = 0;

      for (let ring = 0; ring <= MAX_RING; ring++) {
        // Tout ce qui est hors des anneaux déjà vus est à plus de ring × cs
        if (cnt === k && ring > 0) {
          const reach = (ring - 1) * cs;
          if (knnD[k - 1] <= reach * reach) break;
        }
        const yA = cy0 - ring, yB = cy0 + ring, xA = cx0 - ring, xB = cx0 + ring;
        for (let cy = yA; cy <= yB; cy++) {
          if (cy < 0 || cy >= rows) continue;
          const edgeRow = cy === yA || cy === yB;
          const stepX = edgeRow || ring === 0 ? 1 : 2 * ring;   // bord de l'anneau seulement
          for (let cx = xA; cx <= xB; cx += stepX) {
            if (cx < 0 || cx >= cols) continue;
            const c = cy * cols + cx;
            for (let q = cellStart[c], end = cellStart[c + 1]; q < end; q++) {
              const j = sorted[q];
              if (j === i) continue;
              const dx = posX[j] - px, dy = posY[j] - py;
              const d2 = dx * dx + dy * dy;
              if (cnt === k && d2 >= knnD[k - 1]) continue;
              // Insertion triée
              let m = cnt < k ? cnt++ : k - 1;
              while (m > 0 && knnD[m - 1] > d2) { knnD[m] = knnD[m - 1]; knnJ[m] = knnJ[m - 1]; m--; }
              knnD[m] = d2; knnJ[m] = j;
            }
          }
        }
      }
      return cnt;
    }

    // Voisins topologiques de l'oiseau i, pour l'affichage (grille du dernier pas)
    function nearest(i, k, out) {
      if (i < 0 || i >= gridN) return 0;
      const cnt = knn(i, Math.min(k, MAX_K, out.length));
      for (let m = 0; m < cnt; m++) out[m] = knnJ[m];
      return cnt;
    }

    // ── Oiseau i placé au hasard dans la zone W × H ───────────────
    function spawn(i, W, H) {
      posX[i] = Math.random() * W;
      posY[i] = Math.random() * H;
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.5 + Math.random() * 1.5;
      velX[i] = Math.cos(angle) * speed;
      velY[i] = Math.sin(angle) * speed;
      accX[i] = 0; accY[i] = 0;
      domRule[i] = 2;
    }

    /* ── Un pas de simulation pour les n premiers oiseaux ──────────
     * p   : { sepOn, aliOn, cohOn, sepR, aliR, cohR, sepW, aliW, cohW, speed,
     *         topoK }   0 ou absent = voisinage par distance (rayons) ;
     *                   k > 0 = voisinage topologique : alignement et cohésion
     *                   portent sur les k plus proches voisins, quelle que soit
     *                   leur distance (Ballerini et al., 2008). La séparation
     *                   reste une affaire de distance.
     * env : { W, H,                    taille de la zone
     *         walls,                   true = bords répulsifs, false = traversée
     *         obstacles,               [{ x, y, r }]
     *         pred,                    { x, y } prédateur : fuite + vortex défensif
     *         vortexDir,               +1 ou -1, sens du vortex
     *         repel }                  { x, y, r, strength } répulsion douce (souris)
     * dt  : pas de temps en images à 60 Hz
     */
    function step(n, p, env, dt) {
      const W = env.W, H = env.H;
      const sepOn = !!p.sepOn, aliOn = !!p.aliOn, cohOn = !!p.cohOn;
      const topoK = Math.max(0, Math.min(MAX_K, p.topoK | 0));
      // En mode topologique, seule la séparation dépend d'un rayon
      const maxR = topoK > 0
        ? (sepOn ? p.sepR : 0)
        : Math.max(sepOn ? p.sepR : 0, aliOn ? p.aliR : 0, cohOn ? p.cohR : 0);
      buildGrid(n, W, H, Math.max(maxR, 40));
      gridN = n;

      const sepR2 = p.sepR * p.sepR, aliR2 = p.aliR * p.aliR, cohR2 = p.cohR * p.cohR;
      const sepW = p.sepW, aliW = p.aliW, cohW = p.cohW;
      const speed = p.speed, f = STEER, fC = STEER * 0.6;
      const obstacles = env.obstacles || NO_OBSTACLES;
      const walls = !!env.walls;
      const margin = Math.min(W, H) * 0.18, wallF = speed * 0.13;
      const repel = env.repel || null;

      // Prédateur : centre de la nuée et distance du prédateur à ce centre
      const pred = env.pred || null;
      const vortexDir = env.vortexDir || 1;
      let flockCX = 0, flockCY = 0, predDist = Infinity;
      if (pred && n > 0) {
        for (let i = 0; i < n; i++) { flockCX += posX[i]; flockCY += posY[i]; }
        flockCX /= n; flockCY /= n;
        predDist = Math.sqrt((pred.x - flockCX) * (pred.x - flockCX) + (pred.y - flockCY) * (pred.y - flockCY));
      }

      for (let i = 0; i < n; i++) {
        const px = posX[i], py = posY[i];
        const vx = velX[i], vy = velY[i];

        let sepX = 0, sepY = 0, sepCnt = 0;
        let aliX = 0, aliY = 0, aliCnt = 0;
        let cohX = 0, cohY = 0, cohCnt = 0;

        // Voisins : seulement les cellules couvertes par le plus grand rayon
        let x0 = Math.floor((px - maxR) / cs), x1 = Math.floor((px + maxR) / cs);
        let y0 = Math.floor((py - maxR) / cs), y1 = Math.floor((py + maxR) / cs);
        if (x0 < 0) x0 = 0; if (x1 >= cols) x1 = cols - 1;
        if (y0 < 0) y0 = 0; if (y1 >= rows) y1 = rows - 1;

        for (let cy = y0; cy <= y1; cy++) {
          const row = cy * cols;
          for (let cx = x0; cx <= x1; cx++) {
            const c = row + cx;
            for (let k = cellStart[c], end = cellStart[c + 1]; k < end; k++) {
              const j = sorted[k];
              if (j === i) continue;
              const dx = posX[j] - px, dy = posY[j] - py;
              const d2 = dx * dx + dy * dy;
              if (sepOn && d2 > 0.01 && d2 < sepR2) { sepX -= dx / d2; sepY -= dy / d2; sepCnt++; }
              if (topoK > 0) continue;
              if (aliOn && d2 < aliR2) { aliX += velX[j]; aliY += velY[j]; aliCnt++; }
              if (cohOn && d2 < cohR2) { cohX += posX[j]; cohY += posY[j]; cohCnt++; }
            }
          }
        }

        if (topoK > 0 && (aliOn || cohOn)) {
          const cnt = knn(i, topoK);
          for (let m = 0; m < cnt; m++) {
            const j = knnJ[m];
            aliX += velX[j]; aliY += velY[j];
            cohX += posX[j]; cohY += posY[j];
          }
          if (aliOn) aliCnt = cnt;
          if (cohOn) cohCnt = cnt;
        }

        // Chaque règle donne une direction voulue, convertie en force de braquage plafonnée
        let sepFx = 0, sepFy = 0;
        if (sepCnt > 0) {
          const m = Math.sqrt(sepX * sepX + sepY * sepY);
          if (m > 0.0001) {
            let sx = sepX / m * speed - vx, sy = sepY / m * speed - vy;
            const sl = Math.sqrt(sx * sx + sy * sy);
            if (sl > f) { const r = f / sl; sx *= r; sy *= r; }
            sepFx = sx * sepW; sepFy = sy * sepW;
          }
        }

        let aliFx = 0, aliFy = 0;
        if (aliCnt > 0) {
          const m = Math.sqrt(aliX * aliX + aliY * aliY);
          if (m > 0.0001) {
            let sx = aliX / m * speed - vx, sy = aliY / m * speed - vy;
            const sl = Math.sqrt(sx * sx + sy * sy);
            if (sl > f) { const r = f / sl; sx *= r; sy *= r; }
            aliFx = sx * aliW; aliFy = sy * aliW;
          }
        }

        let cohFx = 0, cohFy = 0;
        if (cohCnt > 0) {
          const mx = cohX / cohCnt - px, my = cohY / cohCnt - py;
          const m = Math.sqrt(mx * mx + my * my);
          if (m > 0.0001) {
            let sx = mx / m * speed - vx, sy = my / m * speed - vy;
            const sl = Math.sqrt(sx * sx + sy * sy);
            if (sl > fC) { const r = fC / sl; sx *= r; sy *= r; }
            cohFx = sx * cohW; cohFy = sy * cohW;
          }
        }

        let ax = sepFx + aliFx + cohFx, ay = sepFy + aliFy + cohFy;

        // Règle dominante (pour la coloration)
        const sm = sepFx * sepFx + sepFy * sepFy;
        const am = aliFx * aliFx + aliFy * aliFy;
        const cm = cohFx * cohFx + cohFy * cohFy;
        if      (sm > am && sm > cm && sm > 2.5e-7) domRule[i] = 0;
        else if (am > cm && am > 2.5e-7)            domRule[i] = 1;
        else if (cm > 2.5e-7)                       domRule[i] = 2;

        // Obstacles
        for (let o = 0; o < obstacles.length; o++) {
          const obs = obstacles[o];
          const dx = px - obs.x, dy = py - obs.y;
          const d = Math.sqrt(dx * dx + dy * dy);
          const buf = obs.r + 40;
          if (d < buf && d > 0) {
            let fx = dx / d * speed - vx, fy = dy / d * speed - vy;
            const fl = Math.sqrt(fx * fx + fy * fy);
            const maxPush = f * 4;
            if (fl > maxPush) { const r = maxPush / fl; fx *= r; fy *= r; }
            const fac = 1 - d / buf;
            ax += fx * fac; ay += fy * fac;
          }
        }

        // Prédateur : fuite directe, puis vortex défensif autour du centre de la nuée
        if (pred) {
          const dpx = px - pred.x, dpy = py - pred.y;
          const d = Math.sqrt(dpx * dpx + dpy * dpy);
          if (d < 160 && d > 0.01) {
            const fm = speed / d;
            let fx = dpx * fm - vx, fy = dpy * fm - vy;
            const fl = Math.sqrt(fx * fx + fy * fy);
            const maxFlee = f * 6;
            if (fl > maxFlee) { const r = maxFlee / fl; fx *= r; fy *= r; }
            ax += fx; ay += fy;
          }
          if (predDist < 280) {
            const toCX = flockCX - px, toCY = flockCY - py;
            const tanX = -toCY * vortexDir, tanY = toCX * vortexDir;
            const tm = Math.sqrt(tanX * tanX + tanY * tanY);
            if (tm > 0.0001) {
              let vfx = tanX / tm * speed - vx, vfy = tanY / tm * speed - vy;
              const vfl = Math.sqrt(vfx * vfx + vfy * vfy);
              const maxV = f * 1.8;
              if (vfl > maxV) { const r = maxV / vfl; vfx *= r; vfy *= r; }
              const strength = (1 - predDist / 280) * 1.4;
              ax += vfx * strength; ay += vfy * strength;
            }
          }
        }

        // Répulsion douce autour d'un point (curseur du fond d'écran)
        if (repel) {
          const dpx = px - repel.x, dpy = py - repel.y;
          const d2 = dpx * dpx + dpy * dpy;
          if (d2 < repel.r * repel.r && d2 > 0.01) {
            const d = Math.sqrt(d2);
            const str = speed * repel.strength * (1 - d / repel.r);
            ax += dpx / d * str; ay += dpy / d * str;
          }
        }

        // Bords répulsifs : marge large, montée quadratique, pas de rebond
        if (walls) {
          if (px < margin)     { const t = 1 - px / margin;       ax += wallF * t * t; }
          if (px > W - margin) { const t = 1 - (W - px) / margin; ax -= wallF * t * t; }
          if (py < margin)     { const t = 1 - py / margin;       ay += wallF * t * t; }
          if (py > H - margin) { const t = 1 - (H - py) / margin; ay -= wallF * t * t; }
        }

        accX[i] = ax; accY[i] = ay;
      }

      // Intégration
      for (let i = 0; i < n; i++) {
        let vx = velX[i] + accX[i] * dt, vy = velY[i] + accY[i] * dt;
        const vm = Math.sqrt(vx * vx + vy * vy);
        if (vm > speed) { const r = speed / vm; vx *= r; vy *= r; }
        let x = posX[i] + vx * dt, y = posY[i] + vy * dt;

        // Un oiseau entré dans un obstacle est repoussé à sa surface
        for (let o = 0; o < obstacles.length; o++) {
          const obs = obstacles[o];
          const dx = x - obs.x, dy = y - obs.y;
          const d = Math.sqrt(dx * dx + dy * dy);
          if (d < obs.r + 4 && d > 0) {
            const push = obs.r + 5;
            x = obs.x + dx / d * push;
            y = obs.y + dy / d * push;
          }
        }

        if (walls) {
          // Maintien dans la zone, sans rebond : la force de bord gère la direction
          if (x < 0) x = 0; else if (x > W) x = W;
          if (y < 0) y = 0; else if (y > H) y = H;
        } else {
          // Traversée : sort d'un côté, rentre de l'autre
          const pad = 12;
          if (x > W + pad) x = -pad; else if (x < -pad) x = W + pad;
          if (y > H + pad) y = -pad; else if (y < -pad) y = H + pad;
        }

        velX[i] = vx; velY[i] = vy;
        posX[i] = x;  posY[i] = y;
      }
    }

    // Polarisation de Vicsek : 0 = désordre total, 1 = vol parfaitement aligné
    function polarization(n) {
      if (n === 0) return 0;
      let sx = 0, sy = 0;
      for (let i = 0; i < n; i++) {
        const m = Math.sqrt(velX[i] * velX[i] + velY[i] * velY[i]);
        if (m > 0.001) { sx += velX[i] / m; sy += velY[i] / m; }
      }
      return Math.sqrt(sx * sx + sy * sy) / n;
    }

    return { maxN, posX, posY, velX, velY, domRule, spawn, step, polarization, nearest };
  }

  global.FouloscopieBoids = {
    createFlock,
    // Réglage « Défaut » : valeurs de Reynolds équilibrées
    DEFAULTS: {
      sepOn: true, aliOn: true, cohOn: true,
      sepR: 30,  sepW: 1.5,
      aliR: 60,  aliW: 1.0,
      cohR: 100, cohW: 1.0,
      speed: 3.0,
      topoK: 0,
    },
    MAX_K,
  };
})(window);
