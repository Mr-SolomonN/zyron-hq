// Zyron HQ character renderer: Y2K streetwear game avatars.
// The SVG is built ONLY from the whitelisted options below (normalize() drops
// anything else), so a saved avatar from the database can never inject markup.
window.Avatar = (() => {
  const INK = '#0B0A2E';
  const GOLD = '#E8B530';
  const SILVER = '#D9DCE4';

  const SKIN = [
    { id: 's1', name: 'Deep ebony', c: '#3A2017' }, { id: 's2', name: 'Espresso', c: '#4D2A1C' },
    { id: 's3', name: 'Mahogany', c: '#643922' }, { id: 's4', name: 'Chestnut', c: '#7E4A2B' },
    { id: 's5', name: 'Caramel', c: '#9A6137' }, { id: 's6', name: 'Honey', c: '#B97C4C' },
    { id: 's7', name: 'Golden', c: '#D29A6A' }
  ];
  const HAIR_COLORS = [
    { id: 'black', name: 'Jet black', c: '#1A1311' }, { id: 'frosted', name: 'Frosted tips', c: '#1A1311' },
    { id: 'brown', name: 'Dark brown', c: '#3B2418' }, { id: 'honey', name: 'Honey blonde', c: '#C48A3E' },
    { id: 'platinum', name: 'Bleached', c: '#E6D7AE' }, { id: 'burgundy', name: 'Burgundy', c: '#7A1F35' },
    { id: 'blue', name: 'Zyron blue', c: '#1601FA' }, { id: 'pink', name: 'Pink', c: '#F27BAA' }
  ];
  const COLORS = [
    { id: 'blue', name: 'Zyron blue', c: '#1601FA' }, { id: 'white', name: 'White', c: '#FFFFFF' },
    { id: 'black', name: 'Black', c: '#17161F' }, { id: 'cream', name: 'Cream', c: '#FFFAEE' },
    { id: 'silver', name: 'Chrome', c: '#C9CDD6' }, { id: 'babyblue', name: 'Baby blue', c: '#9FD3FF' },
    { id: 'lilac', name: 'Lilac', c: '#C3A6FF' }, { id: 'pink', name: 'Pink', c: '#FF8FB8' },
    { id: 'red', name: 'Red', c: '#E5383B' }, { id: 'orange', name: 'Orange', c: '#FF7A1A' },
    { id: 'yellow', name: 'Yellow', c: '#FFC93C' }, { id: 'lime', name: 'Lime', c: '#B8F24A' },
    { id: 'green', name: 'Green', c: '#2BB673' }, { id: 'olive', name: 'Olive', c: '#66753A' },
    { id: 'denim', name: 'Denim', c: '#3E5C9A' }, { id: 'lightwash', name: 'Light wash', c: '#9DBDE6' },
    { id: 'wheat', name: 'Wheat', c: '#C9902F' }, { id: 'brown', name: 'Brown', c: '#6B4226' }
  ];
  // p = [style, drip, street cred] points, just for fun
  const HATS = [
    { id: 'none', name: 'No hat', p: [0, 0, 0] }, { id: 'fitted', name: 'Fitted cap', p: [3, 4, 4] },
    { id: 'backwards', name: 'Cap, backwards', p: [3, 3, 5] }, { id: 'trucker', name: 'Trucker cap', p: [4, 3, 3] },
    { id: 'beanie', name: 'Beanie', p: [2, 3, 4] }, { id: 'jester', name: 'Jester beanie', p: [5, 4, 3] },
    { id: 'trapper', name: 'Trapper hat', p: [4, 4, 3] }, { id: 'bandana', name: 'Bandana', p: [3, 3, 5] },
    { id: 'durag', name: 'Durag', p: [3, 5, 5] }
  ];
  const HAIR = [
    { id: 'cornrows', name: 'Cornrows', p: [4, 3, 5] }, { id: 'waves', name: '360 waves', p: [3, 4, 5] },
    { id: 'twists', name: 'Twists', p: [3, 3, 4] }, { id: 'afro', name: 'Afro', p: [4, 3, 4] },
    { id: 'hightop', name: 'High-top fade', p: [3, 4, 4] }, { id: 'locs', name: 'Locs', p: [4, 4, 5] },
    { id: 'braids', name: 'Box braids', p: [5, 4, 4] }, { id: 'puffs', name: 'Afro puffs', p: [4, 3, 3] },
    { id: 'bun', name: 'Slick bun', p: [4, 4, 3] }, { id: 'bantu', name: 'Bantu knots', p: [5, 3, 3] },
    { id: 'buzz', name: 'Low cut', p: [2, 3, 3] }
  ];
  const MOODS = [
    { id: 'grin', name: 'Big grin', p: [2, 2, 2] }, { id: 'smirk', name: 'Smirk', p: [1, 3, 2] },
    { id: 'mean', name: 'Mean mug', p: [1, 2, 4] }, { id: 'chill', name: 'Unbothered', p: [1, 3, 3] }
  ];
  const FACE = [
    { id: 'none', name: 'Clean shaven', p: [1, 1, 1] }, { id: 'stubble', name: 'Stubble', p: [1, 1, 2] },
    { id: 'mustache', name: 'Moustache', p: [2, 1, 2] }, { id: 'goatee', name: 'Goatee', p: [2, 2, 2] },
    { id: 'beard', name: 'Full beard', p: [2, 2, 3] }
  ];
  const TOPS = [
    { id: 'tee', name: 'Oversized graphic tee', p: [3, 3, 4] }, { id: 'layered', name: 'Tee over long sleeve', p: [4, 3, 4] },
    { id: 'jersey', name: 'Throwback jersey', p: [4, 4, 5] }, { id: 'hoodie', name: 'Baggy hoodie', p: [3, 3, 4] },
    { id: 'velour', name: 'Velour tracksuit', p: [5, 5, 3] }, { id: 'puffer', name: 'Bubble jacket', p: [4, 5, 4] },
    { id: 'flame', name: 'Flame shirt', p: [5, 4, 3] }
  ];
  const BOTTOMS = [
    { id: 'jeans', name: 'Mega baggy jeans', p: [4, 4, 5] }, { id: 'flames', name: 'Flame jeans', p: [5, 5, 4] },
    { id: 'cargo', name: 'Baggy cargos', p: [3, 4, 4] }, { id: 'trackpants', name: 'Track pants', p: [3, 3, 4] },
    { id: 'jorts', name: 'Long jorts', p: [3, 3, 4] }
  ];
  const SHOES = [
    { id: 'skate', name: 'Puffy skate shoes', p: [4, 4, 4] }, { id: 'lows', name: 'Classic lows', p: [3, 4, 5] },
    { id: 'hightops', name: 'High-tops', p: [4, 4, 4] }, { id: 'boots', name: 'Work boots', p: [3, 4, 5] },
    { id: 'slides', name: 'Slides and socks', p: [2, 3, 4] }
  ];
  const EYES = [
    { id: 'none', name: 'No shades', p: [0, 0, 0] }, { id: 'shield', name: 'Shield shades', p: [4, 4, 3] },
    { id: 'oval', name: 'Slim ovals', p: [3, 3, 3] }, { id: 'tinted', name: 'Blue tints', p: [3, 3, 2] }
  ];
  const NECK = [
    { id: 'none', name: 'Nothing', p: [0, 0, 0] }, { id: 'chain', name: 'Gold chain', p: [2, 3, 3] },
    { id: 'pendant', name: 'Star pendant', p: [3, 3, 2] }, { id: 'headphones', name: 'Headphones', p: [3, 3, 3] },
    { id: 'phone', name: 'Flip phone lanyard', p: [4, 3, 2] }
  ];
  const EARS = [
    { id: 'none', name: 'No earrings', p: [0, 0, 0] }, { id: 'studs', name: 'Iced studs', p: [2, 3, 2] },
    { id: 'hoops', name: 'Gold hoops', p: [2, 2, 2] }
  ];
  const EXTRA = [
    { id: 'none', name: 'Nothing', p: [0, 0, 0] }, { id: 'grillz', name: 'Gold grillz', p: [2, 4, 4] },
    { id: 'wallet', name: 'Wallet chain', p: [3, 2, 3] }, { id: 'bands', name: 'Wristbands', p: [2, 2, 3] }
  ];

  const SLOTS = [
    { key: 'hat', label: 'Headwear', group: 'Head', opts: HATS },
    { key: 'hatColor', label: 'Headwear colour', group: 'Head', opts: COLORS, swatch: true },
    { key: 'hair', label: 'Hairstyle', group: 'Head', opts: HAIR },
    { key: 'hairColor', label: 'Hair colour', group: 'Head', opts: HAIR_COLORS, swatch: true },
    { key: 'skin', label: 'Skin tone', group: 'Face', opts: SKIN, swatch: true },
    { key: 'mood', label: 'Expression', group: 'Face', opts: MOODS },
    { key: 'face', label: 'Facial hair', group: 'Face', opts: FACE },
    { key: 'top', label: 'Top', group: 'Fit', opts: TOPS },
    { key: 'topColor', label: 'Top colour', group: 'Fit', opts: COLORS, swatch: true },
    { key: 'bottom', label: 'Bottoms', group: 'Fit', opts: BOTTOMS },
    { key: 'bottomColor', label: 'Bottoms colour', group: 'Fit', opts: COLORS, swatch: true },
    { key: 'shoes', label: 'Kicks', group: 'Fit', opts: SHOES },
    { key: 'shoeColor', label: 'Kicks colour', group: 'Fit', opts: COLORS, swatch: true },
    { key: 'eyes', label: 'Shades', group: 'Swag', opts: EYES },
    { key: 'neck', label: 'Neck', group: 'Swag', opts: NECK },
    { key: 'ears', label: 'Earrings', group: 'Swag', opts: EARS },
    { key: 'extra', label: 'Extra', group: 'Swag', opts: EXTRA }
  ];

  const DEFAULTS = {
    hat: 'fitted', hatColor: 'black', hair: 'cornrows', hairColor: 'black', skin: 's3', mood: 'grin', face: 'none',
    top: 'tee', topColor: 'red', bottom: 'jeans', bottomColor: 'black', shoes: 'skate', shoeColor: 'white',
    eyes: 'none', neck: 'chain', ears: 'studs', extra: 'none'
  };

  const find = (slot, id) => slot.opts.find((o) => o.id === id);
  function normalize(av) {
    const out = {}, src = av && typeof av === 'object' ? av : {};
    for (const s of SLOTS) out[s.key] = find(s, src[s.key]) ? src[s.key] : DEFAULTS[s.key];
    return out;
  }
  function random() {
    const out = {};
    for (const s of SLOTS) out[s.key] = s.opts[Math.floor(Math.random() * s.opts.length)].id;
    if (Math.random() < 0.35) out.hat = 'none';
    return out;
  }
  function stats(av) {
    const a = normalize(av), t = [0, 0, 0];
    for (const s of SLOTS) { const o = find(s, a[s.key]); if (o && o.p) for (let i = 0; i < 3; i++) t[i] += o.p[i]; }
    if ([a.topColor, a.bottomColor, a.shoeColor, a.hatColor].includes('blue')) t[0] += 2;
    const sc = (n) => Math.max(1, Math.min(20, Math.round(n / 2.6)));
    return { style: sc(t[0]), drip: sc(t[1]), cred: sc(t[2]) };
  }

  // ---- colour + drawing helpers -----------------------------------------
  const hex2rgb = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const rgb2hex = (r, g, b) => '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const shade = (h, amt) => { const [r, g, b] = hex2rgb(h); const f = amt < 0 ? (v) => v * (1 + amt) : (v) => v + (255 - v) * amt; return rgb2hex(f(r), f(g), f(b)); };
  const lum = (h) => { const c = hex2rgb(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const isLight = (h) => lum(h) > 0.45;
  const contrast = (h) => (isLight(h) ? INK : '#FFFAEE');
  const accentFor = (h) => (h.toUpperCase() === '#1601FA' ? '#FFFAEE' : isLight(h) ? '#1601FA' : '#FFFAEE');
  const col = (list, id) => (list.find((o) => o.id === id) || list[0]).c;
  const P = (d, fill, stroke = INK, sw = 3, extra = '') =>
    `<path d="${d}" fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width="${sw}"` : ''} stroke-linejoin="round" stroke-linecap="round"${extra}/>`;
  const limb = (x1, y1, x2, y2, w, fill, outline = true) =>
    (outline ? `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${INK}" stroke-width="${w + 6}" stroke-linecap="round"/>` : '') +
    `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${fill}" stroke-width="${w}" stroke-linecap="round"/>`;
  const poly = (pts) => 'M' + pts.map((p) => p.join(',')).join(' L') + 'Z';
  const mirror = (pts) => pts.map(([x, y]) => [240 - x, y]);
  const STAR = 'M0,-10 C0.6,-4.3 3,-1 7.1,0 C3,1 0.6,4.3 0,10 C-0.6,4.3 -3,1 -7.1,0 C-3,-1 -0.6,-4.3 0,-10Z';
  const star = (x, y, s, fill, rot = 0) => `<path d="${STAR}" fill="${fill}" transform="translate(${x} ${y}) rotate(${rot}) scale(${s})"/>`;
  function scallopEllipse(cx, cy, rx, ry, r, n, fill) {
    let b = '';
    for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 2; b += `<circle cx="${(cx + rx * Math.cos(t)).toFixed(1)}" cy="${(cy + ry * Math.sin(t)).toFixed(1)}" r="${r}" fill="${fill}" stroke="${INK}" stroke-width="3"/>`; }
    return b + `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}"/>`;
  }

  // ---- head (drawn in its own 240-wide space, then scaled onto the body) --
  const HEAD = 'M77,94 C77,60 97,44 120,44 C143,44 163,60 163,94 C163,126 145,146 120,146 C95,146 77,126 77,94Z';
  const CAP = 'M78,100 C76,56 98,38 120,38 C142,38 164,56 162,100 C156,80 146,70 134,68 Q120,74 106,68 C94,70 84,80 78,100Z';
  const HAIRLINE = 'M78,100 C84,80 94,70 106,68 Q120,74 134,68 C146,70 156,80 162,100';
  const TIGHT = 'M78,96 C76,58 98,42 120,42 C142,42 164,58 162,96 C156,80 146,72 134,70 Q120,74 106,70 C94,72 84,80 78,96Z';
  const HEAD_T = 'translate(120 70) scale(.66) translate(-120 -95)';

  function hair(a) {
    const hc = col(HAIR_COLORS, a.hairColor);
    const frost = a.hairColor === 'frosted';
    const hd = shade(hc, -0.35);
    const hl = frost ? '#F2D27A' : shade(hc, 0.3);
    const hat = a.hat !== 'none';
    const capSoft = P(CAP, hc, '') + P(HAIRLINE, 'none');
    let back = '', front = '';
    const strands = (loc) => {
      const w = loc ? 10 : 7, step = loc ? 9 : 7, end = loc ? 206 : 238;
      let b = '', f = '';
      for (let x = 74; x <= 166; x += step) {
        const x2 = x + (((x * 7) % 9) - 4) + (x < 120 ? -6 : 6), y2 = end - ((x * 13) % 18);
        b += limb(x, 70, x2, y2, w, hc) + `<line x1="${x}" y1="80" x2="${x2}" y2="${y2 - 8}" stroke="${hd}" stroke-width="${loc ? 3 : 2}" stroke-dasharray="${loc ? '2 7' : '3 3'}" stroke-linecap="round"/>`;
        if (frost) b += `<line x1="${x2 - (x2 - x) * 0.25}" y1="${y2 - (y2 - 70) * 0.25}" x2="${x2}" y2="${y2}" stroke="${hl}" stroke-width="${w}" stroke-linecap="round"/>`;
      }
      const fs = loc ? [[82, 80, 76, 196], [92, 76, 90, 204]] : [[82, 80, 74, 226], [90, 78, 86, 232]];
      for (const [x1, y1, x2, y2] of fs) {
        f += limb(x1, y1, x2, y2, w, hc) + limb(240 - x1, y1, 240 - x2, y2, w, hc);
        f += `<line x1="${x1}" y1="${y1 + 10}" x2="${x2}" y2="${y2 - 6}" stroke="${hd}" stroke-width="2" stroke-dasharray="${loc ? '2 7' : '3 3'}"/><line x1="${240 - x1}" y1="${y1 + 10}" x2="${240 - x2}" y2="${y2 - 6}" stroke="${hd}" stroke-width="2" stroke-dasharray="${loc ? '2 7' : '3 3'}"/>`;
      }
      f += `<rect x="${fs[1][2] - 5}" y="${fs[1][3] - 26}" width="10" height="6" rx="2" fill="${GOLD}" stroke="${INK}" stroke-width="1.5"/><rect x="${240 - fs[0][2] - 5}" y="${fs[0][3] - 30}" width="10" height="6" rx="2" fill="${GOLD}" stroke="${INK}" stroke-width="1.5"/>`;
      return { b, f };
    };
    switch (a.hair) {
      case 'afro': {
        if (hat) { back = scallopEllipse(120, 100, 60, 26, 11, 20, hc); break; }
        back = scallopEllipse(120, 80, 64, 58, 13, 28, hc);
        for (let i = 0; i < 16; i++) { const x = 72 + ((i * 37) % 96), y = 40 + ((i * 23) % 70); back += `<path d="M${x},${y} q4,-4 8,0" fill="none" stroke="${frost ? hl : hd}" stroke-width="2" stroke-linecap="round"/>`; }
        front = capSoft;
        break;
      }
      case 'puffs':
        if (hat) break;
        back = scallopEllipse(76, 48, 24, 22, 9, 16, hc) + scallopEllipse(164, 48, 24, 22, 9, 16, hc);
        front = P(TIGHT, hc) + `<path d="M120,43 L120,58" stroke="${hd}" stroke-width="2"/><ellipse cx="94" cy="58" rx="6" ry="4" fill="#1601FA" stroke="${INK}" stroke-width="2"/><ellipse cx="146" cy="58" rx="6" ry="4" fill="#1601FA" stroke="${INK}" stroke-width="2"/>`;
        break;
      case 'hightop': {
        if (hat) break;
        front = P('M80,98 L77,26 Q77,8 96,7 L144,7 Q163,8 163,26 L160,98 C152,82 140,72 128,70 Q120,73 112,70 C100,72 88,82 80,98Z', hc);
        if (frost) front += P('M78,22 Q77,8 96,7 L144,7 Q163,8 162,22 L162,30 L78,30Z', hl, '');
        for (let x = 86; x <= 154; x += 7) front += `<path d="M${x},${14 + ((x * 3) % 5)} L${x + 1},${52 + ((x * 7) % 8)}" stroke="${shade(hc, 0.3)}" stroke-width="1.6" stroke-linecap="round" opacity=".55"/>`;
        front += `<path d="M92,68 L101,46" stroke="${shade(col(SKIN, a.skin), 0.15)}" stroke-width="2.5" stroke-linecap="round"/>`;
        break;
      }
      case 'waves':
        if (hat) break;
        front = P(TIGHT, hc) + ['M92,74 Q120,56 148,74', 'M98,62 Q120,48 142,62', 'M86,88 Q94,78 104,76', 'M154,88 Q146,78 136,76', 'M108,52 Q120,46 132,52']
          .map((d) => `<path d="${d}" fill="none" stroke="${hl}" stroke-width="2" stroke-linecap="round"/>`).join('');
        break;
      case 'buzz':
        if (hat) break;
        front = P('M79,92 C78,60 98,46 120,46 C142,46 162,60 161,92 C156,80 146,74 134,72 Q120,75 106,72 C94,74 84,80 79,92Z', hc);
        for (let i = 0; i < 30; i++) front += `<circle cx="${88 + ((i * 29) % 64)}" cy="${54 + ((i * 13) % 20)}" r="0.9" fill="${hl}"/>`;
        break;
      case 'twists': {
        if (hat) break;
        back = scallopEllipse(120, 58, 50, 30, 10, 22, hc);
        front = capSoft;
        for (let r = 0; r < 3; r++) for (let i = 0; i < 6 - (r === 0 ? 1 : 0); i++) {
          const x = 88 + i * 13 + (r % 2) * 6, y = 36 + r * 12;
          front += `<circle cx="${x}" cy="${y}" r="6" fill="${frost && r === 0 ? hl : hc}" stroke="${hd}" stroke-width="1.6"/><path d="M${x - 2},${y} a2,2 0 1,1 2,2" fill="none" stroke="${hl}" stroke-width="1.4"/>`;
        }
        break;
      }
      case 'locs':
      case 'braids': {
        const r = strands(a.hair === 'locs');
        back = r.b;
        front = (hat ? '' : capSoft) + r.f;
        if (!hat && a.hair === 'braids') front += ['M96,70 L100,44', 'M120,72 L120,40', 'M144,70 L140,44'].map((d) => `<path d="${d}" stroke="${hd}" stroke-width="1.6" fill="none"/>`).join('');
        break;
      }
      case 'cornrows': {
        back = limb(104, 120, 100, 196, 8, hc) + limb(136, 120, 140, 196, 8, hc);
        if (hat) break;
        front = P(TIGHT, hd);
        for (let i = 0; i < 6; i++) {
          const x0 = 88 + i * 12.8;
          const d = `M${x0.toFixed(1)},${(74 - Math.abs(x0 - 120) * 0.18).toFixed(1)} Q${(x0 + (x0 - 120) * 0.12).toFixed(1)},54 ${(120 + (x0 - 120) * 0.55).toFixed(1)},44`;
          front += `<path d="${d}" fill="none" stroke="${hc}" stroke-width="8" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${hl}" stroke-width="3" stroke-dasharray="2 3" stroke-linecap="round"/>`;
        }
        break;
      }
      case 'bantu':
        if (hat) break;
        front = P(TIGHT, hc);
        for (const [x, y] of [[90, 62], [106, 46], [134, 46], [150, 62], [120, 64]])
          front += `<circle cx="${x}" cy="${y}" r="11" fill="${hc}" stroke="${INK}" stroke-width="3"/><path d="M${x - 5},${y + 1} a5,5 0 1,1 5,5 a2.5,2.5 0 1,1 -2.5,-2.5" fill="none" stroke="${hl}" stroke-width="1.8" stroke-linecap="round"/>`;
        break;
      case 'bun':
        if (hat) break;
        front = `<circle cx="120" cy="30" r="17" fill="${hc}" stroke="${INK}" stroke-width="3"/><path d="M106,34 Q120,24 134,34" fill="none" stroke="${hl}" stroke-width="2"/>` +
          P(TIGHT, hc) + `<path d="M104,46 Q120,40 136,46" fill="none" stroke="${hl}" stroke-width="1.8"/>` +
          `<path d="M82,90 q3,-8 9,-6 q-6,2 -4,7 M158,90 q-3,-8 -9,-6 q6,2 4,7" fill="none" stroke="${hc}" stroke-width="2.4" stroke-linecap="round"/>`;
        break;
    }
    return { back, front };
  }

  function hatSvg(a) {
    if (a.hat === 'none') return { back: '', front: '' };
    const c = col(COLORS, a.hatColor), d = shade(c, -0.28), x = contrast(c), ac = accentFor(c);
    const crown = 'M72,92 C70,50 94,30 120,30 C146,30 170,50 168,92Z';
    const brim = P('M62,90 Q120,74 178,90 Q182,104 168,106 Q120,94 72,106 Q58,104 62,90Z', d);
    switch (a.hat) {
      case 'fitted':
        return { back: '', front: P(crown, c) + `<path d="M120,32 L120,88 M97,40 Q101,64 99,90 M143,40 Q139,64 141,90" fill="none" stroke="${d}" stroke-width="2"/><circle cx="120" cy="30" r="4.5" fill="${d}" stroke="${INK}" stroke-width="2"/>` +
          star(120, 64, 1.7, ac, 8) + brim + `<circle cx="152" cy="97" r="6" fill="${GOLD}" stroke="${INK}" stroke-width="1.6"/><circle cx="152" cy="97" r="2.4" fill="#fff" opacity=".7"/>` };
      case 'backwards':
        return { back: '', front: P(crown, c) + `<path d="M84,36 Q120,18 156,36" fill="none" stroke="${d}" stroke-width="7" stroke-linecap="round"/>` +
          P('M102,92 Q102,66 120,64 Q138,66 138,92Z', col(HAIR_COLORS, a.hairColor), INK, 2.5) +
          `<rect x="100" y="84" width="40" height="7" rx="3" fill="${d}" stroke="${INK}" stroke-width="2"/>` + [106, 112, 118, 124, 130].map((xx) => `<circle cx="${xx + 2}" cy="87.5" r="1.3" fill="${x}"/>`).join('') };
      case 'trucker': {
        let mesh = '';
        for (let yy = 46; yy < 90; yy += 6) for (let xx = 76; xx < 166; xx += 6) if (xx < 92 || xx > 148) mesh += `<circle cx="${xx}" cy="${yy}" r="1.1" fill="${d}"/>`;
        return { back: '', front: P(crown, c) + mesh + P('M92,90 C92,52 104,36 120,36 C136,36 148,52 148,90Z', '#FFFFFF', INK, 2.5) + star(120, 66, 1.6, '#1601FA', -6) + brim };
      }
      case 'beanie': {
        let ribs = '';
        for (let xx = 78; xx <= 162; xx += 7) ribs += `<path d="M${xx},80 L${xx},96" stroke="${d}" stroke-width="2"/>`;
        return { back: '', front: P('M74,92 C72,40 98,24 120,24 C142,24 168,40 166,92Z', c) + P('M71,78 L169,78 L169,98 L71,98Z', c) + ribs + `<rect x="112" y="82" width="16" height="10" rx="2" fill="#fff" stroke="${INK}" stroke-width="1.5"/>` };
      }
      case 'jester': {
        const c2 = isLight(c) ? '#17161F' : '#FFFFFF';
        return { back: '', front:
          P('M84,64 C64,34 40,30 28,62 C42,52 56,56 72,80Z', c) + P('M156,64 C176,34 200,30 212,62 C198,52 184,56 168,80Z', c2) +
          `<circle cx="28" cy="66" r="7" fill="${SILVER}" stroke="${INK}" stroke-width="2.5"/><circle cx="212" cy="66" r="7" fill="${SILVER}" stroke="${INK}" stroke-width="2.5"/>` +
          P('M74,92 C72,42 98,26 120,26 L120,92Z', c) + P('M120,26 C142,26 168,42 166,92 L120,92Z', c2) +
          P('M71,80 L120,80 L120,98 L71,98Z', c2) + P('M120,80 L169,80 L169,98 L120,98Z', c) };
      }
      case 'trapper': {
        const fur = '#F4EFE3';
        const flap = 'M70,88 L68,138 Q78,150 92,138 L94,96Z';
        return { back: '', front: P(crown, c) + P(flap, c) + P(flap, c, INK, 3, ' transform="translate(240 0) scale(-1 1)"') +
          P('M69,130 Q80,146 93,134 L93,140 Q80,154 68,140Z', fur, INK, 2) + P('M69,130 Q80,146 93,134 L93,140 Q80,154 68,140Z', fur, INK, 2, ' transform="translate(240 0) scale(-1 1)"') +
          scallopEllipse(120, 86, 50, 7, 6, 18, fur) };
      }
      case 'bandana': {
        let dots = '';
        for (let i = 0; i < 14; i++) dots += `<circle cx="${86 + ((i * 23) % 68)}" cy="${48 + ((i * 17) % 34)}" r="2.2" fill="${x}" opacity=".9"/>`;
        return { back: '', front: P('M76,96 C74,52 98,36 120,36 C142,36 166,52 164,96 C150,84 136,80 120,80 C104,80 90,84 76,96Z', c) + dots +
          P('M160,80 L182,70 L178,88Z', c) + P('M160,84 L176,100 L164,104Z', c) + `<circle cx="162" cy="84" r="5" fill="${d}" stroke="${INK}" stroke-width="2"/>` };
      }
      case 'durag':
        return {
          back: limb(98, 112, 76, 196, 16, c) + limb(142, 112, 166, 202, 16, c) + `<line x1="94" y1="128" x2="78" y2="190" stroke="${d}" stroke-width="2"/><line x1="146" y1="128" x2="164" y2="196" stroke="${d}" stroke-width="2"/>`,
          front: P('M78,100 C76,54 98,36 120,36 C142,36 164,54 162,100 C160,88 156,80 150,78 L90,78 C84,80 80,88 78,100Z', c) +
            `<path d="M84,80 Q120,72 156,80" fill="none" stroke="${d}" stroke-width="2.5"/><path d="M120,38 L120,74" stroke="${d}" stroke-width="2"/><path d="M96,52 Q104,44 114,42" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".45"/>`
        };
    }
    return { back: '', front: '' };
  }

  function face(a) {
    const skin = col(SKIN, a.skin), sd = shade(skin, -0.3);
    const hc = col(HAIR_COLORS, a.hairColor);
    const fh = isLight(hc) ? shade(hc, -0.45) : shade(hc, -0.1);
    const brow = '#1C130E';
    let s = '';
    if (a.mood === 'chill') {
      s += `<ellipse cx="104" cy="101" rx="4.6" ry="3.4" fill="${INK}"/><ellipse cx="136" cy="101" rx="4.6" ry="3.4" fill="${INK}"/>` +
        `<path d="M97,99 L111,99 M129,99 L143,99" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`;
    } else {
      s += `<ellipse cx="104" cy="100" rx="4.6" ry="5.4" fill="${INK}"/><ellipse cx="136" cy="100" rx="4.6" ry="5.4" fill="${INK}"/><circle cx="105.6" cy="98" r="1.5" fill="#fff"/><circle cx="137.6" cy="98" r="1.5" fill="#fff"/>`;
      if (a.mood === 'grin' || a.mood === 'mean') s += P('M97,94 L111,97 L111,93 L97,92Z', skin, '') + P('M143,94 L129,97 L129,93 L143,92Z', skin, '') + `<path d="M97,94 L111,97 M143,94 L129,97" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>`;
    }
    const B = {
      grin: ['M95,86 L112,91', 'M145,86 L128,91'],
      mean: ['M95,84 L113,92', 'M145,84 L127,92'],
      smirk: ['M96,88 Q104,84 112,88', 'M128,84 Q136,80 144,84'],
      chill: ['M96,90 Q104,87 112,90', 'M128,90 Q136,87 144,90']
    }[a.mood] || ['M96,88 Q104,84 112,88', 'M128,88 Q136,84 144,88'];
    s += B.map((d) => `<path d="${d}" fill="none" stroke="${brow}" stroke-width="4" stroke-linecap="round"/>`).join('');
    s += `<path d="M114,112 Q120,119 126,112" fill="none" stroke="${sd}" stroke-width="2.6" stroke-linecap="round"/>`;
    if (a.face === 'stubble') for (let i = 0; i < 46; i++) { const t = i / 45, ang = Math.PI * (0.12 + 0.76 * t), r = 30 + ((i * 7) % 5); s += `<circle cx="${(120 - Math.cos(ang) * (r + 8)).toFixed(1)}" cy="${(112 + Math.sin(ang) * r * 0.95).toFixed(1)}" r="1" fill="${fh}" opacity=".7"/>`; }
    if (a.face === 'beard') s += P('M79,100 C80,130 98,152 120,152 C142,152 160,130 161,100 C156,118 146,127 136,124 Q120,118 104,124 C94,127 84,118 79,100Z', fh, INK, 2.5);
    if (a.face === 'goatee') s += P('M111,136 Q120,150 129,136 Q120,140 111,136Z', fh, INK, 2);
    if (['mustache', 'goatee', 'beard'].includes(a.face)) s += P('M106,119 Q113,113 120,117 Q127,113 134,119 Q127,122 120,120 Q113,122 106,119Z', fh, INK, 1.5);
    const lip = shade(skin, -0.45);
    const teeth = a.extra === 'grillz' ? GOLD : '#FFFFFF';
    if (a.mood === 'grin') {
      s += P('M100,121 Q120,146 140,121 Q120,129 100,121Z', INK, INK, 2.5) + P('M103,123.5 Q120,131 137,123.5 L134,129.5 Q120,135 106,129.5Z', teeth, '') +
        [110, 116, 122, 128].map((x) => `<path d="M${x + 2},125 L${x + 2},132" stroke="${INK}" stroke-width="1.2"/>`).join('');
    } else if (a.extra === 'grillz') {
      s += P('M109,126 Q120,133 131,126 Q120,129 109,126Z', INK, INK, 2) + `<rect x="111" y="127" width="18" height="3.5" rx="1.5" fill="${GOLD}"/>`;
    } else if (a.mood === 'smirk') s += `<path d="M109,128 Q123,132 133,123" fill="none" stroke="${lip}" stroke-width="3.2" stroke-linecap="round"/>`;
    else if (a.mood === 'mean') s += `<path d="M110,130 Q120,126 130,130" fill="none" stroke="${lip}" stroke-width="3.2" stroke-linecap="round"/>`;
    else s += `<path d="M111,128 Q122,131 130,126" fill="none" stroke="${lip}" stroke-width="3.2" stroke-linecap="round"/>`;
    return s;
  }

  function eyewear(a) {
    switch (a.eyes) {
      case 'shield':
        return P('M84,92 Q120,82 156,92 L153,104 Q138,112 120,105 Q102,112 87,104Z', '#2B2FA8', INK, 2.6) +
          `<path d="M92,95 Q120,88 148,95" fill="none" stroke="#9FD3FF" stroke-width="3" opacity=".75" stroke-linecap="round"/><path d="M100,104 L110,94" stroke="#fff" stroke-width="2" opacity=".5" stroke-linecap="round"/>`;
      case 'oval':
        return `<ellipse cx="104" cy="100" rx="11" ry="6" fill="#121018" stroke="${INK}" stroke-width="2.2"/><ellipse cx="136" cy="100" rx="11" ry="6" fill="#121018" stroke="${INK}" stroke-width="2.2"/><path d="M115,99 L125,99" stroke="${SILVER}" stroke-width="2.4"/><path d="M99,98 L105,97" stroke="#fff" stroke-width="1.8" opacity=".6" stroke-linecap="round"/><path d="M131,98 L137,97" stroke="#fff" stroke-width="1.8" opacity=".6" stroke-linecap="round"/>`;
      case 'tinted':
        return `<rect x="92" y="92" width="24" height="15" rx="5" fill="#1601FA" fill-opacity=".55" stroke="${INK}" stroke-width="2.5"/><rect x="124" y="92" width="24" height="15" rx="5" fill="#1601FA" fill-opacity=".55" stroke="${INK}" stroke-width="2.5"/><path d="M116,98 L124,98" stroke="${INK}" stroke-width="2.5"/>`;
      default: return '';
    }
  }
  function earrings(a) {
    if (a.ears === 'studs') return `<circle cx="77" cy="110" r="3.6" fill="#F4F7FF" stroke="${INK}" stroke-width="1.5"/><circle cx="163" cy="110" r="3.6" fill="#F4F7FF" stroke="${INK}" stroke-width="1.5"/>`;
    if (a.ears === 'hoops') return `<circle cx="76" cy="117" r="7" fill="none" stroke="${GOLD}" stroke-width="2.6"/><circle cx="164" cy="117" r="7" fill="none" stroke="${GOLD}" stroke-width="2.6"/>`;
    return '';
  }

  // ---- body (240 x 400, tall Y2K proportions) -----------------------------
  function body(a) {
    const skin = col(SKIN, a.skin);
    const tc = col(COLORS, a.topColor), td = shade(tc, -0.24), tl = shade(tc, 0.3), tx = contrast(tc), ta = accentFor(tc);
    const bc = col(COLORS, a.bottomColor), bd = shade(bc, -0.28), bl = shade(bc, 0.25);
    const sc = col(COLORS, a.shoeColor), sx = accentFor(sc);
    let legs = '', arms = '', torso = '', neckAcc = '', waist = '';

    const shoe = (cx) => {
      switch (a.shoes) {
        case 'lows':
          return P(`M${cx - 32},384 Q${cx - 32},364 ${cx - 14},362 L${cx + 10},362 Q${cx + 32},366 ${cx + 34},384Z`, sc) +
            P(`M${cx - 10},380 Q${cx + 2},366 ${cx + 22},372`, 'none', sx, 3.4) +
            `<rect x="${cx - 36}" y="380" width="74" height="13" rx="4" fill="#FFFFFF" stroke="${INK}" stroke-width="3"/><path d="M${cx - 32},386 L${cx + 34},386" stroke="#C9CDD6" stroke-width="1.6"/>`;
        case 'hightops':
          return P(`M${cx - 30},384 L${cx - 30},344 Q${cx - 30},338 ${cx - 20},338 L${cx + 8},338 Q${cx + 16},338 ${cx + 16},346 L${cx + 16},360 Q${cx + 34},362 ${cx + 34},384Z`, sc) +
            `<path d="M${cx - 18},348 L${cx + 6},348 M${cx - 18},356 L${cx + 6},356 M${cx - 18},364 L${cx + 6},364" stroke="${contrast(sc)}" stroke-width="2"/><circle cx="${cx - 20}" cy="370" r="5" fill="${sx}" stroke="${INK}" stroke-width="1.6"/>` +
            `<rect x="${cx - 34}" y="380" width="72" height="13" rx="5" fill="#FFFAEE" stroke="${INK}" stroke-width="3"/>`;
        case 'boots':
          return P(`M${cx - 28},384 L${cx - 28},340 L${cx + 10},340 L${cx + 14},360 Q${cx + 34},362 ${cx + 34},384Z`, sc) +
            `<rect x="${cx - 31}" y="335" width="44" height="9" rx="3" fill="${shade(sc, -0.3)}" stroke="${INK}" stroke-width="2.5"/><path d="M${cx - 14},350 L${cx + 6},350 M${cx - 14},358 L${cx + 6},358" stroke="${shade(sc, -0.4)}" stroke-width="2"/>` +
            `<rect x="${cx - 32}" y="380" width="70" height="14" rx="3" fill="#4A2E1A" stroke="${INK}" stroke-width="3"/>`;
        case 'slides':
          return `<rect x="${cx - 14}" y="336" width="28" height="44" rx="6" fill="#FFFFFF" stroke="${INK}" stroke-width="3"/>` +
            P(`M${cx - 24},372 Q${cx},360 ${cx + 24},372 L${cx + 24},386 L${cx - 24},386Z`, sc) +
            `<rect x="${cx - 30}" y="384" width="60" height="9" rx="4" fill="${shade(sc, -0.35)}" stroke="${INK}" stroke-width="3"/>`;
        default:
          return P(`M${cx - 36},386 Q${cx - 38},360 ${cx - 16},356 L${cx + 12},356 Q${cx + 38},360 ${cx + 38},386Z`, sc) +
            P(`M${cx - 10},360 Q${cx - 10},346 ${cx + 2},346 Q${cx + 14},346 ${cx + 12},360Z`, shade(sc, -0.12), INK, 2.5) +
            `<path d="M${cx - 6},364 L${cx + 10},364 M${cx - 8},370 L${cx + 12},370" stroke="${contrast(sc)}" stroke-width="2"/>` +
            P(`M${cx - 30},378 Q${cx - 20},368 ${cx - 6},376 Q${cx + 10},368 ${cx + 30},376`, 'none', sx, 3.2) +
            `<rect x="${cx - 40}" y="382" width="80" height="13" rx="6" fill="#FFFFFF" stroke="${INK}" stroke-width="3"/>`;
      }
    };
    const shoes = shoe(86) + shoe(154);

    const shapes = {
      jeans: [[70, 228], [119, 228], [121, 364], [50, 364]],
      flames: [[70, 228], [119, 228], [121, 364], [50, 364]],
      cargo: [[72, 228], [119, 228], [119, 366], [58, 366]],
      trackpants: [[74, 228], [119, 228], [117, 362], [64, 362]],
      jorts: [[68, 228], [119, 228], [121, 316], [56, 316]]
    };
    const L = shapes[a.bottom] || shapes.jeans, R = mirror(L);
    const hip = [[72, 222], [168, 222], [170, 252], [70, 252]];
    if (a.bottom === 'jorts') {
      legs += limb(88, 312, 86, 350, 18, skin) + limb(152, 312, 154, 350, 18, skin);
      if (a.shoes !== 'slides') legs += `<rect x="73" y="326" width="26" height="34" rx="4" fill="#fff" stroke="${INK}" stroke-width="3"/><rect x="141" y="326" width="26" height="34" rx="4" fill="#fff" stroke="${INK}" stroke-width="3"/>`;
    }
    const legBottom = L[2][1];
    legs += P(poly(L), bc, INK, 6) + P(poly(R), bc, INK, 6) + P(poly(hip), bc, INK, 6) + P(poly(L), bc, '') + P(poly(R), bc, '') + P(poly(hip), bc, '') +
      `<path d="M120,246 L120,${legBottom - 2}" stroke="${INK}" stroke-width="3"/>`;
    if (['jeans', 'flames', 'jorts'].includes(a.bottom)) {
      legs += `<path d="M94,240 L88,${legBottom - 4} M146,240 L152,${legBottom - 4}" stroke="${bl}" stroke-width="2" stroke-dasharray="4 4"/>`;
      if (a.bottom !== 'jorts') legs += `<path d="M54,330 q16,-6 32,0 q16,6 32,0 M54,346 q16,-6 32,0 q16,6 32,0 M122,330 q16,-6 32,0 q16,6 32,0 M122,346 q16,-6 32,0 q16,6 32,0" fill="none" stroke="${bd}" stroke-width="2.4"/>`;
    }
    if (a.bottom === 'flames') {
      const fl = isLight(bc) ? '#1601FA' : '#FFFAEE';
      const flame = 'M52,364 C54,344 62,342 64,324 C68,342 74,344 76,330 C80,346 88,344 92,316 C98,340 106,344 108,332 C112,346 118,350 120,364Z';
      legs += P(flame, fl, INK, 2) + P(flame, fl, INK, 2, ' transform="translate(240 0) scale(-1 1)"');
    }
    if (a.bottom === 'cargo') legs += [[62, 284], [156, 284]].map(([x, y]) => `<rect x="${x}" y="${y}" width="22" height="28" rx="3" fill="${bd}" stroke="${INK}" stroke-width="2.5"/><path d="M${x},${y + 8} L${x + 22},${y + 8}" stroke="${INK}" stroke-width="2"/>`).join('');
    if (a.bottom === 'trackpants') {
      legs += `<path d="M76,234 L68,358 M164,234 L172,358" stroke="${accentFor(bc)}" stroke-width="6"/>` + [254, 280, 306, 332].map((y) => `<circle cx="${76 - (y - 234) * 0.065}" cy="${y}" r="2.4" fill="${SILVER}" stroke="${INK}" stroke-width="1.2"/><circle cx="${164 + (y - 234) * 0.065}" cy="${y}" r="2.4" fill="${SILVER}" stroke="${INK}" stroke-width="1.2"/>`).join('');
    }
    if (['jeans', 'flames', 'cargo', 'jorts'].includes(a.bottom)) waist += `<rect x="72" y="214" width="96" height="14" rx="3" fill="#FFFFFF" stroke="${INK}" stroke-width="3"/><path d="M74,219 L166,219 M74,223 L166,223" stroke="#1601FA" stroke-width="1.6"/>`;
    if (a.extra === 'wallet') legs += `<path d="M76,240 Q82,290 104,244" fill="none" stroke="${SILVER}" stroke-width="3.2" stroke-dasharray="3 2.5" stroke-linecap="round"/>`;

    arms += limb(80, 130, 58, 214, 15, skin) + limb(160, 130, 182, 214, 15, skin);
    if (a.top === 'layered') {
      const under = isLight(tc) ? '#17161F' : '#FFFFFF';
      arms += limb(80, 130, 59, 210, 22, under) + limb(160, 130, 181, 210, 22, under);
    }
    if (a.top === 'hoodie' || a.top === 'velour' || a.top === 'puffer') {
      const w = a.top === 'puffer' ? 34 : 27;
      arms += limb(80, 128, 59, 208, w, tc) + limb(160, 128, 181, 208, w, tc);
      if (a.top === 'velour') arms += `<line x1="72" y1="128" x2="51" y2="206" stroke="${ta}" stroke-width="3"/><line x1="168" y1="128" x2="189" y2="206" stroke="${ta}" stroke-width="3"/>`;
      if (a.top === 'puffer') arms += `<path d="M56,160 q14,5 28,0 M50,184 q14,5 28,0 M156,160 q14,5 28,0 M162,184 q14,5 28,0" fill="none" stroke="${td}" stroke-width="2.4"/>`;
      arms += limb(60.5, 203, 59, 210, w - 4, td, false) + limb(179.5, 203, 181, 210, w - 4, td, false);
    } else if (a.top !== 'jersey') {
      arms += limb(84, 128, 66, 176, 38, tc) + limb(156, 128, 174, 176, 38, tc);
    } else {
      arms += limb(84, 128, 72, 156, 30, '#FFFFFF') + limb(156, 128, 168, 156, 30, '#FFFFFF');
    }
    if (a.extra === 'bands') arms += limb(58, 200, 57, 206, 18, '#FFFFFF') + limb(182, 200, 183, 206, 18, '#FFFFFF') + `<path d="M48,203 L67,203 M173,203 L192,203" stroke="#1601FA" stroke-width="2"/>`;
    const hands = `<circle cx="56" cy="222" r="10" fill="${skin}" stroke="${INK}" stroke-width="3"/><circle cx="184" cy="222" r="10" fill="${skin}" stroke="${INK}" stroke-width="3"/>`;

    const T = a.top === 'puffer' ? 'M78,118 Q120,106 162,118 L184,134 Q186,190 178,236 L62,236 Q54,190 56,134Z' : 'M82,120 Q120,110 158,120 L178,134 L174,232 L66,232 L62,134Z';
    if (a.top === 'hoodie') torso += P('M84,128 Q84,98 120,96 Q156,98 156,128Z', td);
    if (a.top === 'jersey') torso += P('M82,120 Q120,110 158,120 L170,134 L168,232 L72,232 L70,134Z', '#FFFFFF');
    const J = 'M92,118 Q120,138 148,118 L152,118 Q154,142 166,150 L164,234 L76,234 L74,150 Q86,142 88,118Z';
    torso += a.top === 'jersey' ? P(J, tc) : P(T, tc);
    switch (a.top) {
      case 'tee':
      case 'layered':
        torso += P('M104,120 Q120,134 136,120', td, INK, 3) + `<circle cx="120" cy="176" r="24" fill="${ta}" opacity=".18"/>` +
          [[96, 156, 3], [146, 160, 2.5], [100, 198, 2], [142, 196, 3.5], [126, 150, 2]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${ta}"/>`).join('') +
          star(120, 176, 2.6, ta, 14) + `<path d="${STAR}" fill="none" stroke="${INK}" stroke-width=".8" transform="translate(120 176) rotate(14) scale(2.6)"/>`;
        break;
      case 'jersey':
        torso += `<path d="M92,118 Q120,138 148,118" fill="none" stroke="${ta}" stroke-width="5"/><path d="M88,120 Q86,142 74,150 M152,120 Q154,142 166,150" fill="none" stroke="${ta}" stroke-width="4"/>` +
          `<text x="120" y="190" text-anchor="middle" font-family="Inter Tight, Arial, sans-serif" font-weight="800" font-size="44" fill="${ta}" stroke="${INK}" stroke-width="1.6">10</text><rect x="76" y="226" width="88" height="8" fill="${ta}"/>`;
        break;
      case 'hoodie':
        torso += P('M100,120 Q120,138 140,120', 'none', INK, 3) + P('M92,190 L148,190 L156,226 L84,226Z', td, INK, 2.5) +
          `<text x="120" y="176" text-anchor="middle" font-family="Michroma, Inter Tight, Arial, sans-serif" font-size="17" fill="${ta}" stroke="${INK}" stroke-width=".8" transform="skewX(-10) translate(31 0)">ZYRON</text>` +
          `<path d="M112,128 L110,156 M128,128 L130,156" stroke="${tx}" stroke-width="2.6" stroke-linecap="round"/>`;
        break;
      case 'velour':
        torso += `<path d="M120,122 L120,232" stroke="${INK}" stroke-width="2.5"/><rect x="117" y="124" width="6" height="11" rx="2" fill="${SILVER}" stroke="${INK}" stroke-width="1.2"/>` +
          `<path d="M66,134 L70,232 M174,134 L170,232" stroke="${ta}" stroke-width="3"/>` + P('M100,114 L140,114 L142,128 Q120,134 98,128Z', tc) +
          `<path d="M90,150 Q104,146 112,150" fill="none" stroke="${tl}" stroke-width="3" opacity=".6" stroke-linecap="round"/>`;
        break;
      case 'puffer':
        torso += `<path d="M58,160 Q120,170 182,160 M58,186 Q120,196 182,186 M60,212 Q120,222 180,212" fill="none" stroke="${td}" stroke-width="2.6"/>` +
          P('M96,110 L144,110 L146,132 Q120,140 94,132Z', tc) + `<path d="M120,134 L120,236" stroke="${INK}" stroke-width="2.5"/>` +
          `<path d="M76,146 Q86,140 98,146 M76,172 Q86,166 98,172" fill="none" stroke="#fff" stroke-width="3" opacity=".45" stroke-linecap="round"/>`;
        break;
      case 'flame': {
        const fl = isLight(tc) ? '#E5383B' : '#FFC93C';
        torso += P('M104,120 L120,136 L112,144 L98,128Z', tc) + P('M136,120 L120,136 L128,144 L142,128Z', tc) +
          P('M66,232 C68,210 76,208 80,192 C84,208 90,210 94,198 C98,214 106,212 110,186 C116,210 124,212 128,196 C132,212 140,210 144,190 C150,210 158,212 160,200 C164,214 172,214 174,232Z', fl, INK, 2) +
          `<path d="M120,136 L120,230" stroke="${INK}" stroke-width="2"/>` + [152, 172].map((y) => `<circle cx="120" cy="${y}" r="2.4" fill="#fff" stroke="${INK}" stroke-width="1.2"/>`).join('');
        break;
      }
    }

    const link = (d) => `<path d="${d}" fill="none" stroke="${GOLD}" stroke-width="4" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#B8860B" stroke-width="2" stroke-dasharray="2 3"/>`;
    if (a.neck === 'chain') neckAcc = link('M106,120 Q120,150 134,120');
    if (a.neck === 'pendant') neckAcc = link('M106,120 Q120,152 134,120') + star(120, 160, 1, GOLD) + `<path d="${STAR}" fill="none" stroke="${INK}" stroke-width="1.6" transform="translate(120 160)"/>`;
    if (a.neck === 'headphones') neckAcc = `<path d="M96,130 Q120,146 144,130" fill="none" stroke="#17161F" stroke-width="5"/>` +
      `<ellipse cx="96" cy="126" rx="10" ry="12" fill="#17161F" stroke="${INK}" stroke-width="2.5"/><ellipse cx="144" cy="126" rx="10" ry="12" fill="#17161F" stroke="${INK}" stroke-width="2.5"/><ellipse cx="96" cy="126" rx="5" ry="6" fill="${SILVER}"/><ellipse cx="144" cy="126" rx="5" ry="6" fill="${SILVER}"/>`;
    if (a.neck === 'phone') neckAcc = `<path d="M108,118 L118,190 M132,118 L122,190" stroke="#1601FA" stroke-width="2.6"/>` +
      `<rect x="111" y="186" width="18" height="30" rx="4" fill="${SILVER}" stroke="${INK}" stroke-width="2.4"/><rect x="114" y="190" width="12" height="9" rx="1.5" fill="#9FD3FF"/><path d="M111,201 L129,201" stroke="${INK}" stroke-width="1.6"/>`;
    return { legs, shoes, arms, torso, hands, neckAcc, waist };
  }

  /** mode: 'full' (whole character) or 'head' (portrait crop) */
  function svg(av, opts = {}) {
    const a = normalize(av);
    const skin = col(SKIN, a.skin);
    const h = hair(a), hs = hatSvg(a), b = body(a);
    const neck = P('M111,94 L111,122 L129,122 L129,94Z', skin) + `<ellipse cx="120" cy="112" rx="9" ry="3.6" fill="${shade(skin, -0.3)}" opacity=".6"/>`;
    const headInner = `<ellipse cx="77" cy="102" rx="7" ry="10" fill="${skin}" stroke="${INK}" stroke-width="3"/><ellipse cx="163" cy="102" rx="7" ry="10" fill="${skin}" stroke="${INK}" stroke-width="3"/>` +
      P(HEAD, skin) + `<ellipse cx="104" cy="70" rx="11" ry="6" fill="#fff" opacity=".1"/>` + earrings(a) + face(a) + h.front + hs.front + eyewear(a);
    const backG = `<g transform="${HEAD_T}">${h.back}${hs.back}</g>`;
    const headG = `<g transform="${HEAD_T}">${headInner}</g>`;
    const label = opts.label ? ` role="img" aria-label="${String(opts.label).replace(/[&<>"']/g, '')}"` : ' aria-hidden="true"';
    if (opts.mode === 'head') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="62 12 116 116"${label} focusable="false">${backG}${neck}${b.torso}${b.neckAcc}${headG}</svg>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 400"${label} focusable="false">${[backG, b.shoes, b.waist, b.legs, b.arms, neck, b.torso, b.neckAcc, b.hands, headG].join('')}</svg>`;
  }

  function describe(av) { const a = normalize(av); return SLOTS.map((s) => ({ key: s.key, label: s.label, value: find(s, a[s.key]).name })); }

  return { SLOTS, DEFAULTS, normalize, random, stats, svg, describe };
})();
