/**
 * 11-tier Fruit Evolution chain with glossy vector rendering + User's Boss Face at 6th tier!
 */
const bossImg = new Image();
bossImg.src = 'assets/boss-face.jpg';

window.FRUITS = [
  { id: 0,  name: 'Cherry',     emoji: '🍒', radius: 15,  score: 1,   fill: '#e11d48', light: '#fb7185', dark: '#9f1239', stem: true },
  { id: 1,  name: 'Strawberry', emoji: '🍓', radius: 20,  score: 3,   fill: '#f43f5e', light: '#fda4af', dark: '#be123c', dots: '#ffe4e6', leaf: true },
  { id: 2,  name: 'Grape',      emoji: '🍇', radius: 26,  score: 6,   fill: '#8b5cf6', light: '#c4b5fd', dark: '#5b21b6', leaf: true },
  { id: 3,  name: 'Tangerine',  emoji: '🍊', radius: 32,  score: 10,  fill: '#f97316', light: '#fdba74', dark: '#c2410c', leaf: true },
  { id: 4,  name: 'Lemon',      emoji: '🍋', radius: 38,  score: 15,  fill: '#eab308', light: '#fef08a', dark: '#a16207', leaf: false },
  { id: 5,  name: 'Boss King',  emoji: '👑', radius: 46,  score: 25,  fill: '#facc15', light: '#fef08a', dark: '#a16207', isPhoto: true, imgSrc: 'assets/boss-face.jpg' },
  { id: 6,  name: 'Pear',       emoji: '🍐', radius: 52,  score: 32,  fill: '#84cc16', light: '#d9f99d', dark: '#4d7c0f', stem: true },
  { id: 7,  name: 'Peach',      emoji: '🍑', radius: 58,  score: 40,  fill: '#fb923c', light: '#fed7aa', dark: '#ea580c', blush: true, leaf: true },
  { id: 8,  name: 'Pineapple',  emoji: '🍍', radius: 66,  score: 50,  fill: '#f59e0b', light: '#fde68a', dark: '#b45309', crown: true, grid: true },
  { id: 9,  name: 'Melon',      emoji: '🍈', radius: 75,  score: 65,  fill: '#4ade80', light: '#bbf7d0', dark: '#15803d', stripes: '#86efac' },
  { id: 10, name: 'Watermelon', emoji: '🍉', radius: 86,  score: 120, fill: '#16a34a', light: '#4ade80', dark: '#14532d', stripes: '#052e16' }
];

