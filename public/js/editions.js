import { titleWidth } from './characters.js';
// Semua ukuran memakai koordinat cetak. Dekorasi tiap tema hanya mengisi
// margin luar, area judul, dan footer supaya wajah tetap terlihat.
const pi = Math.PI;
function line(ctx, color, width, ...points) {
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function circle(ctx, color, x, y, radius) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, pi * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function text(ctx, value, x, y, font, color, max, align = 'center') {
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.fillText(value, x, y, max);
}

function blend(ctx, height, colors) {
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color));
  return gradient;
}

function stamp(ctx, x, y, r, color, n = 4) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const angle = i * pi / n;
    const d = i % 2 ? r * 0.32 : r;
    ctx.lineTo(x + Math.cos(angle) * d, y + Math.sin(angle) * d);
  }
  ctx.closePath();
  ctx.fill();
}

function barcode(ctx, x, y, color) {
  for (let i = 0; i < 42; i++) {
    ctx.fillStyle = color;
    ctx.fillRect(x + i * 4, y, (i * 7 % 5) + 1, i % 7 ? 48 : 56);
  }
}

function edition({ label, title, colors, ink, edge, radius = 6, font = 'bold 76px Georgia, serif',
  pattern, header, footer, footerHeight = 130, decorate }) {
  return {
    label, radius, footerHeight, decorate,
    swatch: 'linear-gradient(135deg,' + colors[0] + ' 50%,' + edge + ' 50%)',
    title: { text: title },
    background(ctx, w, h) {
      ctx.save();
      ctx.fillStyle = blend(ctx, h, colors);
      ctx.fillRect(0, 0, w, h);
      pattern?.(ctx, w, h);
      ctx.restore();
    },
    frame(ctx, x, y, w, h) {
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x - 8, y - 8, w + 16, h + 16, radius + 8);
      else ctx.rect(x - 8, y - 8, w + 16, h + 16);
      ctx.fillStyle = edge;
      ctx.fill();
    },
    lettering(ctx, { width: w, height: h }, { title, artist, date }) {
      ctx.save();
      if (header) header(ctx, w, title);
      else text(ctx, title, w / 2, 86, font, ink, titleWidth(w));
      if (footer) footer(ctx, w, h, date, title, artist);
      else if (date) text(ctx, date, w / 2, h - 73, 'bold 33px monospace', ink, w - 180);
      ctx.restore();
    },
  };
}

function player(ctx, w, h, date, title, artist) {
  const green = '#1ed760';
  if (date) text(ctx, date, w / 2, h - 24, '22px monospace', '#c9d1cd', w - 120);
  const y = h - 334;
  text(ctx, title, 58, y, '800 56px Inter, sans-serif', '#fff', w - 204, 'left');
  text(ctx, artist || 'Kamu & Aku', 60, y + 57, '36px Inter, sans-serif', '#c9d1cd', w - 190, 'left');
  circle(ctx, green, w - 92, y + 22, 33);
  line(ctx, '#071810', 7, w - 109, y + 21, w - 96, y + 33, w - 75, y + 10);
  const mid = (w - 120) * 0.42 + 60;
  ctx.lineCap = 'round';
  line(ctx, '#626864', 7, 60, y + 119, w - 60, y + 119);
  line(ctx, '#fff', 7, 60, y + 119, mid, y + 119);
  circle(ctx, '#fff', mid, y + 119, 12);
  for (const side of [-1, 1]) {
    const x = side < 0 ? 60 : w - 60;
    text(ctx, side < 0 ? '1:24' : '3:20', x, y + 155, '26px monospace', '#bfc6c3', 130, side < 0 ? 'left' : 'right');
    ctx.save();
    ctx.translate(w / 2 + side * 144, h - 104);
    ctx.scale(side, 1);
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(-20, -23);
    ctx.lineTo(15, 0);
    ctx.lineTo(-20, 23);
    ctx.fill();
    ctx.fillRect(14, -22, 7, 44);
    ctx.restore();
  }
  circle(ctx, '#fff', w / 2, h - 104, 57);
  ctx.fillStyle = '#101613';
  ctx.fillRect(w / 2 - 17, h - 124, 12, 40);
  ctx.fillRect(w / 2 + 5, h - 124, 12, 40);
  text(ctx, '♡', 79, h - 104, '55px sans-serif', green, 75);
  for (let i = 0; i < 11; i++) {
    const d = 5 + Math.abs(Math.sin(i * 1.26)) * 18;
    line(ctx, green, 6, w - 127 + i * 8, h - 104 - d, w - 127 + i * 8, h - 104 + d);
  }
}

