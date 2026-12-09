type Brush = CanvasRenderingContext2D;
const ink = '#292a27';
function path(c: Brush, d: string, fill: string, stroke = '', width = 2) {
  const shape = new Path2D(d);
  if (fill) {
    c.fillStyle = fill;
    c.fill(shape);
  }
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = width;
    c.stroke(shape);
  }
}
function oval(
  c: Brush,
  x: number,
  y: number,
  rx: number,
  ry: number,
  color: string,
) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fillStyle = color;
  c.fill();
}
function apple(c: Brush, hungry: boolean) {
  path(c, 'M-2 -29 Q-2 -48 5 -51', '', ink, 4);
  path(c, 'M0 -34 Q8 -56 28 -49 Q19 -33 0 -34', '#62754d');
  path(
    c,
    hungry
      ? 'M-2 -31 C-22 -45 -45 -29 -41 -4 Q-25 -1 -7 0 Q-13 12 -36 21 Q-24 43 -13 38 Q-3 35 1 36 C22 48 38 16 40 -5 C42 -29 26 -41 11 -36 Z'
      : 'M-2 -31 C-22 -45 -45 -29 -41 -4 C-38 20 -26 39 -13 38 Q-3 35 1 36 C22 48 38 16 40 -5 C42 -29 26 -41 11 -36 Z',
    '#cc503a',
  );
  path(c, 'M-29 -14 Q-29 -23 -21 -25', '', '#ef9372', 3);
  if (hungry) {
    oval(c, -17, -10, 5, 7, '#fff6df');
    oval(c, -19, -10, 2.4, 3.8, ink);
    path(c, 'M-40 -5 Q-17 -2 1 -5 Q-4 13 -35 22 Q-13 9 -9 1 Q-26 1 -40 -5 Z', ink);
    path(c, 'M-37 -4 L-33 4 L-28 -2 M-24 -2 L-20 5 L-15 -1 M-31 19 L-28 11 L-24 16', '#fff6df', ink, 0.9);
  }
}
function alex(c: Brush, t: number, running: boolean, mouthOpen = false) {
  const sway = Math.sin(t * (running ? 7 : 1.8));
  c.save();
  c.translate(0, running ? -Math.abs(sway) * 6 : sway * 1.1);
  // Two trouser legs and soft black shoes.
  c.save();
  c.translate(-7, 1);
  c.rotate(running ? sway * 0.46 : 0.09);
  path(c, 'M-12 -4 L10 -4 L5 51 L-10 53 Z', '#365448');
  path(c, 'M-11 48 L5 48 Q18 57 13 61 L-15 60 Z', ink);
  c.restore();
  c.save();
  c.translate(9, 0);
  c.rotate(running ? -sway * 0.46 : -0.14);
  path(c, 'M-12 -4 L10 -4 L6 49 L-10 51 Z', '#466554');
  path(c, 'M-10 47 L5 47 Q25 55 21 60 L-11 59 Z', ink);
  c.restore();
  path(
    c,
    'M-13 -76 Q-24 -73 -27 -59 L-24 -29 L-25 4 Q-3 11 22 5 L20 -48 Q17 -68 6 -74 Z',
    '#586fa0',
  );
  path(c, 'M-24 -2 Q-3 4 22 -2', '', '#394e78', 3);
  path(c, 'M-4 -87 L11 -88 L12 -71 Q6 -60 -5 -72 Z', '#cd8865');
  path(c, 'M-8 -73 Q1 -65 12 -72', '', '#394e78', 3);
  c.save();
  if (running) c.scale(-1, 1);
  path(
    c,
    'M-20 -112 Q-15 -131 5 -126 Q22 -124 21 -108 L26 -101 Q27 -99 21 -98 Q21 -81 9 -80 Q-5 -80 -15 -93 Z',
    '#e0a17a',
  );
  path(
    c,
    'M-24 -104 C-30 -119 -22 -134 -8 -137 Q-13 -141 -16 -141 Q-5 -144 2 -138 C13 -142 27 -130 26 -116 Q19 -119 17 -120 Q17 -114 9 -110 L10 -117 Q3 -113 -1 -104 Q-9 -105 -11 -97 Q-10 -87 -15 -81 L-18 -86 Q-20 -79 -27 -78 Q-24 -86 -25 -92 L-30 -88 Q-29 -98 -24 -104 Z',
    ink,
  );
  oval(c, -7, -100, 4, 6, '#e0a17a');
  oval(c, 16, -106, 1.8, 2.4, ink);
  if (mouthOpen) {
    path(c, 'M8 -93 Q17 -95 23 -96 L21 -82 Q12 -78 8 -93 Z', ink);
    path(c, 'M12 -85 Q16 -89 21 -86 L20 -82 Q15 -80 12 -85 Z', '#d98279');
  } else if (running) {
    oval(c, 17, -90, 2.6, 3.8, ink);
  } else {
    path(c, 'M16 -89 Q20 -87 22 -90', '', ink, 1.6);
  }
  c.restore();
  c.save();
  c.translate(-14, -57);
  c.rotate(running ? 0.3 * sway : 0.02 * sway);
  path(
    c,
    'M-10 -3 Q-15 7 -7 18 L9 33 Q14 39 22 33 L48 10 L41 1 L15 17 L3 -3 Q-4 -11 -10 -3',
    '#687fb0',
  );
  path(
    c,
    'M41 2 Q44 -5 47 -8 Q50 -12 51 -7 L50 -2 Q61 -8 63 -4 Q66 3 48 12 Z',
    '#e0a17a',
  );
  c.restore();
  c.restore();
}
function shadow(c: Brush, x: number, y: number, rx: number) {
  oval(c, x, y, rx, 4, '#d7cdbb');
}
function frame(canvas: HTMLCanvasElement, sceneWidth: number) {
  const w = canvas.clientWidth,
    h = canvas.clientHeight,
    dpr = Math.min(devicePixelRatio, 2);
  if (!w || !h) return null;
  if (
    canvas.width !== Math.round(w * dpr) ||
    canvas.height !== Math.round(h * dpr)
  ) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const c = canvas.getContext('2d')!;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, w, h);
  c.translate(w / 2, h / 2);
  const s = Math.min(h / 214, w / sceneWidth);
  c.scale(s, s);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  return c;
}

