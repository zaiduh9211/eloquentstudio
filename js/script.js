/* ==========================================================================
   Eloquent Studio – scripts
   1. Helpers   2. Social links   3. Page routing   4. Home splats
   5. Forms   6. Scroll reveal   7. Cookie notice   8. Games
   ========================================================================== */

/* 1. Helpers --------------------------------------------------------------- */
const $ = (id) => document.getElementById(id);
const random = (max) => Math.random() * max;

const COLORS = ['#ee1c2e', '#f7c313', '#2f4bff', '#2ec34a', '#9b2fd0'];
const randomColor = () => COLORS[Math.floor(random(COLORS.length))];

/* 2. Social links ---------------------------------------------------------- */
/* EDIT YOUR LINKS HERE: [label, link, icon drawing] */
const SOCIAL_LINKS = [
  ['Email', 'mailto:eloquentstudio.games@gmail.com',
    '<path d="M3 6h18v12H3zM3 7l9 7 9-7"/>'],
  ['Instagram', 'https://instagram.com/eloquent.studio',
    '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".8"/>'],
  ['YouTube', 'https://youtube.com/@EloquentStudio',
    '<rect x="2" y="5" width="20" height="14" rx="4"/><path d="M10 9l5 3-5 3z"/>'],
  ['WhatsApp', 'https://wa.me/923333941392',
    '<path d="M4 20l1.3-4A8 8 0 1 1 8.2 18.8z"/><path d="M9 9c0 3 3 6 6 6l1-2-2-1-1 .8-2-2 .8-1-1-2z"/>'],
];

function renderSocialLinks() {
  document.querySelectorAll('.soc').forEach((container) => {
    const showLabels = container.classList.contains('lbl');

    container.innerHTML = SOCIAL_LINKS.map(([name, href, icon]) => {
      const isMail = href.startsWith('mailto:');
      const target = isMail ? '' : 'target="_blank" rel="noopener"';
      const label = showLabels ? `<span>${name}</span>` : '';

      return `<a href="${href}" ${target} aria-label="${name}">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor"
             stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icon}</svg>
        ${label}
      </a>`;
    }).join('');
  });
}

/* 3. Page routing (uses the URL hash, e.g. #about) ------------------------- */
const PAGES = ['home', 'about', 'journal', 'privacy', 'terms', 'prototypes', 'contact', 'join'];
let stopGames = () => {};   // replaced in section 8

function showPage() {
  let page = location.hash.slice(1);
  if (!PAGES.includes(page)) page = 'home';

  PAGES.forEach((id) => $(id).classList.toggle('show', id === page));
  document.querySelectorAll('nav a').forEach((link) => {
    link.classList.toggle('on', link.hash === '#' + page);
  });

  if (page !== 'prototypes') stopGames();
  window.scrollTo(0, 0);
}

/* 4. Home page: click to leave a paint splat ------------------------------- */
function setupSplats() {
  const home = $('home');
  const SPLAT_LIFETIME_MS = 5000;   // splats fade out (see style.css) and are removed after 5 seconds

  home.addEventListener('click', (event) => {
    if (event.target.closest('a')) return;

    const box = home.getBoundingClientRect();
    const size = 40 + random(90);
    const splat = document.createElement('span');

    splat.className = 'sp';
    splat.style.cssText = `
      left: ${event.clientX - box.left}px;
      top: ${event.clientY - box.top}px;
      width: ${size}px;
      height: ${size}px;
      background: ${randomColor()};`;
    home.appendChild(splat);

    setTimeout(() => splat.remove(), SPLAT_LIFETIME_MS);
  });
}

/* 5. Forms (front-end only: shows a message, does not send data yet) ------- */
function setupForms() {
  document.querySelectorAll('form').forEach((form) => {
    if (form.dataset.backend) return;

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }
      form.style.display = 'none';
      $(form.dataset.ok).style.display = 'block';
    });
  });
}

/* 6. Scroll reveal --------------------------------------------------------- */
function setupReveal() {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('in');
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.12 });

  document.querySelectorAll('.row, .cols > div, article, .game').forEach((el) => {
    el.classList.add('rv');
    observer.observe(el);
  });
}

/* 7. Cookie notice --------------------------------------------------------- */
function setupCookieNotice() {
  let accepted = null;
  try { accepted = localStorage.getItem('ck'); } catch (e) { /* storage blocked */ }
  if (accepted) return;

  const banner = document.createElement('div');
  banner.className = 'ck';
  banner.setAttribute('role', 'dialog');
  banner.setAttribute('aria-label', 'Cookie notice');
  banner.innerHTML = `
    <p>We use cookies to run this site and to show ads. See our <a href="#privacy">Privacy Policy</a>.</p>
    <button class="btn">Accept</button>`;

  banner.querySelector('button').onclick = () => {
    try { localStorage.setItem('ck', '1'); } catch (e) { /* storage blocked */ }
    banner.remove();
  };
  document.body.appendChild(banner);
}

