// Satu pasangan di sudut atas setiap cetakan. Koordinat ilustrasi 100 × 100.
const styles = {
  aurora: ['#64eed7', 'moon', 'star'],
  picnic: ['#ef646f', 'bow', 'flower'],
  denim: ['#8bbdee', 'cap', 'glasses'],
  botanica: ['#a8cb80', 'sprout', 'tea'],
  doomsday: ['#76ff97', 'armor', 'oracle'],
  about_you: ['#babcc3', 'record', 'phones'],
  hannah: ['#ff5fce', 'singer', 'star'],
  spotify: ['#30ed88', 'phones', 'record'],
  press: ['#b9ab92', 'cap', 'camera'],
  coquette: ['#ff85a6', 'bow', 'heart'],
  cinema: ['#ff5849', 'popcorn', 'glasses'],
  idol: ['#ac72ff', 'star', 'singer'],
  racing: ['#ff3c39', 'helmet', 'flag'],
  matcha: ['#89bb5b', 'tea', 'sprout'],
  pixel: ['#51f3dc', 'pixel', 'pixel'],
  postcard: ['#4c98de', 'mail', 'cap'],
  pastel: ['#fe98c7', 'flower', 'bow'],
  mono: ['#99999f', 'camera', 'glasses'],
  film: ['#ff9e3a', 'glasses', 'camera'],
  y2k: ['#fa5ba6', 'star', 'phones'],
  night: ['#f6cb64', 'moon', 'star'],
  love: ['#ff426f', 'heart', 'mail'],
  mint: ['#42ceb6', 'sprout', 'flower'],
  neon: ['#40e6fa', 'phones', 'glasses'],
  kraft: ['#e6925c', 'camera', 'mail'],
};

const ink = '#201929';
const white = '#fffdf6';
const paths = new Map();
function paint(ctx, color, outline, width, path) {
  if (color) {
    ctx.fillStyle = color;
    ctx.fill(path);
  }
  if (outline) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = width;
    ctx.stroke(path);
  }
}
function shape(ctx, data, color, outline = ink, width = 2.6) {
  if (!paths.has(data)) paths.set(data, new Path2D(data));
  paint(ctx, color, outline, width, paths.get(data));
}
function oval(ctx, x, y, rx, ry, color, outline = null, width = 2.6) {
  const path = new Path2D();
  path.ellipse(x,y,rx,ry,0,0,2*Math.PI);
  paint(ctx,color,outline,width,path);
}
function shine(ctx,x,y,r,color) {
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(r,r);
  shape(ctx,'M0 -1 Q.12 -.1 1 0 Q.12 .1 0 1 Q-.12 .1 -1 0 Q-.12 -.1 0 -1',color,null);
  ctx.restore();
}
function gradient(ctx,...colors) {
  const g = ctx.createLinearGradient(18,16,76,82);
  colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));
  return g;
}

// Dua penjaga orisinal dengan zirah prisma dan mahkota bintang.
function guardian(ctx, role, t) {
  const glow = '#a1ff91';
  const steel = gradient(ctx,'#fff','#7baf9f','#193846','#e7ffee','#526a78');
  const jade = gradient(ctx,'#91ff8e','#19885b','#042328','#179c64');
  const pulse = Math.sin(t*3);
  ctx.save();
  ctx.translate(50,51);
  ctx.rotate(t * (role === 'oracle' ? 0.34 : -0.25));
  ctx.setLineDash([12,4,3,4]);
  oval(ctx,0,0,44,44,null,glow,1.5);
  ctx.restore();
  shape(ctx,'M4 83 L9 66 33 54 H67 L91 66 96 83 71 91 50 97 29 91Z',jade,'#c3ffb7',2);
  shape(ctx,'M7 80 L12 67 34 61 50 81 66 61 88 67 93 80 75 75 50 94 25 75Z',steel);
  ctx.save();
  ctx.translate(0,1.6*pulse);
  if (role === 'armor') {
    shape(ctx,'M14 12 L34 22 50 7 66 22 86 12 80 45 74 64 58 76 42 76 26 64 20 45Z',steel,'#d6ffde',2);
    shape(ctx,'M15 13 L43 34 50 12 57 34 85 13 72 43 50 58 28 43Z',jade);
    shape(ctx,'M23 36 L50 48 77 36 68 55 50 65 32 55Z','#081423');
    shape(ctx,'M28 44 L46 50 42 54 33 51Z M72 44 L54 50 58 54 67 51Z',glow,null);
    shape(ctx,'M34 65 L50 54 66 65 56 74 44 74Z',steel);
    shape(ctx,'M50 56 V73 M42 63 L45 70 M58 63 L55 70',null,ink,1.8);
  } else {
    shape(ctx,'M10 69 Q21 53 20 34 Q22 14 50 6 Q78 14 80 34 Q80 53 90 69 L66 78 H34Z',jade,'#caffc0',2);
    shape(ctx,'M23 50 Q25 32 50 21 Q75 32 77 50 L67 68 50 76 33 68Z','#080e20',steel,4);
    shape(ctx,'M32 48 Q39 44 46 51 Q36 58 32 48 M68 48 Q61 44 54 51 Q64 58 68 48',glow,null);
    shape(ctx,'M31 59 L46 69 36 66Z M69 59 L54 69 64 66Z',steel,null);
    shape(ctx,'M14 33 L35 33 50 17 65 33 86 33 63 39 50 30 37 39Z',steel);
    shine(ctx,50,24,10,glow);
  }
  ctx.restore();
  oval(ctx,50,84,9,9,ink,glow,1);
  shine(ctx,50,84,7+pulse*2,glow);
  for (let i=0;i<3;i++) shine(ctx,9+i*40,35+19*Math.sin(t*2+i),4+2*Math.sin(t*3+i),white);
}