// A single word waiting in the wings of a paper theatre.
export function paintBackstage(canvas: HTMLCanvasElement) {
  const c = frame(canvas, 360);
  if (!c) return;
  c.lineCap = 'round';
  // The light falls on the empty stage, just ahead of the waiting actor.
  path(c, 'M-104 -80 L-80 -80 L43 56 Q-19 80 -98 58 Z', '#fbf2da');
  oval(c, -31, 59, 72, 10, '#f3e5bf');
  path(c, 'M-151 68 Q-4 72 150 66', '', '#785749', 2);
  path(c, 'M-148 72 Q1 77 147 70 L145 77 Q-12 84 -145 78 Z', '#cda888');

  c.save();
  c.translate(74, 17);
  c.rotate(-0.15);
  path(c, 'M-13 17 Q-12 28 -21 38 M10 17 Q13 31 21 34', '', ink, 3);
  oval(c, -25, 39, 8, 3, ink);
  oval(c, 17, 35, 7, 3, ink);
  path(c, 'M-30 -21 L30 -21 L31 19 L-28 22 Z', '#c9bea4');
  path(c, 'M-32 -24 L29 -24 L28 16 L-31 18 Z', '#fffefa', ink, 1.8);
  c.fillStyle = ink;
  c.textAlign = 'center';
  c.font = 'italic 25px Georgia, serif';
  c.fillText('verb', -2, 5);
  c.restore();

  // The near curtain overlaps the magnet at its shoulder.
  path(c, 'M65 -78 L147 -78 L147 62 Q140 71 131 63 Q121 73 112 63 Q102 72 93 64 Q105 26 113 2 Q79 -21 65 -78 Z', '#a94b42');
  path(c, 'M83 -75 Q92 -33 115 -5 M103 -74 Q105 -34 119 -7 M120 9 Q112 36 109 58 M132 7 Q127 34 127 61', '', '#813932', 3);
  path(c, 'M111 -2 Q126 2 146 -3 L146 3 Q130 8 113 5 Z', '#d2a35a');
  path(c, 'M-148 -78 L-112 -78 Q-120 -39 -141 -16 Q-134 18 -133 61 Q-140 68 -148 63 Z', '#a94b42');
  path(c, 'M-129 -74 Q-132 -46 -142 -26', '', '#813932', 2);
  path(c, 'M-149 -79 Q0 -83 149 -79', '', '#674b3e', 4);
}

type InkProgress = Partial<Record<string, number>>;

// Lay down the illustration in short, alternating passes across the paper.
function revealInk(c: Brush, progress: number | undefined, top: number, bottom: number, halfWidth: number) {
  if (progress === undefined || progress >= 1) return;
  const passes = 9;
  const step = progress * passes;
  const row = Math.floor(step);
  const height = (bottom - top) / passes;
  const y = top + row * height;
  const width = 2 * halfWidth * (step - row);
  c.rotate(-0.09);
  c.beginPath();
  c.rect(-halfWidth, top, 2 * halfWidth, y - top);
  c.rect(row % 2 ? halfWidth - width : -halfWidth, y, width, height);
  c.clip();
  c.rotate(0.09);
}

// A noun introduces a character. The verb changes the eater's expression.
export function paintWords(
  canvas: HTMLCanvasElement,
  nounSlots: (string | null)[],
  eater: string | null = null,
  ink: InkProgress = {},
) {
  const c = frame(canvas, 330);
  if (!c) return;
  nounSlots.forEach((word, index) => {
    if (!word) return;
    c.save();
    c.translate(index === 0 ? -56 : 56, 0);
    if (word === 'Alex') {
      c.translate(0, 40);
      revealInk(c, ink[word], -155, 75, 74);
      alex(c, 0, false, eater === word);
    } else {
      if (eater === word) c.scale(-1, 1);
      revealInk(c, ink[word], -60, 48, 52);
      apple(c, eater === word);
    }
    c.restore();
  });
}