/* 8. Games ----------------------------------------------------------------- */
/* Convert a pointer event into canvas coordinates (canvas is scaled by CSS) */
function canvasPoint(canvas, event) {
  const box = canvas.getBoundingClientRect();
  return [
    (event.clientX - box.left) * canvas.width / box.width,
    (event.clientY - box.top) * canvas.height / box.height,
  ];
}

/* Game 1: Splat Rush – click the blobs before they fade ------------------- */
function setupSplatRush() {
  const canvas = $('g1');
  const ctx = canvas.getContext('2d');
  const ROUND_SECONDS = 30;
  const BLOB_LIFETIME = 1.6;   // seconds
  const SPAWN_EVERY = 0.5;     // seconds

  let blobs = [], stains = [];
  let score = 0, timeLeft = 0, spawnTimer = 0, lastFrame = 0;
  let running = false;

  const radius = (blob) => 8 + 34 * Math.sin(Math.PI * blob.age / BLOB_LIFETIME);

  function drawCircle(x, y, r, color, alpha = 1) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  function draw() {
    ctx.fillStyle = '#111';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    stains.forEach((s) => drawCircle(s.x, s.y, s.r, s.color, 0.35));
    blobs.forEach((b) => drawCircle(b.x, b.y, radius(b), b.color));
  }

  function endRound() {
    running = false;
    $('g1b').textContent = 'Play again';
    ctx.fillStyle = '#fff';
    ctx.font = '300 44px Dosis';
    ctx.textAlign = 'center';
    ctx.fillText('Final score: ' + score, canvas.width / 2, canvas.height / 2);
  }

  function loop(now) {
    if (!running) return;
    const delta = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    timeLeft -= delta;
    spawnTimer -= delta;

    if (spawnTimer <= 0) {
      spawnTimer = SPAWN_EVERY;
      blobs.push({ x: 50 + random(540), y: 50 + random(300), age: 0, color: randomColor() });
    }
    blobs.forEach((b) => { b.age += delta; });
    blobs = blobs.filter((b) => b.age < BLOB_LIFETIME);

    draw();
    $('g1t').textContent = Math.max(0, Math.ceil(timeLeft));

    if (timeLeft <= 0) endRound();
    else requestAnimationFrame(loop);
  }

  $('g1b').onclick = () => {
    blobs = []; stains = [];
    score = 0; timeLeft = ROUND_SECONDS; spawnTimer = 0;
    $('g1s').textContent = 0;
    $('g1b').textContent = 'Restart';
    running = true;
    lastFrame = performance.now();
    requestAnimationFrame(loop);
  };

  canvas.addEventListener('pointerdown', (event) => {
    if (!running) return;
    const [px, py] = canvasPoint(canvas, event);

    for (let i = blobs.length - 1; i >= 0; i--) {
      const blob = blobs[i];
      const r = radius(blob);
      if (Math.hypot(blob.x - px, blob.y - py) <= r + 6) {
        score += Math.max(1, Math.round(r / 8));
        stains.push({ x: blob.x, y: blob.y, r: r * 1.6, color: blob.color });
        blobs.splice(i, 1);
        $('g1s').textContent = score;
        break;
      }
    }
  });

  draw();
  return () => { running = false; };   // stop function
}

/* Game 2: Ink Dodge – catch coloured drops, avoid white ink --------------- */
function setupInkDodge() {
  const canvas = $('g2');
  const ctx = canvas.getContext('2d');
  const FRAME_Y = 366, FRAME_HALF_WIDTH = 30, MOVE_SPEED = 380;

  let frameX = canvas.width / 2;
  let drops = [];
  let score = 0, spawnTimer = 0, lastFrame = 0;
  let running = false;
  const keys = {};

  function draw() {
    ctx.fillStyle = '#111';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    drops.forEach((d) => {
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
    });

    // The player's frame (an open bracket, like the logo)
    ctx.strokeStyle = '#d9c3e6';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(frameX + FRAME_HALF_WIDTH, FRAME_Y);
    ctx.lineTo(frameX + FRAME_HALF_WIDTH, FRAME_Y + 30);
    ctx.lineTo(frameX - FRAME_HALF_WIDTH, FRAME_Y + 30);
    ctx.lineTo(frameX - FRAME_HALF_WIDTH, FRAME_Y);
    ctx.stroke();
  }

  function spawnDrop() {
    const isInk = Math.random() < 0.4;
    drops.push({
      x: 20 + random(600),
      y: -10,
      r: 11,
      speed: 150 + random(100) + score * 3,
      isInk,
      color: isInk ? '#fff' : randomColor(),
    });
  }

  function loop(now) {
    if (!running) return;
    const delta = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    spawnTimer -= delta;

    if (keys.ArrowLeft)  frameX -= MOVE_SPEED * delta;
    if (keys.ArrowRight) frameX += MOVE_SPEED * delta;
    frameX = Math.max(30, Math.min(canvas.width - 30, frameX));

    if (spawnTimer <= 0) {
      spawnTimer = Math.max(0.22, 0.6 - score / 80);
      spawnDrop();
    }

    drops.forEach((drop) => {
      drop.y += drop.speed * delta;
      const caught = drop.y > FRAME_Y - 10 && drop.y < canvas.height &&
                     Math.abs(drop.x - frameX) < FRAME_HALF_WIDTH + 4;
      if (!caught) return;

      drop.hit = true;
      if (drop.isInk) {
        running = false;
        $('g2m').textContent = 'Splashed! Press Play again.';
        $('g2b').textContent = 'Play again';
      } else {
        score++;
        $('g2s').textContent = score;
      }
    });

    drops = drops.filter((d) => !d.hit && d.y < 420);
    draw();
    if (running) requestAnimationFrame(loop);
  }

  $('g2b').onclick = () => {
    drops = []; score = 0; spawnTimer = 0;
    $('g2s').textContent = 0;
    $('g2m').textContent = '';
    $('g2b').textContent = 'Restart';
    running = true;
    lastFrame = performance.now();
    requestAnimationFrame(loop);
  };

  canvas.addEventListener('pointermove', (e) => { frameX = canvasPoint(canvas, e)[0]; });
  canvas.addEventListener('pointerdown', (e) => { frameX = canvasPoint(canvas, e)[0]; });

  addEventListener('keydown', (e) => {
    if (e.key.startsWith('Arrow') && running) {
      keys[e.key] = true;
      e.preventDefault();
    }
  });
  addEventListener('keyup', (e) => { keys[e.key] = false; });

  draw();
  return () => { running = false; };   // stop function
}