function friend(ctx,role,color,right,t,mono) {
  const dark = right && mono;
  const fur = dark ? '#534f59' : right ? '#ffcc8e' : white;
  const eyes = dark ? white : ink;
  const blush = mono ? '#bcadb2' : '#ff9ba8';
  const soft = gradient(ctx,white,color,color);
  const bob = Math.sin(t*2.6);
  if (role === 'pixel') {
    ctx.translate(0,4*bob);
    const rows = ['00100000100','00010001000','00111111100','01111111110','11100100111','11111111111','10111111101','10100000101','00011011000'];
    rows.forEach((row,j)=>[...row].forEach((bit,i)=>{
      if (bit === '0') return;
      ctx.fillStyle = j === 3 && i === 3 ? white : right ? '#ff62ad' : color;
      ctx.fillRect(6+i*8,13+j*8,8.1,8.1);
    }));
    return;
  }
  oval(ctx,50,76,28,20,soft,ink);
  ctx.save();
  ctx.translate(50,53+bob*1.6);
  ctx.rotate(0.065*bob);
  ctx.translate(-50,-53);
  if (right) {
    for(const x of [26,74]) {
      oval(ctx,x,28,16,16,fur,ink);
      oval(ctx,x,28,9,9,blush);
    }
  } else {
    shape(ctx,'M15 48 Q9 9 19 12 L42 28 H58 L81 12 Q91 9 85 48Z',fur);
    shape(ctx,'M19 35 L19 20 34 31Z M81 35 L81 20 66 31Z',blush,null);
  }
  shape(ctx,'M15 41 C5 67 21 80 50 80 S95 67 85 41 Q76 25 50 25 Q24 25 15 41',fur);
  for(const x of [34,66]) {
    const blink = Math.cos(t*1.85) < -0.989;
    oval(ctx,x,51,4.6,blink ? 1 : 6,eyes);
    if (!blink) oval(ctx,x+1,49,1.6,1.6,fur);
    oval(ctx,x+(x-50)*0.35,61,6,3,blush);
  }
  shape(ctx,'M43 61 Q47 66 50 60 Q53 66 57 61',null,eyes,2.1);
  oval(ctx,50,58,2.5,1.6,eyes);
  if (role === 'phones' || role === 'singer') {
    shape(ctx,'M10 50 C5 -2 95 -2 90 50',null,ink,8);
    shape(ctx,'M10 50 C5 -2 95 -2 90 50',null,color,4);
    for(const x of [11,89]) oval(ctx,x,53,8,15,soft,ink);
    if (role === 'singer') {
      shape(ctx,'M88 61 Q84 74 65 67',null,ink,3);
      oval(ctx,64,67,6,4,ink);
    }
  } else if (role === 'helmet') {
    shape(ctx,'M9 52 Q7 8 50 8 Q93 8 91 52 L78 76 H22Z',soft);
    shape(ctx,'M43 10 H57 L60 45 H40Z',white,null);
    shape(ctx,'M14 42 H86 L79 63 H21Z',gradient(ctx,'#172038','#486480','#121021'));
    shape(ctx,'M37 44 L29 60 M45 44 L37 60',null,white,3);
  } else if (role === 'glasses') {
    shape(ctx,'M17 45 H83 Q82 72 56 58 L50 48 44 58 Q18 72 17 45Z',ink);
    shape(ctx,'M34 48 L27 55 M67 48 L60 55',null,white,2);
  } else if (role === 'cap') {
    shape(ctx,'M13 37 Q9 12 43 10 Q74 5 84 30 L88 36Z',soft);
    shape(ctx,'M15 35 Q61 22 95 36 Q83 45 52 39Z',color);
  } else if (role === 'bow') {
    shape(ctx,'M31 28 Q0 -3 11 33 Q11 53 33 35 Q67 52 52 18 Q49 10 31 28Z',soft);
    oval(ctx,32,31,7,7,color,ink);
  } else if (role === 'flower') {
    for(let i=0;i<5;i++) oval(ctx,28+11*Math.cos(i*1.257),26+11*Math.sin(i*1.257),8,8,color,ink,1.4);
    oval(ctx,28,26,7,7,'#ffe774',ink,1.7);
  } else if (role === 'sprout' || role === 'tea') {
    shape(ctx,'M50 26 Q20 28 24 7 Q43 5 50 22 Q54 3 78 6 Q76 25 50 26Z',soft);
  } else if (role === 'moon') {
    shape(ctx,'M36 7 Q18 33 53 31 Q35 49 21 29 Q14 12 36 7Z',color);
  } else if (role === 'star') {
    shape(ctx,'M29 4 L36 17 51 19 40 30 42 44 29 37 15 44 18 30 7 19 22 17Z','#ffeb65');
    shine(ctx,29,22,8,white);
  }
  ctx.restore();
  drawProp(ctx,role,color,t);
  for(const x of [29,71]) oval(ctx,x,84,8,7,fur,ink,2);
  shine(ctx,90,24,6+2*bob,color);
  shine(ctx,9,70,5-bob,color);
}

