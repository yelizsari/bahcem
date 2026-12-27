// Modlar ve geçici çizimler. Her çizim 100x140 kutuda, kökü (50,138) noktasında.
// Kendi görselini kullanmak için ilgili modun art alanını şununla değiştir:
//   art: () => '<image href="aycicegi.png" width="100" height="140" preserveAspectRatio="xMidYMax meet"/>'
// ve dosya adını sw.js içindeki FILES listesine ekle.
const fmt = n => n.toFixed(1);
const line = (d, color, w) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const shape = (d, color) => `<path d="${d}" fill="${color}"/>`;
const at = (x, y, rot, inner, s = 1) => `<g transform="translate(${fmt(x)} ${fmt(y)}) rotate(${fmt(rot)}) scale(${s})">${inner}</g>`;
const LEAF = '#2f9150', LEAF_DARK = '#17693a';

// Kökü (0,0) noktasında, yukarı doğru uzanan yaprak
function leaf(len, w, color = LEAF, dark = LEAF_DARK) {
  return shape(`M0 0C${-w} ${-len * .3} ${-w * .8} ${-len * .75} 0 ${-len}C${w * .8} ${-len * .75} ${w} ${-len * .3} 0 0Z`, color)
    + line(`M0 ${-len * .08}L0 ${-len * .82}`, dark, 1.1);
}

function sunflower() {
  let s = line('M50 138C52 110 49 80 50 45', LEAF, 4);
  s += at(50, 118, -58, leaf(36, 14)) + at(50, 106, 56, leaf(33, 13));
  const petal = (len, w, c) => shape(`M0 -8C${-w} -16 ${-w * .8} ${-len + 6} 0 ${-len}C${w * .8} ${-len + 6} ${w} -16 0 -8Z`, c);
  for (let i = 0; i < 13; i++) s += at(50, 42, i * 27.7 + 14, petal(37, 7, '#ee9a00'));
  for (let i = 0; i < 13; i++) s += at(50, 42, i * 27.7 + (i % 3) * 2, petal(35 + (i % 2) * 2, 7, '#ffc31f') + line('M0 -17L0 -28', '#d98200', 1));
  s += '<circle cx="50" cy="42" r="14" fill="#6e3b1c"/>';
  for (let i = 1; i < 34; i++) {
    const r = 2.15 * Math.sqrt(i), a = i * 2.4;
    s += `<circle cx="${fmt(50 + r * Math.cos(a))}" cy="${fmt(42 + r * Math.sin(a))}" r=".9" fill="#c98544"/>`;
  }
  return s;
}

function lavender() {
  let s = at(48, 136, -24, leaf(48, 4.5)) + at(52, 136, 27, leaf(44, 4.5));
  const spike = (x0, y0, x1, y1, n) => {
    const rot = Math.atan2(x1 - x0, y0 - y1) * 180 / Math.PI;
    let g = line(`M${x0} ${y0}L${x1} ${y1}`, LEAF, 2.2);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), x = x1 - (x1 - x0) * .52 * (1 - t), y = y1 - (y1 - y0) * .52 * (1 - t), k = 1.15 - t * .5;
      const bud = c => `<ellipse cy="-4.5" rx="3.1" ry="5.4" fill="${c}"/>`;
      g += at(x, y, rot - 52, bud('#6a35c2'), k) + at(x, y, rot + 52, bud('#8450dc'), k) + at(x, y, rot, bud('#a47bf0'), k);
    }
    return g;
  };
  return s + spike(48, 138, 24, 38, 7) + spike(52, 138, 77, 32, 7) + spike(50, 138, 51, 14, 9);
}

function fern() {
  const frond = (p0, p1, p2, size, color, dark) => {
    const pt = t => [0, 1].map(i => (1 - t) ** 2 * p0[i] + 2 * t * (1 - t) * p1[i] + t * t * p2[i]);
    let g = '';
    for (let i = 3; i <= 17; i++) {
      const t = i / 17, [x, y] = pt(t), [a, b] = pt(t - .02), rot = Math.atan2(x - a, b - y) * 180 / Math.PI;
      const len = size * Math.sin(Math.PI * (.2 + t * .75)) + 2, l = shape(`M0 0Q-3.4 ${-len * .5} 0 ${-len}Q3.4 ${-len * .5} 0 0Z`, color);
      g += at(x, y, rot - 62, l) + at(x, y, rot + 62, l);
    }
    return g + line(`M${p0}Q${p1} ${p2}`, dark, 1.6);
  };
  return frond([49, 138], [36, 70], [8, 62], 15, '#2c9a4c', '#14663a')
    + frond([51, 138], [66, 76], [93, 72], 15, '#2c9a4c', '#14663a')
    + frond([50, 138], [44, 70], [55, 20], 18, '#46b85a', '#1b7a3f')
    + line('M53 138C61 116 72 108 74 98C75 91 66 89 65 95C64 99 70 100 70 96', '#1b7a3f', 2.4);
}