export function paint(
  canvas: HTMLCanvasElement,
  hungry: boolean,
  t: number,
  ink: InkProgress = {},
) {
  const c = frame(canvas, 330);
  if (!c) return;
  const chase = Math.min(t / 2.8, 1);
  const caught = Math.max(0, (chase - 0.72) / 0.28);
  const phase = (t % 5) / 5;
  const bite = Math.max(0, 1 - Math.abs(phase - 0.48) / 0.25);
  c.save();
  c.translate(hungry ? 56 + 48 * chase : -56 + 28 * bite, 39);
  if (hungry) {
    const shrink = 1 - caught;
    c.translate(0, -12 * caught);
    c.scale(shrink, shrink);
  }
  revealInk(c, ink.Alex, -155, 75, 74);
  shadow(c, 0, 64, 35);
  alex(c, t, hungry, !hungry && phase > 0 && phase < 0.56);
  c.restore();

  c.save();
  c.translate(
    hungry ? -56 + 134 * chase : 56 - 47 * bite,
    hungry ? 20 + Math.sin(t * 5) * 4 : -29 - 13 * bite + Math.sin(t * 1.8),
  );
  if (hungry) {
    c.scale(-1, 1);
  } else {
    c.scale(0.72, 0.72);
    if (phase > 0.48) {
      const mask = new Path2D();
      mask.rect(-58, -65, 118, 120);
      mask.arc(-32, -26, 13, 0, Math.PI * 2);
      c.clip(mask, 'evenodd');
    }
  }
  revealInk(c, ink['an apple'], -60, 48, 52);
  apple(c, hungry);
  c.restore();
}

function fox(c: Brush, t: number) {
  path(
    c,
    'M-10 4 Q-54 15 -64 -19 Q-36 -16 -22 -4 Q-24 -19 -8 -29 Z',
    '#b96032',
  );
  path(c, 'M-64 -19 Q-56 -17 -49 -15 L-48 -7 L-54 -5 Z', '#f6e5c4');
  path(c, 'M-15 -25 Q-2 -45 15 -23 L24 9 L-24 9 Z', '#c87139');
  path(
    c,
    'M-19 -47 L-21 -72 L-2 -60 L15 -62 L29 -74 L24 -52 L34 -45 L13 -32 L5 -24 L-12 -37 Z',
    '#cb723a',
  );
  path(c, 'M-18 -44 L5 -34 L26 -47 L13 -32 L5 -24 Z', '#fff0d6');
  oval(c, 6, -34, 3, 2.4, ink);
  oval(c, -5, -48, 1.6, 2, ink);
  oval(c, 16, -49, 1.6, 2, ink);
  c.save();
  c.translate(2, -61);
  c.rotate(-0.16 + 0.14 * Math.sin(t * 2));
  c.translate(0, -3 - 3 * Math.sin(t * 2));
  path(c, 'M-13 1 L-10 -19 L8 -22 L14 0 Z', '#485c4c');
  path(c, 'M-22 1 Q0 -3 23 -2 L23 2 Q0 6 -22 5 Z', ink);
  c.restore();
}
export type Picture = {
  shape: string;
  color: string;
  size: number;
  jagged: boolean;
};
export function drawShape(c: Brush, pic: Picture) {
  const scale = 66 * pic.size;
  const points: [number, number][] = [];
  for (let i = 0; i < 120; i++) {
    const a = (2 * Math.PI * i) / 120;
    let x = Math.sin(a),
      y = -Math.cos(a);
    if (pic.shape === 'heart') {
      x = Math.sin(a) ** 3;
      y =
        -(
          13 * Math.cos(a) -
          5 * Math.cos(2 * a) -
          2 * Math.cos(3 * a) -
          Math.cos(4 * a)
        ) / 17;
    }
    if (pic.shape === 'hexagon') {
      const r =
        Math.cos(Math.PI / 6) / Math.cos((a % (Math.PI / 3)) - Math.PI / 6);
      x *= r;
      y *= r;
    }
    const r = pic.jagged && i % 4 === 0 ? 0.86 : 1;
    points.push([x * scale * r, y * scale * r]);
  }
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.fillStyle = pic.color;
  c.fill();
}

export function stamp(canvas: HTMLCanvasElement, picture: Picture) {
  const c = frame(canvas, 214);
  if (c) drawShape(c, picture);
}

export function celebrate(canvas: HTMLCanvasElement, t: number) {
  const c = frame(canvas, 510);
  if (!c) return;
  c.save();
  c.translate(-150, 44);
  fox(c, t);
  c.restore();
  const x = Math.sin(t * 1.4) * 28;
  c.save();
  c.translate(x, 35 + Math.sin(t * 6) * 3);
  c.scale(-0.9, 0.9);
  apple(c, true);
  c.restore();
  c.save();
  c.translate(x + 95, 29);
  c.scale(0.82, 0.82);
  alex(c, t, true);
  c.restore();
}