function bow(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.18);
  ctx.scale(size, size);
  for (const side of [1, -1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.fillStyle = '#e95d88';
    ctx.strokeStyle = '#922c50';
    ctx.lineWidth = 0.06;
    const ribbon = new Path2D('M0 0 Q0.52 0.3 0.74 1.04 L0.44 0.88 L0.23 1.06 Q0.3 0.5 0 0 M0 0 C1.1 -1.14 1.55 0.96 0 0Z');
    ctx.fill(ribbon);
    ctx.stroke(ribbon);
    line(ctx, '#ffb2ce', 0.06, 0.24, -0.09, 0.62, -0.21);
    ctx.restore();
  }
  circle(ctx, '#ff9abb', 0, 0, 0.21);
  ctx.restore();
}

export const EDITIONS = {
  aurora: edition({
    label: 'Aurora', title: 'Northern Lights', colors: ['#101333','#23346b','#172040'], ink: '#eefffe', edge: '#8af6e1',
    font: 'italic bold 76px Georgia, serif', radius: 22,
    pattern(ctx,w,h) {
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(0,h*i/3);
        ctx.bezierCurveTo(w*0.4,h*(i+1)/3,w*0.55,h*i/3,w,h*(i+1)/3);
        ctx.lineWidth = 156;
        ctx.strokeStyle = ['#24edba44','#9a7aff66','#509cff55'][i];
        ctx.stroke();
      }
      for (let i = 0; i < w*h/4500; i++) stamp(ctx,'#e7ffffaa',i*193%w,i*251%h,2+i%8);
    },
  }),
  picnic: edition({
    label: 'Piknik Stroberi', title: 'Strawberry Picnic', colors: ['#fff5e7','#ffe4dc'], ink: '#8f1933', edge: '#ba3146', radius: 24,
    pattern(ctx,w,h) {
      ctx.fillStyle = '#f47a8233';
      for (let x = 0; x < w; x += 72) ctx.fillRect(x,0,36,h);
      for (let y = 0; y < h; y += 72) ctx.fillRect(0,y,w,36);
    },
  }),
  denim: edition({
    label: 'Denim Club', title: 'DENIM CLUB', colors: ['#173757','#375780','#132f4c'], ink: '#fff4dc', edge: '#eed19b',
    font: '900 80px Inter, sans-serif', radius: 16,
    pattern(ctx,w,h) {
      for (let x = -h; x < w; x += 14) line(ctx,'#a3caff24',3,x,0,x+h,h);
      ctx.setLineDash([15,10]);
      for (const pad of [12,24]) {
        ctx.strokeStyle = '#eab878';
        ctx.lineWidth = 3;
        ctx.strokeRect(pad,pad,w-2*pad,h-2*pad);
      }
    },
  }),
  botanica: edition({
    label: 'Herbarium', title: 'Herbarium', colors: ['#f8efd6','#daebcd'], ink: '#264435', edge: '#436b49', radius: 4,
    pattern(ctx,w,h) {
      for (const x of [18,w-18]) {
        line(ctx,'#7a9562',3,x,0,x,h);
        for (let y = 24; y < h; y += 35) {
          ctx.fillStyle = '#628458';
          ctx.beginPath();
          ctx.ellipse(x+8,y,6,15,0.62,0,pi*2);
          ctx.ellipse(x-8,y+15,6,15,-0.62,0,pi*2);
          ctx.fill();
        }
      }
    },
  }),
  about_you: edition({
    label: 'About You', title: 'About You', colors: ['#121315', '#383a3a', '#111214'],
    edge: '#eeeae1', radius: 0, footerHeight: 196,
    pattern(ctx, w, h) {
      // Tekstur film dan marka negatif di kedua tepi.
      ctx.fillStyle = '#fff2';
      for (let i = 0; i < 1800; i++) ctx.fillRect((i * 713.7) % w, (i * i * 31.3) % h, 2, 2);
      ctx.fillStyle = '#eae6d9';
      for (const x of [8, w - 24]) {
        for (let y = 14; y < h - 23; y += 43) ctx.fillRect(x, y, 16, 23);
      }
    },
    header(ctx, w, title) {
      text(ctx, 'T H E   1 9 7 5', w / 2, 39, 'bold 26px monospace', '#eeeae1', w - 200);
      text(ctx, title, w / 2, 103, 'italic 95px Georgia, serif', '#fffdf8', titleWidth(w));
    },
    footer(ctx, w, h, date) {
      const y = h - 129;
      for (let x = 70; x <= w - 70; x += 8) {
        const a = 5 + 30 * Math.abs(Math.cos(x * 0.023) * Math.sin(x * 0.193));
        line(ctx, x < w * 0.45 ? '#fffdf7' : '#96948f', 4, x, y - a, x, y + a);
      }
      circle(ctx, '#fff', w * 0.45, y, 9);
      text(ctx, '02:23', 70, h - 54, '26px monospace', '#fff', 100, 'left');
      text(ctx, '05:26', w - 70, h - 54, '26px monospace', '#fff', 100, 'right');
      text(ctx, date || 'A B O U T   Y O U', w / 2, h - 54, '27px monospace', '#eeeae1', w - 370);
    },
  }),

  hannah: edition({
    label: 'Hannah Montana', title: 'Hannah Montana', colors: ['#360875', '#ab39bc', '#6a1cac', '#2a075a'],
    edge: '#ffdc79', radius: 32, footerHeight: 174,
    pattern(ctx, w, h) {
      for (let i = 0; i < 24; i++) {
        const angle = i * pi / 12;
        ctx.fillStyle = '#ffadf322';
        ctx.beginPath();
        ctx.moveTo(w / 2, h * 0.45);
        for (const a of [angle, angle + 0.11]) ctx.lineTo(w / 2 + Math.cos(a) * (w + h), h * 0.45 + Math.sin(a) * (w + h));
        ctx.fill();
      }
      for (let i = 0; i < 140; i++) stamp(ctx, (i * 853) % w, (i * 677) % h, i % 14 + 3, '#ffeff99c');
    },
    header(ctx, w, title) {
      const gold = blend(ctx, 150, ['#ffb300', '#fffbc1', '#ffe747', '#e88301']);
      ctx.shadowColor = '#340649';
      ctx.shadowOffsetY = 5;
      for (const [offset, color] of [[8, '#f454cb'], [0, gold]]) {
        text(ctx, title, w / 2, 78 + offset, 'italic 1000 108px Inter, sans-serif', color, titleWidth(w));
      }
    },
    decorate(ctx, x, y, w, h) {
      for (const [a, b] of [[x + 18, y + 20], [x + w - 18, y + h - 20]]) {
        stamp(ctx, a, b, 40, '#ff65e5', 5);
        stamp(ctx, a, b, 28, '#ffed84', 5);
        stamp(ctx, a + 33, b - 12, 17, '#fff');
      }
    },
    footer(ctx, w, h, date) {
      text(ctx, '★   ALL ACCESS   ★', w / 2, h - 113, 'bold 46px monospace', '#ffed94', titleWidth(w));
      text(ctx, date || 'ON TOUR', w / 2, h - 53, 'bold 32px monospace', '#fff', titleWidth(w));
      for (const x of [88, w - 88]) text(ctx, '♫', x, h - 86, 'bold 78px sans-serif', '#ffacf6', 90);
    },
  }),

  spotify: edition({
    label: 'Spotify', title: 'Our Song', colors: ['#25634c', '#163c30', '#0d1210'], edge: '#1ed760',
    radius: 18, footerHeight: 390,
    header(ctx, w) {
      text(ctx, 'N O W   P L A Y I N G', w / 2, 72, 'bold 31px Inter, sans-serif', 'white', titleWidth(w));
      text(ctx, 'DIGIFRAME  •  MIX', w / 2, 114, '23px monospace', '#c7ead6', titleWidth(w));
    },
    footer: player,
  }),

  doomsday: edition({
    label: 'Avengers: Doomsday', title: 'DOOMSDAY', colors: ['#071512', '#124a33', '#05090a'], edge: '#9da990', radius: 0,
    pattern(ctx, w, h) {
      for (const x of [0, w]) {
        const aura = ctx.createRadialGradient(x, h * 0.47, 0, x, h * 0.47, h * 0.63);
        aura.addColorStop(0, '#50ff6499');
        aura.addColorStop(1, '#00231600');
        ctx.fillStyle = aura;
        ctx.fillRect(0, 0, w, h);
      }
      // Cincin jam di belakang foto dan jalur cahaya di kedua tepi.
      const radius = Math.min(w * 0.46, h * 0.46);
      ctx.save();
      ctx.translate(w / 2, h / 2);
      for (const r of [radius - 32, radius, radius + 9]) {
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, 2 * pi);
        ctx.strokeStyle = '#a8ffc04a';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      for (let i = 0; i < 120; i++) {
        ctx.rotate(pi / 60);
        line(ctx, '#dcffae90', i % 5 ? 2 : 6, 0, radius - 5, 0, radius - (i % 5 ? 16 : 32));
      }
      ctx.restore();
      for (const side of [0, 1]) {
        ctx.save();
        if (side) { ctx.translate(w, 0); ctx.scale(-1, 1); }
        line(ctx, '#b2ffad55', 3, 13, 175, 13, h - 128, 75, h - 65, w * 0.21, h - 65);
        for (let y = 206; y < h - 174; y += 177) {
          line(ctx, '#afff8b', 5, 13, y, 23, y + 12, 23, y + 68, 13, y + 80);
          stamp(ctx, 13, y + 122, 11, '#b6ffd2');
        }
        ctx.restore();
      }
      for (let i = 0; i < 290; i++) {
        circle(ctx, '#d0ffb6aa', (i * 929) % w, (i * 617) % h, i % 4 + 0.6);
      }
    },
    header(ctx, w, title) {
      ctx.shadowColor = '#57fb80';
      ctx.shadowBlur = 15;
      text(ctx, 'A V E N G E R S', w / 2, 36, 'bold 29px sans-serif', '#d0ffcd', w * 0.6);
      const metal = blend(ctx, 152, ['#64766e', '#91b6a7', '#fbffed', '#567568', '#c9ffd6']);
      text(ctx, title, w / 2, 103, 'italic 900 92px Inter, sans-serif', metal, titleWidth(w));
      ctx.shadowBlur = 0;
    },
    decorate(ctx, x, y, w, h) {
      for (const [a, b] of [[1, 1], [-1, -1]]) {
        const l = a > 0 ? x : x + w, t = b > 0 ? y : y + h;
        line(ctx, '#0b271c', 17, l, t + 64 * b, l, t, l + 88 * a, t);
        line(ctx, '#bbff77', 6, l, t + 64 * b, l, t, l + 88 * a, t);
      }
    },
    footer(ctx, w, h, date) {
      text(ctx, date ? date.toUpperCase() : 'THE FINAL COUNTDOWN', w / 2, h - 70, 'bold 39px monospace', '#cbff99', w * 0.54);
      for (const x of [82, w - 82]) stamp(ctx, x, h - 65, 20, '#a8ff83');
    },
  }),

  press: edition({
    label: 'Koran Vintage', title: 'The Daily Two', colors: ['#fff9e8', '#e5decd'], edge: '#252118', radius: 0,
    header(ctx, w, title) {
      text(ctx, title, w / 2, 70, 'bold 98px Georgia, serif', '#1b1913', titleWidth(w));
      line(ctx, '#191611', 4, 32, 129, w - 32, 129);
      line(ctx, '#191611', 2, 32, 138, w - 32, 138);
    },
    footer(ctx, w, h, date) {
      line(ctx, '#191611', 4, 32, h - 126, w - 32, h - 126);
      text(ctx, 'VOL. 01   /   SPECIAL EDITION', 40, h - 88, 'bold 28px monospace', '#291e16', w - 320, 'left');
      text(ctx, date || 'DIGIFRAME PRESS', 40, h - 45, 'italic 32px Georgia, serif', '#291e16', w - 320, 'left');
      barcode(ctx, w - 220, h - 94, '#171611');
    },
  }),

  coquette: edition({
    label: 'Coquette', title: 'Dear Darling', colors: ['#fff1f2', '#ffcedd'], ink: '#9e3356', edge: '#fffaf6', radius: 38,
    font: 'italic bold 80px Georgia, serif',
    pattern(ctx, w, h) {
      for (let x = 0; x < w; x += 52) {
        ctx.fillStyle = '#ff9eb72a';
        ctx.fillRect(x, 0, 26, h);
      }
      for (let y = 0; y < h; y += 52) ctx.fillRect(0, y, w, 26);
      for (let y = 0; y < h; y += 22) {
        for (const x of [10, w - 10]) circle(ctx, '#fffdf9', x, y, 12);
      }
      bow(ctx, w - 78, h - 95, 44);
    },
    decorate(ctx, x, y, w) { bow(ctx, x + w - 28, y + 7, 36); },
  }),

  cinema: edition({
    label: 'Tiket Bioskop', title: 'TWO FOR ONE', colors: ['#ffcd74', '#ffad62'], ink: '#512229', edge: '#821e28',
    font: '900 78px Inter, sans-serif',
    pattern(ctx, w, h) {
      ctx.setLineDash([13, 11]);
      line(ctx, '#812229', 3, 22, 138, w - 22, 138);
      line(ctx, '#812229', 3, 22, h - 130, w - 22, h - 130);
      for (let y = 0; y < h; y += 44) {
        circle(ctx, '#51151d', 0, y, 12);
        circle(ctx, '#51151d', w, y, 12);
      }
    },
    footer(ctx, w, h, date) {
      text(ctx, 'ADMIT TWO', 55, h - 66, 'bold 41px monospace', '#651e21', w * 0.24, 'left');
      text(ctx, date || 'ROW A  •  01 + 02', w / 2, h - 66, 'bold 28px monospace', '#651e21', w * 0.34);
      barcode(ctx, w - 212, h - 92, '#651e21');
    },
  }),

  idol: edition({
    label: 'K-Pop Photocard', title: 'BIAS CLUB', colors: ['#9167ff', '#ffbde8', '#81dbff'], ink: '#301657', edge: '#ffeafa', radius: 44,
    font: 'italic 900 84px Inter, sans-serif',
    pattern(ctx, w, h) {
      for (let i = 0; i < 100; i++) stamp(ctx, (i * 463) % w, 148 + (i * 719) % (h - 288), i % 25 + 5, '#ffffffaa');
    },
    decorate(ctx, x, y, w, h) {
      stamp(ctx, x + 16, y + h - 12, 48, '#fff');
      stamp(ctx, x + 16, y + h - 12, 36, '#ff6fbd');
      stamp(ctx, x + 58, y + h - 53, 22, '#f9ff76');
    },
  }),

  racing: edition({
    label: 'Race Club', title: 'FAST LANE', colors: ['#de1e2f', '#780c19'], ink: '#fffbe6', edge: '#18181c', radius: 0,
    font: 'italic 900 84px Inter, sans-serif',
    pattern(ctx, w, h) {
      for (let x = 0; x < w; x += 22) {
        for (const y of [0, 22, h - 44, h - 22]) {
          ctx.fillStyle = (x / 22 + Math.round(y / 22)) % 2 ? '#17181d' : '#fff8e9';
          ctx.fillRect(x, y, 22, 22);
        }
      }
    },
    footer(ctx, w, h, date) {
      text(ctx, date || 'P01   /   P02', w / 2, h - 94, 'italic bold 36px sans-serif', '#fff', w - 100);
    },
  }),

  matcha: edition({
    label: 'Matcha Café', title: 'Matcha for Two', colors: ['#f7f6df', '#c5d6a0'], ink: '#2c522c', edge: '#598053', radius: 22,
    font: 'italic bold 77px Georgia, serif',
    pattern(ctx, w, h) {
      for (let y = 20; y < h; y += 32) {
        for (const x of [16, w - 16]) circle(ctx, '#638448', x, y, 4);
      }
    },
  }),

  pixel: edition({
    label: 'Pixel Love', title: 'PLAYER 1 + 2', colors: ['#131132', '#592a80'], ink: '#96fff4', edge: '#e58aff', radius: 0,
    font: 'bold 68px monospace',
    pattern(ctx, w, h) {
      for (let y = 150; y < h - 120; y += 55) line(ctx, '#9864dd66', 2, 0, y, w, y);
      for (let x = 0; x < w; x += 55) line(ctx, '#9864dd66', 2, x, 150, x, h - 120);
    },
  }),

  postcard: edition({
    label: 'Kartu Pos', title: 'Wish You Were Here', colors: ['#fff5dc', '#f3e5c6'], ink: '#234c77', edge: '#fffef3',
    font: 'italic bold 70px Georgia, serif',
    pattern(ctx, w, h) {
      for (let i = 0; i < 2; i++) {
        ctx.save();
        if (i) { ctx.translate(w, h); ctx.rotate(pi); }
        for (let x = 0; x < w; x += 58) {
          ctx.fillStyle = x % 116 ? '#d55854' : '#2d6090';
          ctx.fillRect(x, 0, 39, 17);
        }
        for (let y = 0; y < h; y += 58) {
          ctx.fillStyle = y % 116 ? '#d55854' : '#2d6090';
          ctx.fillRect(0, y, 17, 39);
        }
        ctx.restore();
      }
    },
    decorate(ctx, x, y, w, h) {
      ctx.save();
      ctx.translate(x + w - 35, y + h - 34);
      ctx.rotate(-0.4);
      ctx.strokeStyle = '#aa3927';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 49, 0, 2 * pi);
      ctx.stroke();
      text(ctx, 'AIR MAIL', 0, 0, 'bold 18px monospace', '#aa3927', 91);
      ctx.restore();
    },
  }),
};
// Lambang statis pada kedua sudut, dalam koordinat -60..60.
function emblem(ctx, motif) {
  const dark = '#191529';
  ctx.lineJoin = ctx.lineCap = 'round';
  function path(data, fill, stroke = dark, width = 4) {
    const p = new Path2D(data);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill(p);
    }
    ctx.strokeStyle = stroke;
    ctx.lineWidth = width;
    ctx.stroke(p);
  }
  switch (motif) {
    case 'volley':
      circle(ctx,dark,0,0,49);
      circle(ctx,'#fffbef',0,0,45);
      for (let i = 0; i < 3; i++) {
        path('M0 0 Q-9 -32 22 -39 Q43 -28 45 -8 Q18 -17 0 0Z', i === 0 ? '#ed6642' : '#23b8aa');
        path('M14 -7 Q15 -25 35 -27',null);
        ctx.rotate(2*pi/3);
      }
      break;
    case 'spy':
      path('M0 -52 L54 0 0 52 -54 0Z','#f5c982');
      path('M-43 0 Q0 -43 43 0 Q0 43 -43 0Z','#fff5ea');
      circle(ctx,dark,0,0,18);
      stamp(ctx,'#f5c982',0,0,14);
      break;
    case 'soccer':
      circle(ctx,dark,0,0,49);
      circle(ctx,'#eaf7ff',0,0,45);
      path('M0 -22 L21 -7 13 18 -13 18 -21 -7Z',dark);
      for (let i = 0; i < 5; i++) {
        line(ctx,dark,3,0,-21,0,-45);
        path('M-14 -43 L0 -35 14 -43 Q0 -47 -14 -43Z',dark);
        ctx.rotate(2*pi/5);
      }
      break;
    case 'wand':
      path('M-6 0 H6 V52 H-6Z','#ffb4d9','#9a4717');
      circle(ctx,'#ffee85',0,-12,41);
      circle(ctx,'#ef6896',0,-12,34);
      ctx.translate(0,-12);
      ctx.rotate(-pi/2);
      stamp(ctx,'#fff7ac',0,0,35,5);
      break;
    case 'leaf':
      path('M-52 -30 Q0 -40 52 -30 V30 Q0 40 -52 30Z', '#d0d8e6');
      for (const x of [-42, 42]) for (const y of [-19, 0, 19]) circle(ctx, dark, x, y, 3);
      path('M25 -24 L13 -15 C-11 -28 -17 -7 -26 15 L4 18 C31 17 25 -15 6 -11 C-8 -9 -7 9 5 7 Q13 5 8 -1', null, dark, 5);
      break;
    case 'blade':
      path('M0 -55 L14 -16 55 0 16 14 0 55 -14 16 -55 0 -16 -14Z', '#56627a');
      path('M0 -49 V0 L-13 -14Z M49 0 H0 L14 -13Z M0 49 V0 L13 14Z M-49 0 H0 L-14 13Z', '#eef4ff', '#eef4ff', 1);
      circle(ctx, dark, 0, 0, 10);
      circle(ctx, '#ff913c', 0, 0, 5);
      break;
    case 'hat':
      path('M-39 8 C-40 -54 40 -54 39 8Z', '#ffce56');
      for (let x = -23; x <= 23; x += 10) line(ctx, '#d58b29', 3, x, -13, x+4, -19);
      path('M-39 -6 Q0 2 39 -6 V12 H-39Z', '#e33430');
      path('M-39 6 C-104 37 104 37 39 6 Q0 16 -39 6Z', '#ffd76a');
      break;
    case 'anchor':
      circle(ctx, dark, 0, -35, 16);
      circle(ctx, '#ffda86', 0, -35, 9);
      path('M-6 -21 H6 V-12 H28 V-2 H6 V32 Q26 30 32 14 L24 10 48 1 48 28 41 23 Q30 41 0 50 Q-30 41 -41 23 L-48 28 -48 1 -24 10 -32 14 Q-26 30 -6 32Z', '#f7ebcd');
      break;
    case 'sun':
      path('M-27 -46 H27 V46 H-27Z', '#fff6dc');
      for (let i = -2; i <= 2; i++) line(ctx, dark, 2, 0, -16, i*12, 37);
      circle(ctx, '#de3734', 0, -16, 18);
      path('M-27 34 Q0 14 27 34 V46 H-27Z', '#889da0');
      break;
    case 'orb':
      circle(ctx, dark, 0, 0, 48);
      circle(ctx, '#e76211', 0, 0, 44);
      circle(ctx, '#ffb82b', -4, -5, 38);
      for (const x of [-14,14]) for (const y of [-14,14]) stamp(ctx, '#bd2411', x, y, 13, 5);
      circle(ctx, '#fff8bc', -23, -25, 7);
      break;
    case 'moon':
      path('M21 -45 A48 48 0 1 0 46 19 A40 40 0 0 1 21 -45Z', '#ffdc63', '#ae6224');
      stamp(ctx, '#fff6b9', 21, -15, 23, 5);
      break;
    case 'seal':
      for (let i = 0; i < 3; i++) {
        path('M0 -50 Q65 23 0 30 Q-49 19 0 -50Z', null, '#d0afff', 5);
        ctx.rotate(pi * 2 / 3);
      }
      circle(ctx, '#ff4785', 0, 0, 13);
      break;
  }
}