/* Unity WebGL games -------------------------------------------------------- */
/* EDIT YOUR UNITY GAMES HERE
   url: link to your hosted WebGL build (the page that runs the game, e.g. an
        itch.io embed link or https://yourdomain.com/games/game-one/index.html).
   Leave url as '' to show a "Coming soon" frame.
   Copy a line to add more games. */
const UNITY_GAMES = [
  { title: 'Gravizone', description: 'A prototype of our underdevelopment project in which you can control gravity', url: 'https://gravizone.vercel.app' },
  { title: 'Flappy bird', description: 'A Remake of flappy bird.', url: 'https://esflappybird.netlify.app' },
  { title: 'Numbermerging', description: 'Merging numbers to discover more about math.', url: 'https://esnumbermerging.netlify.app' },
  { title: 'Ballventure', description: 'An arcade game ob the ball.', url: 'https://esballrun.netlify.app' },
];

/* Builds one frame per game. The game only loads when the visitor presses Play.
   Returns a list of "unload" functions so games stop when leaving the page. */
function setupUnityGames() {
  const list = $('unity-games');

  return UNITY_GAMES.map((game) => {
    const hasLink = Boolean(game.url);
    const card = document.createElement('div');
    card.className = 'game';
    card.innerHTML = `
      <h3>${game.title}</h3>
      <p class="muted">${game.description}</p>
      <div class="unity-frame">
        <p class="unity-placeholder">${hasLink ? 'Press Play to load this game.' : 'Coming soon.'}</p>
      </div>
      <div class="bar">
        <button class="btn" data-play ${hasLink ? '' : 'disabled'}>Play</button>
        <button class="btn alt" data-fullscreen disabled>Fullscreen</button>
      </div>`;
    list.appendChild(card);

    const frame = card.querySelector('.unity-frame');
    const playButton = card.querySelector('[data-play]');
    const fullscreenButton = card.querySelector('[data-fullscreen]');
    const placeholder = frame.innerHTML;

    playButton.onclick = () => {
      const iframe = document.createElement('iframe');
      iframe.src = game.url;
      iframe.title = game.title;
      iframe.allow = 'fullscreen; autoplay; gamepad; clipboard-write';
      iframe.allowFullscreen = true;

      frame.innerHTML = '';
      frame.appendChild(iframe);
      playButton.disabled = true;
      fullscreenButton.disabled = false;
    };

    fullscreenButton.onclick = () => {
      const iframe = frame.querySelector('iframe');
      if (iframe && iframe.requestFullscreen) iframe.requestFullscreen();
    };

    // Unload the game (stops its sound and processing) when leaving the page
    return () => {
      if (!frame.querySelector('iframe')) return;
      frame.innerHTML = placeholder;
      playButton.disabled = !hasLink;
      fullscreenButton.disabled = true;
    };
  });
}

/* Start everything -------------------------------------------------------- */
const unloadUnityGames = setupUnityGames();   // before setupReveal so frames animate in

renderSocialLinks();
setupSplats();
setupForms();
setupReveal();
setupCookieNotice();

const stopFunctions = [setupSplatRush(), setupInkDodge(), ...unloadUnityGames];
stopGames = () => stopFunctions.forEach((stop) => stop());

addEventListener('hashchange', showPage);
showPage();