function drawProp(ctx,role,color,t) {
  switch(role) {
    case 'camera':
      shape(ctx,'M31 72 H42 L45 67 H55 L58 72 H69 V95 H31Z',color);
      oval(ctx,50,83,10,10,ink,white,2);
      oval(ctx,53,80,3,3,white);
      if (Math.sin(t*3)>0.7) shine(ctx,62,74,10,white);
      break;
    case 'record':
      oval(ctx,50,80,17,17,'#22212b',white,1.5);
      oval(ctx,50,80,12,12,null,'#656575',1.5);
      oval(ctx,50,80,7,7,color);
      oval(ctx,50,80,2,2,white);
      oval(ctx,50+12*Math.cos(t*3),80+12*Math.sin(t*3),2,2,white);
      break;
    case 'tea':
      shape(ctx,'M60 79 Q83 72 63 92 H57Z',white);
      shape(ctx,'M33 75 H67 Q66 97 50 97 Q34 97 33 75Z',white);
      oval(ctx,50,75,17,4,color,ink,1.8);
      break;
    case 'popcorn':
      for (const x of [37,45,55,64]) oval(ctx,x,72,7,7,'#fff2ae',ink,1.6);
      shape(ctx,'M31 74 H69 L63 96 H37Z',white);
      shape(ctx,'M37 76 L41 94 H46 L44 76Z M54 76 V94 H60 L63 76Z',color,null);
      break;
    case 'mail':
      shape(ctx,'M30 73 H70 V96 H30Z',white);
      shape(ctx,'M30 73 L50 87 70 73Z',color);
      break;
    case 'heart':
      shape(ctx,'M50 97 C6 71 44 58 50 75 C56 58 94 71 50 97Z',color);
      oval(ctx,41,75,3,2,white);
      break;
    case 'flag':
      for(let i=0;i<4;i++) for(let j=0;j<3;j++) {
        ctx.fillStyle = (i+j)%2 ? white : ink;
        ctx.fillRect(34+i*8,71+j*8,8,8);
      }
      break;
    default:
      shine(ctx,50,87,8,white);
  }
}

function characterMargin(width) {
  return Math.min(248, width * 0.235);
}

export function titleWidth(width, theme) {
  const margin = theme === 'plain' ? 50 : characterMargin(width);
  return width - 2 * margin;
}

// Hanya dua sudut yang digambar ulang. Jepretan, judul, dan stiker tetap statis.
export function drawCharacters(ctx, theme, width, animate) {
  const style = styles[theme];
  if (!Object.hasOwn(styles, theme)) return;
  const [color,left,right] = style;
  const margin = characterMargin(width);
  const size = Math.min(208,margin-22);
  const scale = ctx.getTransform().a;
  const canvas = ctx.canvas;
  const live = animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const edge = Math.ceil(margin * scale);
  const height = Math.ceil(222 * scale);
  const backing = live && document.createElement('canvas');
  if (live) {
    backing.width = edge*2;
    backing.height = height;
    const bg = backing.getContext('2d');
    bg.drawImage(canvas,0,0);
    bg.drawImage(canvas,canvas.width-edge,0,edge,height,edge,0,edge,height);
  }
  function draw(time) {
    ctx.save();
    ctx.lineJoin = ctx.lineCap = 'round';
    for (const side of [0,1]) {
      ctx.save();
      const t = time + side*1.4;
      const x = side ? width-margin/2 : margin/2;
      ctx.translate(x,107+3*Math.sin(t*2));
      ctx.rotate((side ? 1 : -1)*0.075+0.03*Math.sin(t*2));
      ctx.scale(size/100,size/100);
      ctx.translate(-50,-50);
      if (theme === 'doomsday') guardian(ctx,side ? right : left,t);
      else friend(ctx,side ? right : left,color,side,t,theme === 'mono' || theme === 'about_you' || theme === 'press');
      ctx.restore();
    }
    ctx.restore();
  }
  draw(0);
  if (!live) return;
  let last = 0;
  function tick(now) {
    if (!canvas.isConnected || canvas.closest('[hidden], dialog:not([open])')) return;
    if (now-last >= 65 && !canvas.closest('[inert]') && (canvas.closest('dialog') || !document.querySelector('dialog[open]'))) {
      last = now;
      ctx.save();
      ctx.resetTransform();
      for (const i of [0,1]) ctx.drawImage(backing,i*edge,0,edge,height,i*(canvas.width-edge),0,edge,height);
      ctx.restore();
      draw(now/1000);
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}