function anime(label, subtitle, colors, edge, accent, motifs, pattern) {
  return {
    ...edition({
      label, title: label.toUpperCase(), colors, edge, radius: 12,
      pattern(ctx, w, h) {
        ctx.globalAlpha = 0.32;
        pattern(ctx, w, h, accent);
      },
      header(ctx, w, title) {
        const max = titleWidth(w);
        for (const side of [0, 1]) {
          ctx.save();
          ctx.translate(side ? w-104 : 104, 83);
          ctx.rotate(side ? 0.18 : -0.18);
          ctx.scale(1.32, 1.32);
          emblem(ctx, motifs[side]);
          ctx.restore();
        }
        const font = 'italic 900 82px Inter, sans-serif';
        text(ctx, title, w/2+4, 74, font, '#171225', max);
        text(ctx, title, w/2, 68, font, '#fff8e6', max);
        text(ctx, subtitle, w/2, 130, 'bold 25px monospace', edge, max);
      },
      footer(ctx, w, h, date) {
        const y = h-71;
        for (const side of [-1, 1]) {
          const x = w/2 + side*235;
          stamp(ctx, edge, x, y, 19);
          line(ctx, edge, 4, x+side*32, y, w/2+side*(w/2-44), y);
        }
        text(ctx, date || subtitle, w/2, y, 'bold 32px monospace', '#fff8e6', 400);
      },
    }),
    anime: true,
  };
}