function bluebell() {
  let s = at(48, 137, -26, leaf(66, 6)) + at(50, 137, 34, leaf(52, 6));
  s += line('M50 138C44 96 38 28 66 19C78 15 86 22 88 30', LEAF, 2.8);
  const bell = shape('M-5 0C-8 6 -7 13 -11 19Q-7 18 -5.5 22Q-3 18 0 22Q3 18 5.5 22Q7 18 11 19C7 13 8 6 5 0Q0 -4 -5 0Z', '#2459dc')
    + shape('M1 -2C4 6 3 14 5.5 22Q7 18 11 19C7 13 8 6 5 0Q3 -2 1 -2Z', '#1740ae') + line('M-3 4C-4.5 9 -4 12 -5.5 16', '#7ea2ff', 1.1);
  [[45, 72, 33, 74, 8, .82], [46, 48, 59, 54, -8, .9], [52, 30, 37, 38, 10, .9], [67, 19, 71, 33, -4, 1], [87, 28, 89, 31, -8, .95]]
    .forEach(([a, b, x, y, r, k]) => { s += line(`M${a} ${b}Q${x} ${b - 3} ${x} ${y}`, LEAF, 1.8) + at(x, y, r, bell, k); });
  return s;
}

function poppy() {
  let s = line('M50 138C45 108 56 84 50 46', LEAF, 2.6) + line('M50 126C62 108 78 96 78 80C78 72 70 71 69 77', LEAF, 2);
  s += at(69, 79, 180, shape('M0 3C-7 0 -7 -11 0 -15C7 -11 7 0 0 3Z', '#3c9c55') + line('M0 1L0 -13', '#e0301e', 1.6));
  const jag = shape('M0 0L-3 -9L-11 -12L-5 -16L-10 -24L-3 -24L0 -38L3 -24L10 -24L5 -16L11 -12L3 -9Z', LEAF) + line('M0 -2L0 -30', LEAF_DARK, 1);
  s += at(50, 131, -52, jag) + at(50, 134, 58, jag, .8);
  const petal = (c, d) => shape('M0 4C-15 0 -29 -13 -24 -28C-20 -36 -12 -32 -7 -36C-1 -40 5 -34 11 -36C21 -37 27 -26 23 -16C20 -6 10 1 0 4Z', c)
    + line('M-3 -9C-7 -15 -12 -19 -14 -25M0 -10C-1 -18 0 -23 0 -29M4 -9C8 -15 11 -18 14 -25', d, 1);
  s += at(50, 42, 0, petal('#c9210f', '#96130a')) + at(50, 42, 180, petal('#d92a17', '#a3180c'), .86);
  s += at(50, 42, -88, petal('#ef3a24', '#b81d10'), .95) + at(50, 42, 92, petal('#f4452d', '#b81d10'), .95);
  s += '<circle cx="50" cy="42" r="7" fill="#26202b"/><circle cx="50" cy="42" r="3" fill="#8fae5d"/>';
  for (let i = 0; i < 14; i++) s += `<circle cx="${fmt(50 + 10 * Math.cos(i * .449))}" cy="${fmt(42 + 10 * Math.sin(i * .449))}" r="1.1" fill="#26202b"/>`;
  return s;
}

const MOODS = [
  { id: 'harika', name: 'Harika', plant: 'Ayçiçeği', hint: 'Mutlu, heyecanlı, gururlu', color: '#ffc31f', art: sunflower },
  { id: 'iyi', name: 'İyi', plant: 'Lavanta', hint: 'Huzurlu, keyifli, umutlu', color: '#8450dc', art: lavender },
  { id: 'siradan', name: 'Sıradan', plant: 'Eğrelti otu', hint: 'Ne iyi ne kötü, normal bir gün', color: '#46b85a', art: fern },
  { id: 'dusuk', name: 'Düşük', plant: 'Çan çiçeği', hint: 'Üzgün, yorgun, yalnız', color: '#2459dc', art: bluebell },
  { id: 'zor', name: 'Zor', plant: 'Gelincik', hint: 'Gergin, öfkeli, bunalmış', color: '#ef3a24', art: poppy },
];