window.drawFruitGraphic = function (ctx, x, y, level, angle = 0, scale = 1) {
  const f = window.FRUITS[level];
  if (!f) return;
  const r = f.radius * scale;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // Special 6th-tier User Photo Fruit (Loki Gold-Emerald Aura!)
  if (f.isPhoto) {
    // Outer emerald-gold glow
    ctx.save();
    ctx.shadowColor = '#facc15';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = '#064e3b';
    ctx.fill();
    ctx.restore();

    // Circular clipped portrait (centered on face)
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r - 2.5, 0, Math.PI * 2);
    ctx.clip();
    if (bossImg.complete && bossImg.naturalWidth > 0) {
      const iw = bossImg.naturalWidth;
      const ih = bossImg.naturalHeight;
      const cropSize = Math.min(iw, ih) * 0.88;
      const sx = (iw - cropSize) / 2;
      const sy = Math.max(0, (ih - cropSize) * 0.25);
      ctx.drawImage(bossImg, sx, sy, cropSize, cropSize, -r, -r, r * 2, r * 2);
    } else {
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-r, -r, r * 2, r * 2);
    }
    ctx.restore();

    // Metallic Gold Rim
    ctx.beginPath();
    ctx.arc(0, 0, r - 1.5, 0, Math.PI * 2);
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#facc15';
    ctx.stroke();

    // Inner Emerald Accent Ring
    ctx.beginPath();
    ctx.arc(0, 0, r - 4.5, 0, Math.PI * 2);
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.75)';
    ctx.stroke();

    ctx.restore();
    return;
  }

  // Standard glossy fruit body
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, r);
  grad.addColorStop(0, f.light);
  grad.addColorStop(0.55, f.fill);
  grad.addColorStop(1, f.dark);
  ctx.fillStyle = grad;
  ctx.fill();

  if (f.stripes) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.strokeStyle = f.stripes;
    ctx.lineWidth = Math.max(2, r * 0.09);
    ctx.globalAlpha = 0.45;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.arc(i * r * 0.55, 0, r * 0.85, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (f.grid) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.strokeStyle = 'rgba(146, 64, 14, 0.25)';
    ctx.lineWidth = 1.5;
    const step = r * 0.36;
    for (let i = -r * 2; i <= r * 2; i += step) {
      ctx.beginPath();
      ctx.moveTo(i, -r);
      ctx.lineTo(i + r, r);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(i, -r);
      ctx.lineTo(i - r, r);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (f.dots) {
    ctx.fillStyle = f.dots;
    ctx.globalAlpha = 0.7;
    const pts = [[-0.4, -0.25], [0.4, -0.25], [-0.5, 0.2], [0.5, 0.2], [0, 0.55], [-0.25, 0.5], [0.25, 0.5]];
    for (const [px, py] of pts) {
      ctx.beginPath();
      ctx.arc(px * r, py * r, Math.max(1.2, r * 0.06), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Specular highlight
  ctx.beginPath();
  ctx.ellipse(-r * 0.32, -r * 0.34, r * 0.24, r * 0.13, -Math.PI / 4, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.fill();

  // Crisp gold-tinted dark outline
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.lineWidth = Math.max(1.5, r * 0.055);
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.38)';
  ctx.stroke();

  if (f.stem) {
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.85);
    ctx.quadraticCurveTo(r * 0.08, -r * 1.15, r * 0.18, -r * 1.12);
    ctx.strokeStyle = '#6b3e26';
    ctx.lineWidth = Math.max(2, r * 0.08);
    ctx.lineCap = 'round';
    ctx.stroke();
  }
  if (f.leaf) {
    ctx.beginPath();
    ctx.ellipse(r * 0.22, -r * 0.92, r * 0.22, r * 0.11, -0.45, 0, Math.PI * 2);
    ctx.fillStyle = '#10b981';
    ctx.fill();
  }
  if (f.crown) {
    ctx.fillStyle = '#10b981';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(i * r * 0.18, -r * 0.85);
      ctx.lineTo(i * r * 0.28, -r * 1.18);
      ctx.lineTo(i * r * 0.18 + r * 0.14, -r * 0.85);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Cute Face
  const eyeOffset = r * 0.26;
  const eyeY = -r * 0.04;
  const eyeR = Math.max(1.8, r * 0.085);

  ctx.fillStyle = '#291206';
  ctx.beginPath();
  ctx.arc(-eyeOffset, eyeY, eyeR, 0, Math.PI * 2);
  ctx.arc(eyeOffset, eyeY, eyeR, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-eyeOffset - eyeR * 0.25, eyeY - eyeR * 0.25, eyeR * 0.35, 0, Math.PI * 2);
  ctx.arc(eyeOffset - eyeR * 0.25, eyeY - eyeR * 0.25, eyeR * 0.35, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 99, 132, 0.38)';
  ctx.beginPath();
  ctx.ellipse(-eyeOffset * 1.45, eyeY + r * 0.14, r * 0.12, r * 0.07, 0, 0, Math.PI * 2);
  ctx.ellipse(eyeOffset * 1.45, eyeY + r * 0.14, r * 0.12, r * 0.07, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(0, eyeY + r * 0.08, r * 0.14, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.strokeStyle = '#291206';
  ctx.lineWidth = Math.max(1.4, r * 0.06);
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.restore();
};