function rays(ctx, w, h, color) {
  for (let i = -w; i < 2*w; i += 48) {
    line(ctx, color, i % 5 ? 5 : 15, w/2, h/2, i, 0);
    line(ctx, color, 8, w/2, h/2, i, h);
  }
}

export const ANIME = {
  haikyu: anime('Haikyu!!', 'K A R A S U N O', ['#161926','#323d57','#161926'], '#ffac53', '#fb8d23', ['volley','volley'],
    (ctx,w,h,color) => {
      for (let x = 12; x < w; x += 58) line(ctx,color,3,x,0,x,h);
      for (let y = 12; y < h; y += 58) line(ctx,color,3,0,y,w,y);
    }),
  spy_family: anime('Spy × Family', 'F O R G E R', ['#164540','#458674','#233232'], '#ffdfab', '#ffcccb', ['spy','spy'],
    (ctx,w,h,color) => {
      for (let y = 0; y < h; y += 80)
        for (let x = y%160; x < w; x += 160) stamp(ctx,color,x,y,31);
    }),
  blue_lock: anime('Blue Lock', 'S T R I K E R', ['#101947','#1056bd','#061334'], '#6aeaff', '#79baff', ['soccer','soccer'],
    (ctx,w,h,color) => {
      for (let x = -h; x < w; x += 140) line(ctx,color,24,x,0,x+h,h);
    }),
  cardcaptor: anime('Cardcaptor Sakura', 'C L O W   C A R D S', ['#9b355b','#ff91ac','#9f4674'], '#ffe884', '#ffd5bd', ['wand','wand'],
    (ctx,w,h,color) => {
      for (let r = 40; r < w+h; r += 50) {
        ctx.beginPath();
        ctx.arc(w/2,h/2,r,0,2*pi);
        ctx.strokeStyle = color;
        ctx.lineWidth = 5;
        ctx.stroke();
      }
    }),
  naruto: anime('Naruto', 'K O N O H A', ['#bc390e','#ff8b24','#732322'], '#ffdc73', '#592032', ['leaf','blade'], rays),
  one_piece: anime('One Piece', 'G R A N D   L I N E', ['#09365e','#158aaa','#073152'], '#ffdc83', '#80eeff', ['hat','anchor'],
    (ctx, w, h, color) => {
      ctx.lineWidth = 4;
      ctx.strokeStyle = color;
      for (let y = 0; y < h+60; y += 40) {
        ctx.beginPath();
        for (let x = -(y%80); x < w+40; x += 80) {
          ctx.moveTo(x-40, y);
          ctx.arc(x, y, 40, pi, 2*pi);
        }
        ctx.stroke();
      }
    }),
  demon_slayer: anime('Demon Slayer', 'H I N O K A M I', ['#082924','#07191e'], '#a3ffe1', '#00edab', ['sun','sun'],
    (ctx, w, h, color) => {
      ctx.fillStyle = color;
      for (let y = 0; y < h; y += 68)
        for (let x = y%136; x < w; x += 136) ctx.fillRect(x, y, 68, 68);
    }),
  dragon_ball: anime('Dragon Ball', 'S U P E R   S A I Y A N', ['#1136a0','#2596ff','#101b6c'], '#ffb42a', '#82dfff', ['orb','orb'], rays),
  sailor_moon: anime('Sailor Moon', 'M O O N   P R I S M', ['#632d87','#ee79b7','#5c327c'], '#ffeb95', '#ffedf9', ['moon','moon'],
    (ctx, w, h, color) => {
      for (let i = 0; i < w*h/5800; i++) stamp(ctx, color, i*197%w, i*317%h, 4+i%13);
    }),
  jujutsu: anime('Jujutsu Kaisen', 'D O M A I N   E X P A N S I O N', ['#100a29','#452084','#160921'], '#ffc0de', '#9665ff', ['seal','seal'],
    (ctx, w, h, color) => {
      for (let x = -h; x < w; x += 76) {
        line(ctx, color, 4, x, 0, x+h, h);
        line(ctx, color, 2, x, h, x+h, 0);
      }
    }),
};
