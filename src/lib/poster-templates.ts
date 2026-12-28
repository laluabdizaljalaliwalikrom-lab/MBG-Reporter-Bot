import React from 'react';
import type { SmartLayoutPlan, SmartPalette } from './poster-intelligence';

export interface PosterTemplateParams {
  logoBase64: string;
  embeddedPhotoUrl: string;
  isCutout?: boolean;
  sppgName: string;
  sppgAddress: string;
  formattedDate: string;
  menuItems: string[];
  totalBeneficiaries: number;
  porsiBesarCount: number;
  porsiKecilCount: number;
  energiBesar: number;
  proteinBesar: number;
  lemakBesar: number;
  karbohidratBesar: number;
  seratBesar: number;
  energiKecil: number;
  proteinKecil: number;
  lemakKecil: number;
  karbohidratKecil: number;
  seratKecil: number;
  instagram?: string;
  tiktok?: string;
  kontakPengaduan?: string;
  palette: SmartPalette;
  layout: SmartLayoutPlan;
}

function formatNum(n: number): string {
  if (!Number.isFinite(n)) return '0';
  return Number.isInteger(n) ? String(n) : n.toFixed(1).replace(/\.0$/, '');
}

function formatContactInfo(params: PosterTemplateParams) {
  const cleanSlug = params.sppgName.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 22) || 'sppg_mbg';
  const ig = params.instagram
    ? params.instagram.startsWith('@')
      ? params.instagram
      : `@${params.instagram}`
    : `@${cleanSlug}`;
  const tiktok = params.tiktok
    ? params.tiktok.startsWith('@')
      ? params.tiktok
      : `@${params.tiktok}`
    : '';
  const contact = params.kontakPengaduan ? params.kontakPengaduan.trim() : '';
  return { ig, tiktok, contact };
}

function IconInstagram(color: string, size = 24) {
  return React.createElement(
    'svg',
    { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: color, strokeWidth: '2.3', strokeLinecap: 'round', strokeLinejoin: 'round' },
    [
      React.createElement('rect', { key: 'r', x: '2', y: '2', width: '20', height: '20', rx: '5', ry: '5' }),
      React.createElement('circle', { key: 'c', cx: '12', cy: '12', r: '4' }),
      React.createElement('circle', { key: 'd', cx: '17.5', cy: '6.5', r: '1.2', fill: color, stroke: 'none' }),
    ]
  );
}

function IconPhone(color: string, size = 23) {
  return React.createElement(
    'svg',
    { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: color, strokeWidth: '2.3', strokeLinecap: 'round', strokeLinejoin: 'round' },
    React.createElement('path', {
      d: 'M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z',
    })
  );
}

function buildFooterContacts(
  params: PosterTemplateParams,
  textColor: string,
  accentColor: string,
  fontSize = 22
) {
  const { ig, tiktok, contact } = formatContactInfo(params);
  return React.createElement(
    'div',
    {
      style: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        width: '100%',
        fontSize: `${fontSize}px`,
        fontWeight: 700,
        color: textColor,
      },
    },
    [
      React.createElement('div', { key: 'soc', style: { display: 'flex', alignItems: 'center', gap: '16px' } }, [
        React.createElement('div', { key: 'ig', style: { display: 'flex', alignItems: 'center', gap: '9px' } }, [
          IconInstagram(accentColor, fontSize + 3),
          React.createElement('span', { key: 't' }, ig),
        ]),
        tiktok
          ? React.createElement('span', { key: 'tk', style: { opacity: 0.92 } }, `•  ${tiktok}`)
          : null,
      ]),
      contact
        ? React.createElement('div', { key: 'ph', style: { display: 'flex', alignItems: 'center', gap: '9px', color: accentColor } }, [
            IconPhone(accentColor, fontSize + 2),
            React.createElement('span', { key: 't' }, contact),
          ])
        : React.createElement('span', { key: 'sp', style: { color: accentColor } }, params.sppgName),
    ]
  );
}

function buildPhotoPlaceholder(bg: string, fg: string) {
  return React.createElement(
    'div',
    {
      style: {
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: bg,
        color: fg,
        gap: '12px',
      },
    },
    [
      React.createElement(
        'svg',
        { key: 'ic', width: 64, height: 64, viewBox: '0 0 24 24', fill: 'none', stroke: fg, strokeWidth: '1.6' },
        [
          React.createElement('rect', { key: 'r', x: '3', y: '5', width: '18', height: '14', rx: '2' }),
          React.createElement('circle', { key: 'c', cx: '12', cy: '12', r: '3.5' }),
        ]
      ),
      React.createElement('span', { key: 't', style: { fontSize: '26px', fontWeight: 700, fontFamily: 'Poppins' } }, 'Foto Ompreng Menu'),
    ]
  );
}

function buildSunburstSvg(cx: number, cy: number, color: string, opacity = 0.16, rays = 20) {
  const wedges = [];
  const radius = 1500;
  for (let i = 0; i < rays; i++) {
    const a1 = (i * 2 * Math.PI) / rays;
    const a2 = ((i + 0.5) * 2 * Math.PI) / rays;
    const x1 = (cx + radius * Math.cos(a1)).toFixed(1);
    const y1 = (cy + radius * Math.sin(a1)).toFixed(1);
    const x2 = (cx + radius * Math.cos(a2)).toFixed(1);
    const y2 = (cy + radius * Math.sin(a2)).toFixed(1);
    wedges.push(
      React.createElement('polygon', {
        key: i,
        points: `${cx},${cy} ${x1},${y1} ${x2},${y2}`,
        fill: color,
        opacity,
      })
    );
  }
  return React.createElement(
    'svg',
    {
      width: 1080,
      height: 1350,
      viewBox: '0 0 1080 1350',
      style: { position: 'absolute', top: 0, left: 0 },
    },
    wedges
  );
}

function getNutritionCols(params: PosterTemplateParams) {
  return [
    { label: 'ENERGI', besar: `${formatNum(params.energiBesar)} kkal`, kecil: `${formatNum(params.energiKecil)} kkal` },
    { label: 'PROTEIN', besar: `${formatNum(params.proteinBesar)} g`, kecil: `${formatNum(params.proteinKecil)} g` },
    { label: 'KARBO', besar: `${formatNum(params.karbohidratBesar)} g`, kecil: `${formatNum(params.karbohidratKecil)} g` },
    { label: 'LEMAK', besar: `${formatNum(params.lemakBesar)} g`, kecil: `${formatNum(params.lemakKecil)} g` },
    { label: 'SERAT', besar: `${formatNum(params.seratBesar)} g`, kecil: `${formatNum(params.seratKecil)} g` },
  ];
}

// ============================================================================
// TEMPLATE 1: COMIC POP ART (Halftone Kuning Cerah + Outline Neo-Poster)
// ============================================================================
export function buildEditorialMagazine(params: PosterTemplateParams) {
  const { logoBase64, embeddedPhotoUrl, isCutout, sppgName, formattedDate, layout } = params;
  const yellow = '#fde047';
  const coral = '#ef4444';
  const ink = '#0f172a';
  const cols = getNutritionCols(params);

  // Decorative comic halftone dots SVG
  const dots: React.ReactElement[] = [];
  for (let row = 0; row < 12; row++) {
    for (let col = 0; col < 10; col++) {
      dots.push(
        React.createElement('circle', {
          key: `${row}-${col}`,
          cx: 54 + col * 108,
          cy: 60 + row * 112,
          r: (row + col) % 2 === 0 ? 7 : 4,
          fill: '#f59e0b',
          opacity: 0.28,
        })
      );
    }
  }

  return React.createElement(
    'div',
    {
      style: {
        width: '100%',
        height: '100%',
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        backgroundColor: yellow,
        fontFamily: 'Poppins',
        color: ink,
        overflow: 'hidden',
        padding: '32px 40px 30px 40px',
      },
    },
    [
      // Halftone Dots & Graphic Splash SVG
      React.createElement(
        'svg',
        { key: 'bg', width: 1080, height: 1350, viewBox: '0 0 1080 1350', style: { position: 'absolute', top: 0, left: 0 } },
        [
          ...dots,
          // Bold white comic splash oval behind ompreng
          React.createElement('ellipse', {
            key: 'sp',
            cx: '540',
            cy: '560',
            rx: '445',
            ry: '265',
            fill: '#ffffff',
            stroke: ink,
            strokeWidth: '6',
          }),
          // Corner accent stars
          React.createElement('polygon', {
            key: 'st1',
            points: '92,250 104,282 138,282 110,302 120,334 92,314 64,334 74,302 46,282 80,282',
            fill: coral,
            stroke: ink,
            strokeWidth: '4',
          }),
          React.createElement('polygon', {
            key: 'st2',
            points: '988,265 998,290 1025,290 1003,306 1011,332 988,316 965,332 973,306 951,290 978,290',
            fill: '#38bdf8',
            stroke: ink,
            strokeWidth: '4',
          }),
        ]
      ),

      // TOP BAR
      React.createElement(
        'div',
        { key: 'hdr', style: { position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' } },
        [
          React.createElement('div', { key: 'l', style: { display: 'flex', alignItems: 'center', gap: '14px' } }, [
            React.createElement(
              'div',
              { key: 'lg', style: { width: '58px', height: '58px', borderRadius: '29px', backgroundColor: '#ffffff', border: `3.5px solid ${ink}`, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: `4px 4px 0px ${ink}` } },
              logoBase64 ? React.createElement('img', { src: logoBase64, style: { width: '48px', height: '48px' } }) : null
            ),
            React.createElement('div', { key: 't', style: { display: 'flex', flexDirection: 'column' } }, [
              React.createElement('span', { key: 'a', style: { fontSize: '15px', fontWeight: 800, letterSpacing: '2px', color: coral } }, 'BADAN GIZI NASIONAL'),
              React.createElement('span', { key: 'b', style: { fontSize: '23px', fontWeight: 800, color: ink, lineHeight: '1.1' } }, sppgName),
            ]),
          ]),
          React.createElement(
            'div',
            {
              key: 'd',
              style: {
                backgroundColor: '#ffffff',
                color: ink,
                border: `3.5px solid ${ink}`,
                borderRadius: '999px',
                padding: '8px 22px',
                fontSize: '19px',
                fontWeight: 800,
                boxShadow: `4px 4px 0px ${ink}`,
              },
            },
            formattedDate
          ),
        ]
      ),

      // GIANT COMIC POP HEADLINE
      React.createElement(
        'div',
        { key: 'title', style: { position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '18px', marginTop: '4px' } },
        [
          React.createElement('span', { key: 'h1', style: { fontFamily: 'Lilita One', fontSize: '104px', lineHeight: '0.9', color: '#ffffff', letterSpacing: '3px', textShadow: `7px 7px 0px ${ink}` } }, 'MENU MBG'),
          React.createElement(
            'div',
            {
              key: 'rib',
              style: {
                backgroundColor: coral,
                color: '#ffffff',
                border: `4px solid ${ink}`,
                borderRadius: '18px',
                padding: '8px 24px',
                fontFamily: 'Lilita One',
                fontSize: '36px',
                letterSpacing: '2px',
                transform: 'rotate(-4deg)',
                boxShadow: `6px 6px 0px ${ink}`,
              },
            },
            'HARI INI!'
          ),
        ]
      ),

      // HERO OMPRENG FLOATING ON WHITE COMIC SPLASH
      React.createElement(
        'div',
        { key: 'hero', style: { position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: '500px', padding: '0 24px' } },
        isCutout && embeddedPhotoUrl
          ? React.createElement('img', {
              src: embeddedPhotoUrl,
              style: { width: '100%', height: '100%', objectFit: 'contain' },
            })
          : React.createElement(
              'div',
              {
                style: {
                  width: '820px',
                  height: '460px',
                  borderRadius: '32px',
                  border: `5px solid ${ink}`,
                  boxShadow: `10px 10px 0px ${ink}`,
                  overflow: 'hidden',
                  display: 'flex',
                  backgroundColor: '#ffffff',
                },
              },
              embeddedPhotoUrl
                ? React.createElement('img', { src: embeddedPhotoUrl, style: { width: '100%', height: '100%', objectFit: 'cover' } })
                : buildPhotoPlaceholder('#fef9c3', '#a16207')
            )
      ),

      // NEO-BRUTALIST MENU + DUAL NUTRITION CARD
      React.createElement(
        'div',
        {
          key: 'bot',
          style: {
            position: 'relative',
            backgroundColor: '#ffffff',
            border: `4.5px solid ${ink}`,
            borderRadius: '28px',
            padding: '22px 26px',
            boxShadow: `10px 10px 0px ${ink}`,
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
          },
        },
        [
          React.createElement(
            'div',
            { key: 'menu', style: { textAlign: 'center', fontFamily: 'Lilita One', fontSize: layout.displayItems.length >= 5 ? '32px' : '36px', color: ink, lineHeight: '1.16' } },
            layout.displayItems.join('  •  ')
          ),

          React.createElement(
            'div',
            { key: 'gizi', style: { display: 'flex', flexDirection: 'column', border: `3px solid ${ink}`, borderRadius: '18px', overflow: 'hidden' } },
            [
              React.createElement('div', { key: 'h', style: { display: 'flex', backgroundColor: ink, padding: '10px 14px', fontSize: '18px', fontWeight: 800, color: yellow } }, [
                React.createElement('span', { key: 'c0', style: { width: '21%' } }, 'NILAI GIZI'),
                ...cols.map((r, i) => React.createElement('span', { key: i, style: { flex: 1, textAlign: 'center' } }, r.label)),
              ]),
              React.createElement('div', { key: 'rb', style: { display: 'flex', alignItems: 'center', backgroundColor: '#ffffff', borderBottom: '2px solid #e2e8f0', padding: '12px 14px', fontSize: '24px', fontWeight: 800, color: ink } }, [
                React.createElement('span', { key: 'c0', style: { width: '21%', fontSize: '20px', color: coral } }, 'Porsi Besar'),
                ...cols.map((r, i) => React.createElement('span', { key: i, style: { flex: 1, textAlign: 'center' } }, r.besar)),
              ]),
              React.createElement('div', { key: 'rk', style: { display: 'flex', alignItems: 'center', backgroundColor: '#fefce8', padding: '12px 14px', fontSize: '23px', fontWeight: 700, color: '#334155' } }, [
                React.createElement('span', { key: 'c0', style: { width: '21%', fontSize: '20px', color: '#475569' } }, 'Porsi Kecil'),
                ...cols.map((r, i) => React.createElement('span', { key: i, style: { flex: 1, textAlign: 'center' } }, r.kecil)),
              ]),
            ]
          ),

          buildFooterContacts(params, ink, coral, 21),
        ]
      ),
    ]
  );
}

// ============================================================================
// TEMPLATE 2: SCRAPBOOK COLLAGE (Floating Ompreng Cutout + Sticky Note Besar)
// ============================================================================
export function buildWarmCulinary(params: PosterTemplateParams) {
  const { logoBase64, embeddedPhotoUrl, isCutout, sppgName, formattedDate, palette, layout } = params;
  const kraftAccent = palette.source === 'photo' ? palette.primary : '#c2410c';
  const navy = '#1e293b';
  const cols = getNutritionCols(params);
  const stampColors = ['#fef08a', '#bbf7d0', '#bae6fd', '#fecdd3', '#e9d5ff'];

  return React.createElement(
    'div',
    {
      style: {
        width: '100%',
        height: '100%',
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        backgroundColor: '#f7f1e3',
        backgroundImage: 'linear-gradient(to right, rgba(148,163,184,0.18) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.18) 1px, transparent 1px)',
        backgroundSize: '36px 36px',
        fontFamily: 'Poppins',
        color: navy,
        overflow: 'hidden',
      },
    },
    [
      // TORN PAPER TOP & BOTTOM ARTWORK
      React.createElement(
        'svg',
        { key: 'torn', width: 1080, height: 1350, viewBox: '0 0 1080 1350', style: { position: 'absolute', top: 0, left: 0 } },
        [
          React.createElement('path', {
            key: 't1',
            d: 'M0,0 L1080,0 L1080,118 L1035,134 L980,114 L915,136 L850,116 L790,132 L720,112 L650,134 L580,115 L510,133 L440,113 L370,132 L300,116 L230,135 L160,115 L90,132 L35,114 L0,130 Z',
            fill: navy,
          }),
          React.createElement('path', {
            key: 'b1',
            d: 'M0,1248 L65,1230 L135,1250 L210,1228 L290,1248 L375,1230 L455,1249 L540,1228 L625,1248 L710,1231 L795,1250 L880,1229 L965,1248 L1030,1232 L1080,1246 L1080,1350 L0,1350 Z',
            fill: kraftAccent,
          }),
        ]
      ),

      // TOP HEADER OVER TORN PAPER
      React.createElement(
        'div',
        { key: 'hdr', style: { position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '24px 48px 10px 48px', color: '#ffffff' } },
        [
          React.createElement('div', { key: 'l', style: { display: 'flex', alignItems: 'center', gap: '14px' } }, [
            React.createElement(
              'div',
              { key: 'lg', style: { width: '58px', height: '58px', borderRadius: '29px', backgroundColor: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center' } },
              logoBase64 ? React.createElement('img', { src: logoBase64, style: { width: '50px', height: '50px' } }) : null
            ),
            React.createElement('div', { key: 't', style: { display: 'flex', flexDirection: 'column' } }, [
              React.createElement('span', { key: 'a', style: { fontSize: '15px', fontWeight: 800, letterSpacing: '2px', color: '#fde68a' } }, 'BADAN GIZI NASIONAL'),
              React.createElement('span', { key: 'b', style: { fontSize: '23px', fontWeight: 800, color: '#ffffff', lineHeight: '1.1' } }, sppgName),
            ]),
          ]),
          React.createElement('span', { key: 'd', style: { fontSize: '20px', fontWeight: 700, color: '#fde68a' } }, formattedDate),
        ]
      ),

      // EXPRESSIVE TITLE
      React.createElement(
        'div',
        { key: 'title', style: { position: 'relative', display: 'flex', alignItems: 'baseline', justifyContent: 'center', gap: '18px', marginTop: '12px' } },
        [
          React.createElement('span', { key: 'big', style: { fontFamily: 'Lilita One', fontSize: '84px', lineHeight: '0.95', color: navy, letterSpacing: '2px', textShadow: '5px 5px 0px #fde68a' } }, 'MENU MBG'),
          React.createElement('span', { key: 'scr', style: { fontFamily: 'Pacifico', fontSize: '44px', color: kraftAccent, transform: 'rotate(-2deg)' } }, 'Hari Ini!'),
        ]
      ),

      // MIDDLE: FLOATING OMPRENG CUTOUT (OR POLAROID) + BIG STICKY NOTE MENU
      React.createElement(
        'div',
        { key: 'mid', style: { position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 40px', gap: '20px' } },
        [
          isCutout && embeddedPhotoUrl
            ? React.createElement(
                'div',
                {
                  key: 'cutout-collage',
                  style: {
                    width: '600px',
                    height: '530px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transform: 'rotate(-2deg)',
                  },
                },
                React.createElement('img', {
                  src: embeddedPhotoUrl,
                  style: { width: '100%', height: '100%', objectFit: 'contain' },
                })
              )
            : React.createElement(
                'div',
                {
                  key: 'polaroid',
                  style: {
                    position: 'relative',
                    width: '580px',
                    backgroundColor: '#ffffff',
                    padding: '18px 18px 36px 18px',
                    boxShadow: '0 22px 42px rgba(30,41,59,0.2)',
                    transform: 'rotate(-2deg)',
                    display: 'flex',
                    flexDirection: 'column',
                  },
                },
                [
                  React.createElement('div', {
                    key: 'tape',
                    style: {
                      position: 'absolute',
                      top: '-18px',
                      left: '200px',
                      width: '180px',
                      height: '38px',
                      backgroundColor: 'rgba(250, 204, 21, 0.78)',
                      transform: 'rotate(2deg)',
                    },
                  }),
                  React.createElement(
                    'div',
                    { key: 'img', style: { width: '100%', height: '470px', overflow: 'hidden', display: 'flex', backgroundColor: '#e7e5e4' } },
                    embeddedPhotoUrl
                      ? React.createElement('img', { src: embeddedPhotoUrl, style: { width: '100%', height: '100%', objectFit: 'cover' } })
                      : buildPhotoPlaceholder('#e7e5e4', '#78716c')
                  ),
                ]
              ),

          // BIG READABLE STICKY NOTE
          React.createElement(
            'div',
            {
              key: 'sticky',
              style: {
                position: 'relative',
                width: '390px',
                minHeight: '465px',
                backgroundColor: '#fef08a',
                padding: '34px 26px 26px 26px',
                boxShadow: '10px 14px 26px rgba(30,41,59,0.18)',
                transform: 'rotate(2deg)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
              },
            },
            [
              React.createElement('div', {
                key: 'pin',
                style: {
                  position: 'absolute',
                  top: '-14px',
                  left: '178px',
                  width: '34px',
                  height: '34px',
                  borderRadius: '17px',
                  backgroundColor: '#dc2626',
                  border: '4px solid #ffffff',
                  boxShadow: '0 6px 12px rgba(0,0,0,0.25)',
                },
              }),
              React.createElement('div', { key: 'st', style: { display: 'flex', flexDirection: 'column' } }, [
                React.createElement(
                  'span',
                  { key: 'hd', style: { fontFamily: 'Lilita One', fontSize: '36px', color: navy, borderBottom: '3px dashed rgba(30,41,59,0.35)', paddingBottom: '8px', marginBottom: '16px' } },
                  'MENU HARI INI'
                ),
                React.createElement(
                  'div',
                  { key: 'items', style: { display: 'flex', flexDirection: 'column', gap: '10px' } },
                  layout.displayItems.map((item, idx) =>
                    React.createElement(
                      'span',
                      { key: idx, style: { fontFamily: 'Kalam', fontSize: layout.displayItems.length >= 6 ? '28px' : '32px', fontWeight: 700, color: '#0f172a', lineHeight: '1.16' } },
                      `• ${item}`
                    )
                  )
                ),
              ]),
            ]
          ),
        ]
      ),

      // BIG READABLE DUAL-PORTION NUTRITION STAMPS
      React.createElement(
        'div',
        { key: 'stamps', style: { position: 'relative', display: 'flex', flexDirection: 'column', padding: '0 40px', gap: '10px' } },
        [
          React.createElement('div', { key: 'lbls', style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 4px' } }, [
            React.createElement('span', { key: 'l', style: { fontFamily: 'Lilita One', fontSize: '28px', color: navy, letterSpacing: '1px' } }, 'NILAI GIZI PER PORSI'),
            React.createElement('span', { key: 'r', style: { fontSize: '18px', fontWeight: 800, color: kraftAccent } }, 'ATAS: PORSI BESAR  •  BAWAH: PORSI KECIL'),
          ]),
          React.createElement(
            'div',
            { key: 'row', style: { display: 'flex', justifyContent: 'space-between', gap: '12px' } },
            cols.map((r, idx) =>
              React.createElement(
                'div',
                {
                  key: idx,
                  style: {
                    flex: 1,
                    backgroundColor: stampColors[idx],
                    border: `3.5px solid ${navy}`,
                    borderRadius: '20px',
                    padding: '14px 6px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    boxShadow: `5px 5px 0px ${navy}`,
                  },
                },
                [
                  React.createElement('span', { key: 'l', style: { fontSize: '17px', fontWeight: 800, color: navy } }, r.label),
                  React.createElement('span', { key: 'b', style: { fontFamily: 'Lilita One', fontSize: '34px', color: navy, marginTop: '4px', lineHeight: '1.0' } }, r.besar),
                  React.createElement('div', { key: 'd', style: { width: '76%', height: '2px', backgroundColor: 'rgba(30,41,59,0.28)', margin: '7px 0' } }),
                  React.createElement('span', { key: 'k', style: { fontSize: '22px', fontWeight: 800, color: '#1e293b', lineHeight: '1.0' } }, r.kecil),
                ]
              )
            )
          ),
        ]
      ),

      // FOOTER OVER TORN KRAFT STRIP
      React.createElement(
        'div',
        { key: 'ftr', style: { position: 'relative', display: 'flex', width: '100%', padding: '26px 48px 22px 48px' } },
        buildFooterContacts(params, '#ffffff', '#fef08a', 21)
      ),
    ]
  );
}

// ============================================================================
// TEMPLATE 3: SUNBURST PROMO (Floating Cutout Ompreng Over Sunburst Rays!)
// ============================================================================
export function buildLuxuryNavy(params: PosterTemplateParams) {
  const { logoBase64, embeddedPhotoUrl, isCutout, sppgName, formattedDate, palette, layout } = params;
  const bgMain = palette.source === 'photo' ? palette.primary : '#b91c1c';
  const bgDeep = palette.source === 'photo' ? palette.primaryDeep : '#7f1d1d';
  const yellow = '#facc15';
  const ink = '#0f172a';
  const cols = getNutritionCols(params);

  return React.createElement(
    'div',
    {
      style: {
        width: '100%',
        height: '100%',
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        backgroundColor: bgMain,
        backgroundImage: `radial-gradient(circle at 50% 42%, ${bgMain} 0%, ${bgDeep} 100%)`,
        fontFamily: 'Poppins',
        color: '#ffffff',
        overflow: 'hidden',
      },
    },
    [
      buildSunburstSvg(540, 560, '#ffffff', 0.16, 22),

      // TOP BAR
      React.createElement(
        'div',
        { key: 'hdr', style: { position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '32px 44px 0 44px' } },
        [
          React.createElement('div', { key: 'l', style: { display: 'flex', alignItems: 'center', gap: '14px' } }, [
            React.createElement(
              'div',
              { key: 'lg', style: { width: '58px', height: '58px', borderRadius: '29px', backgroundColor: '#ffffff', border: `3px solid ${ink}`, display: 'flex', alignItems: 'center', justifyContent: 'center' } },
              logoBase64 ? React.createElement('img', { src: logoBase64, style: { width: '50px', height: '50px' } }) : null
            ),
            React.createElement('div', { key: 't', style: { display: 'flex', flexDirection: 'column' } }, [
              React.createElement('span', { key: 'a', style: { fontSize: '15px', fontWeight: 800, letterSpacing: '2px', color: yellow } }, 'BADAN GIZI NASIONAL'),
              React.createElement('span', { key: 'b', style: { fontSize: '23px', fontWeight: 800, color: '#ffffff', lineHeight: '1.1' } }, sppgName),
            ]),
          ]),
          React.createElement(
            'div',
            {
              key: 'd',
              style: {
                backgroundColor: '#ffffff',
                color: ink,
                border: `3.5px solid ${ink}`,
                borderRadius: '999px',
                padding: '8px 22px',
                fontSize: '19px',
                fontWeight: 800,
                boxShadow: `4px 4px 0px ${ink}`,
              },
            },
            formattedDate
          ),
        ]
      ),

      // LAYERED-SHADOW HEADLINE + SLANTED RIBBON
      React.createElement(
        'div',
        { key: 'head', style: { position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center' } },
        [
          React.createElement('span', { key: 'h1', style: { fontFamily: 'Lilita One', fontSize: '104px', lineHeight: '0.9', color: '#ffffff', letterSpacing: '3px', textShadow: `7px 7px 0px ${ink}` } }, 'MENU MBG'),
          React.createElement(
            'div',
            {
              key: 'rib',
              style: {
                backgroundColor: yellow,
                color: ink,
                border: `4px solid ${ink}`,
                padding: '4px 38px',
                fontFamily: 'Lilita One',
                fontSize: '36px',
                letterSpacing: '3px',
                transform: 'rotate(-2deg)',
                marginTop: '-6px',
                boxShadow: `6px 6px 0px ${ink}`,
              },
            },
            'HARI INI!'
          ),
        ]
      ),

      // GIANT HERO OMPRENG: Floating Cutout Directly Over Sunburst Rays OR Circular Frame
      React.createElement(
        'div',
        { key: 'hero', style: { position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: '520px', padding: '0 36px' } },
        isCutout && embeddedPhotoUrl
          ? React.createElement('img', {
              src: embeddedPhotoUrl,
              style: { width: '100%', height: '100%', objectFit: 'contain' },
            })
          : React.createElement(
              'div',
              {
                style: {
                  width: '500px',
                  height: '500px',
                  borderRadius: '250px',
                  border: '12px solid #ffffff',
                  boxShadow: `0 0 0 6px ${ink}, 0 28px 50px rgba(0,0,0,0.45)`,
                  overflow: 'hidden',
                  display: 'flex',
                  backgroundColor: '#1e293b',
                },
              },
              embeddedPhotoUrl
                ? React.createElement('img', { src: embeddedPhotoUrl, style: { width: '100%', height: '100%', objectFit: 'cover' } })
                : buildPhotoPlaceholder('#1e293b', '#94a3b8')
            )
      ),

      // CHUNKY NEO-POSTER BOTTOM BANNER (BIG READABLE TEXT!)
      React.createElement(
        'div',
        {
          key: 'bot',
          style: {
            position: 'relative',
            margin: '0 38px 30px 38px',
            backgroundColor: '#ffffff',
            color: ink,
            border: `4px solid ${ink}`,
            borderRadius: '28px',
            padding: '22px 26px',
            boxShadow: `10px 10px 0px ${ink}`,
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
          },
        },
        [
          React.createElement(
            'div',
            { key: 'menu', style: { textAlign: 'center', fontFamily: 'Lilita One', fontSize: layout.displayItems.length >= 5 ? '32px' : '36px', color: ink, lineHeight: '1.16' } },
            layout.displayItems.join('  •  ')
          ),

          // Dual-Row Chunky Nutrition Grid (LARGE & CRISP)
          React.createElement(
            'div',
            { key: 'gizi', style: { display: 'flex', flexDirection: 'column', border: `3px solid ${ink}`, borderRadius: '18px', overflow: 'hidden' } },
            [
              React.createElement('div', { key: 'h', style: { display: 'flex', backgroundColor: yellow, borderBottom: `3px solid ${ink}`, padding: '10px 14px', fontSize: '18px', fontWeight: 800, color: ink } }, [
                React.createElement('span', { key: 'c0', style: { width: '21%' } }, 'NILAI GIZI'),
                ...cols.map((r, i) => React.createElement('span', { key: i, style: { flex: 1, textAlign: 'center' } }, r.label)),
              ]),
              React.createElement('div', { key: 'rb', style: { display: 'flex', alignItems: 'center', backgroundColor: '#ffffff', borderBottom: '2px solid #cbd5e1', padding: '12px 14px', fontSize: '24px', fontWeight: 800, color: ink } }, [
                React.createElement('span', { key: 'c0', style: { width: '21%', fontSize: '20px', color: bgMain } }, 'Porsi Besar'),
                ...cols.map((r, i) => React.createElement('span', { key: i, style: { flex: 1, textAlign: 'center' } }, r.besar)),
              ]),
              React.createElement('div', { key: 'rk', style: { display: 'flex', alignItems: 'center', backgroundColor: '#f1f5f9', padding: '12px 14px', fontSize: '23px', fontWeight: 700, color: '#1e293b' } }, [
                React.createElement('span', { key: 'c0', style: { width: '21%', fontSize: '20px', color: '#334155' } }, 'Porsi Kecil'),
                ...cols.map((r, i) => React.createElement('span', { key: i, style: { flex: 1, textAlign: 'center' } }, r.kecil)),
              ]),
            ]
          ),

          buildFooterContacts(params, ink, bgMain, 21),
        ]
      ),
    ]
  );
}

// ============================================================================
// TEMPLATE 4: FRESH MINT MARKET (Scalloped Wave Mint Segar + Kafe Instagram)
// ============================================================================
export function buildFreshBento(params: PosterTemplateParams) {
  const { logoBase64, embeddedPhotoUrl, isCutout, sppgName, formattedDate, layout } = params;
  const emerald = '#059669';
  const forest = '#064e3b';
  const citrus = '#f59e0b';
  const cream = '#fef9ef';
  const cols = getNutritionCols(params);

  // Scalloped wave divider path across y=540
  const scallops: string[] = ['M0,0 L1080,0 L1080,520'];
  for (let x = 1080; x > 0; x -= 90) {
    scallops.push(`Q${x - 45},578 ${x - 90},520`);
  }
  scallops.push('Z');

  return React.createElement(
    'div',
    {
      style: {
        width: '100%',
        height: '100%',
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        backgroundColor: cream,
        fontFamily: 'Poppins',
        color: forest,
        overflow: 'hidden',
      },
    },
    [
      // SCALLOPED MINT TOP + FLOATING SPARKLES SVG
      React.createElement(
        'svg',
        { key: 'bg', width: 1080, height: 1350, viewBox: '0 0 1080 1350', style: { position: 'absolute', top: 0, left: 0 } },
        [
          React.createElement('path', { key: 'sc', d: scallops.join(' '), fill: emerald }),
          React.createElement('circle', { key: 'c1', cx: '980', cy: '110', r: '170', fill: '#34d399', opacity: '0.25' }),
          React.createElement('circle', { key: 'c2', cx: '95', cy: '360', r: '120', fill: '#fde68a', opacity: '0.2' }),
          // Soft warm pedestal oval behind floating ompreng
          React.createElement('ellipse', { key: 'ped', cx: '540', cy: '575', rx: '410', ry: '170', fill: '#d1fae5', opacity: '0.85' }),
        ]
      ),

      // TOP HEADER
      React.createElement(
        'div',
        { key: 'hdr', style: { position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '32px 46px 0 46px', color: '#ffffff' } },
        [
          React.createElement('div', { key: 'l', style: { display: 'flex', alignItems: 'center', gap: '14px' } }, [
            React.createElement(
              'div',
              { key: 'lg', style: { width: '58px', height: '58px', borderRadius: '29px', backgroundColor: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 6px 14px rgba(0,0,0,0.16)' } },
              logoBase64 ? React.createElement('img', { src: logoBase64, style: { width: '50px', height: '50px' } }) : null
            ),
            React.createElement('div', { key: 't', style: { display: 'flex', flexDirection: 'column' } }, [
              React.createElement('span', { key: 'a', style: { fontSize: '15px', fontWeight: 800, letterSpacing: '2px', color: '#fef08a' } }, 'BADAN GIZI NASIONAL'),
              React.createElement('span', { key: 'b', style: { fontSize: '23px', fontWeight: 800, color: '#ffffff', lineHeight: '1.1' } }, sppgName),
            ]),
          ]),
          React.createElement(
            'div',
            {
              key: 'd',
              style: {
                backgroundColor: '#fef08a',
                color: forest,
                borderRadius: '999px',
                padding: '9px 22px',
                fontSize: '19px',
                fontWeight: 800,
                boxShadow: '0 6px 16px rgba(6,78,59,0.2)',
              },
            },
            formattedDate
          ),
        ]
      ),

      // EXPRESSIVE FRESH TITLE
      React.createElement(
        'div',
        { key: 'title', style: { position: 'relative', display: 'flex', alignItems: 'baseline', justifyContent: 'center', gap: '18px', marginTop: '4px' } },
        [
          React.createElement('span', { key: 'h1', style: { fontFamily: 'Lilita One', fontSize: '98px', lineHeight: '0.9', color: '#ffffff', letterSpacing: '2px', textShadow: `6px 6px 0px ${forest}` } }, 'MENU MBG'),
          React.createElement('span', { key: 'scr', style: { fontFamily: 'Pacifico', fontSize: '46px', color: '#fef08a', textShadow: `3px 3px 0px ${forest}` } }, 'Segar!'),
        ]
      ),

      // HERO OMPRENG BREAKING ACROSS SCALLOPED WAVE
      React.createElement(
        'div',
        { key: 'hero', style: { position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: '515px', padding: '0 36px' } },
        isCutout && embeddedPhotoUrl
          ? React.createElement('img', {
              src: embeddedPhotoUrl,
              style: { width: '100%', height: '100%', objectFit: 'contain' },
            })
          : React.createElement(
              'div',
              {
                style: {
                  width: '820px',
                  height: '470px',
                  borderRadius: '34px',
                  border: '10px solid #ffffff',
                  boxShadow: '0 22px 44px rgba(6,78,59,0.2)',
                  overflow: 'hidden',
                  display: 'flex',
                  backgroundColor: '#ecfdf5',
                },
              },
              embeddedPhotoUrl
                ? React.createElement('img', { src: embeddedPhotoUrl, style: { width: '100%', height: '100%', objectFit: 'cover' } })
                : buildPhotoPlaceholder('#ecfdf5', '#059669')
            )
      ),

      // MENU RIBBON + COLORFUL NUTRITION PILLS
      React.createElement(
        'div',
        { key: 'bot', style: { position: 'relative', display: 'flex', flexDirection: 'column', padding: '0 44px', gap: '18px' } },
        [
          React.createElement(
            'div',
            {
              key: 'menu',
              style: {
                backgroundColor: '#ffffff',
                border: `3px solid ${emerald}`,
                borderRadius: '24px',
                padding: '16px 26px',
                textAlign: 'center',
                fontFamily: 'Lilita One',
                fontSize: layout.displayItems.length >= 5 ? '31px' : '35px',
                color: forest,
                lineHeight: '1.18',
                boxShadow: '0 10px 24px rgba(5,150,105,0.1)',
              },
            },
            layout.displayItems.join('  •  ')
          ),

          // 5 Fresh Nutrition Pill Cards
          React.createElement(
            'div',
            { key: 'pills', style: { display: 'flex', gap: '12px', width: '100%' } },
            cols.map((r, idx) =>
              React.createElement(
                'div',
                {
                  key: idx,
                  style: {
                    flex: 1,
                    backgroundColor: idx === 0 ? '#fef3c7' : '#ffffff',
                    border: `3px solid ${idx === 0 ? citrus : emerald}`,
                    borderRadius: '22px',
                    padding: '14px 8px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    boxShadow: '0 8px 18px rgba(6,78,59,0.08)',
                  },
                },
                [
                  React.createElement('span', { key: 'l', style: { fontSize: '16px', fontWeight: 800, color: idx === 0 ? '#b45309' : emerald } }, r.label),
                  React.createElement('span', { key: 'b', style: { fontFamily: 'Lilita One', fontSize: '33px', color: forest, marginTop: '4px', lineHeight: '1.0' } }, r.besar),
                  React.createElement('span', { key: 'lb', style: { fontSize: '12px', fontWeight: 700, color: '#64748b' } }, 'PORSI BESAR'),
                  React.createElement('div', { key: 'd', style: { width: '70%', height: '2px', backgroundColor: '#d1fae5', margin: '6px 0' } }),
                  React.createElement('span', { key: 'k', style: { fontSize: '21px', fontWeight: 800, color: '#0f766e', lineHeight: '1.0' } }, r.kecil),
                  React.createElement('span', { key: 'lk', style: { fontSize: '12px', fontWeight: 700, color: '#64748b', marginTop: '2px' } }, 'PORSI KECIL'),
                ]
              )
            )
          ),
        ]
      ),

      // FOREST GREEN FOOTER BAR
      React.createElement(
        'div',
        { key: 'ftr', style: { position: 'relative', display: 'flex', width: '100%', backgroundColor: forest, padding: '20px 46px', marginTop: '14px' } },
        buildFooterContacts(params, '#ffffff', '#fef08a', 21)
      ),
    ]
  );
}

// ============================================================================
// TEMPLATE 5: RETRO DINER CHECK (Bingkai Kotak Gingham Retro + Kuliner Hits)
// ============================================================================
export function buildBoldSocialPop(params: PosterTemplateParams) {
  const { logoBase64, embeddedPhotoUrl, isCutout, sppgName, formattedDate, layout } = params;
  const crimson = '#e11d48';
  const cream = '#fffbeb';
  const ink = '#1e293b';
  const cols = getNutritionCols(params);

  // Build retro gingham checkerboard border tiles
  const checks: React.ReactElement[] = [];
  const tile = 36;
  for (let y = 0; y < 1350; y += tile) {
    for (let x = 0; x < 1080; x += tile) {
      const isEdge = x < tile * 2 || x >= 1080 - tile * 2 || y < tile * 2 || y >= 1350 - tile * 2;
      if (!isEdge) continue;
      const isDark = ((x / tile) + (y / tile)) % 2 === 0;
      if (isDark) {
        checks.push(React.createElement('rect', { key: `${x}-${y}`, x, y, width: tile, height: tile, fill: crimson }));
      }
    }
  }

  return React.createElement(
    'div',
    {
      style: {
        width: '100%',
        height: '100%',
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: '#ffe4e6',
        fontFamily: 'Poppins',
        color: ink,
        overflow: 'hidden',
        padding: '44px',
      },
    },
    [
      // RETRO GINGHAM CHECKERBOARD BORDER SVG
      React.createElement(
        'svg',
        { key: 'chk', width: 1080, height: 1350, viewBox: '0 0 1080 1350', style: { position: 'absolute', top: 0, left: 0 } },
        checks
      ),

      // INNER BUTTER-CREAM RETRO ARTBOARD
      React.createElement(
        'div',
        {
          key: 'board',
          style: {
            position: 'relative',
            width: '100%',
            height: '100%',
            backgroundColor: cream,
            border: `5px solid ${ink}`,
            borderRadius: '30px',
            boxShadow: `10px 10px 0px ${ink}`,
            padding: '30px 36px 26px 36px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          },
        },
        [
          // HEADER
          React.createElement(
            'div',
            { key: 'hdr', style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: '14px', borderBottom: `3px dashed rgba(30,41,59,0.28)` } },
            [
              React.createElement('div', { key: 'l', style: { display: 'flex', alignItems: 'center', gap: '12px' } }, [
                logoBase64 ? React.createElement('img', { key: 'lg', src: logoBase64, style: { width: '54px', height: '54px' } }) : null,
                React.createElement('div', { key: 't', style: { display: 'flex', flexDirection: 'column' } }, [
                  React.createElement('span', { key: 'a', style: { fontSize: '14px', fontWeight: 800, letterSpacing: '2px', color: crimson } }, 'BADAN GIZI NASIONAL'),
                  React.createElement('span', { key: 'b', style: { fontSize: '22px', fontWeight: 800, color: ink, lineHeight: '1.1' } }, sppgName),
                ]),
              ]),
              React.createElement(
                'div',
                {
                  key: 'd',
                  style: {
                    backgroundColor: crimson,
                    color: '#ffffff',
                    border: `3px solid ${ink}`,
                    borderRadius: '999px',
                    padding: '6px 20px',
                    fontSize: '18px',
                    fontWeight: 800,
                    transform: 'rotate(2deg)',
                  },
                },
                formattedDate
              ),
            ]
          ),

          // RETRO DINER TITLE
          React.createElement(
            'div',
            { key: 'title', style: { display: 'flex', alignItems: 'baseline', justifyContent: 'center', gap: '16px', marginTop: '4px' } },
            [
              React.createElement('span', { key: 'scr', style: { fontFamily: 'Pacifico', fontSize: '44px', color: crimson } }, 'Special'),
              React.createElement('span', { key: 'h1', style: { fontFamily: 'Lilita One', fontSize: '86px', lineHeight: '0.92', color: ink, textShadow: '4px 4px 0px #fda4af' } }, 'MENU MBG'),
            ]
          ),

          // HERO OMPRENG ON RETRO PLATE CIRCLE
          React.createElement(
            'div',
            { key: 'hero', style: { position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: '485px' } },
            isCutout && embeddedPhotoUrl
              ? [
                  React.createElement('div', {
                    key: 'ring',
                    style: {
                      position: 'absolute',
                      width: '470px',
                      height: '470px',
                      borderRadius: '235px',
                      backgroundColor: '#fef3c7',
                      border: `4px dashed ${crimson}`,
                    },
                  }),
                  React.createElement('img', {
                    key: 'img',
                    src: embeddedPhotoUrl,
                    style: { position: 'relative', width: '100%', height: '100%', objectFit: 'contain' },
                  }),
                ]
              : React.createElement(
                  'div',
                  {
                    style: {
                      width: '780px',
                      height: '455px',
                      borderRadius: '26px',
                      border: `5px solid ${ink}`,
                      boxShadow: `8px 8px 0px ${crimson}`,
                      overflow: 'hidden',
                      display: 'flex',
                      backgroundColor: '#ffffff',
                    },
                  },
                  embeddedPhotoUrl
                    ? React.createElement('img', { src: embeddedPhotoUrl, style: { width: '100%', height: '100%', objectFit: 'cover' } })
                    : buildPhotoPlaceholder('#fef3c7', '#be123c')
                )
          ),

          // MENU LINE
          React.createElement(
            'div',
            {
              key: 'menu',
              style: {
                textAlign: 'center',
                fontFamily: 'Lilita One',
                fontSize: layout.displayItems.length >= 5 ? '31px' : '35px',
                color: ink,
                lineHeight: '1.16',
              },
            },
            layout.displayItems.join('  •  ')
          ),

          // RETRO 2-ROW NUTRITION CARD
          React.createElement(
            'div',
            { key: 'gizi', style: { display: 'flex', flexDirection: 'column', border: `3.5px solid ${ink}`, borderRadius: '18px', overflow: 'hidden' } },
            [
              React.createElement('div', { key: 'h', style: { display: 'flex', backgroundColor: crimson, borderBottom: `3px solid ${ink}`, padding: '10px 14px', fontSize: '18px', fontWeight: 800, color: '#ffffff' } }, [
                React.createElement('span', { key: 'c0', style: { width: '22%' } }, 'NILAI GIZI'),
                ...cols.map((r, i) => React.createElement('span', { key: i, style: { flex: 1, textAlign: 'center' } }, r.label)),
              ]),
              React.createElement('div', { key: 'rb', style: { display: 'flex', alignItems: 'center', backgroundColor: '#ffffff', borderBottom: '2px solid #fde68a', padding: '11px 14px', fontSize: '23px', fontWeight: 800, color: ink } }, [
                React.createElement('span', { key: 'c0', style: { width: '22%', fontSize: '20px', color: crimson } }, 'Porsi Besar'),
                ...cols.map((r, i) => React.createElement('span', { key: i, style: { flex: 1, textAlign: 'center' } }, r.besar)),
              ]),
              React.createElement('div', { key: 'rk', style: { display: 'flex', alignItems: 'center', backgroundColor: '#fef3c7', padding: '11px 14px', fontSize: '22px', fontWeight: 700, color: '#334155' } }, [
                React.createElement('span', { key: 'c0', style: { width: '22%', fontSize: '20px', color: ink } }, 'Porsi Kecil'),
                ...cols.map((r, i) => React.createElement('span', { key: i, style: { flex: 1, textAlign: 'center' } }, r.kecil)),
              ]),
            ]
          ),

          // FOOTER
          buildFooterContacts(params, ink, crimson, 20),
        ]
      ),
    ]
  );
}

// ============================================================================
// TEMPLATE 6: NEON POP NIGHT (Kontras Gelap Vibran + Cincin Neon Sosmed)
// ============================================================================
export function buildMinimalistStudio(params: PosterTemplateParams) {
  const { logoBase64, embeddedPhotoUrl, isCutout, sppgName, formattedDate, layout } = params;
  const bg = '#1e1b4b';
  const cyan = '#22d3ee';
  const yellow = '#facc15';
  const pink = '#f472b6';
  const cols = getNutritionCols(params);

  return React.createElement(
    'div',
    {
      style: {
        width: '100%',
        height: '100%',
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        backgroundColor: bg,
        backgroundImage: 'linear-gradient(155deg, #312e81 0%, #1e1b4b 50%, #0f172a 100%)',
        fontFamily: 'Poppins',
        color: '#ffffff',
        overflow: 'hidden',
        padding: '34px 44px 30px 44px',
      },
    },
    [
      // NEON RINGS & FLOATING CONFETTI SVG
      React.createElement(
        'svg',
        { key: 'neon', width: 1080, height: 1350, viewBox: '0 0 1080 1350', style: { position: 'absolute', top: 0, left: 0 } },
        [
          React.createElement('circle', { key: 'r1', cx: '540', cy: '545', r: '310', fill: 'none', stroke: cyan, strokeWidth: '6', opacity: '0.45' }),
          React.createElement('circle', { key: 'r2', cx: '540', cy: '545', r: '345', fill: 'none', stroke: pink, strokeWidth: '3', strokeDasharray: '18,14', opacity: '0.55' }),
          React.createElement('circle', { key: 'g1', cx: '540', cy: '545', r: '270', fill: cyan, opacity: '0.12' }),
          // Floating geometric confetti
          React.createElement('rect', { key: 'f1', x: '84', y: '270', width: '28', height: '28', rx: '6', fill: yellow, transform: 'rotate(20 98 284)' }),
          React.createElement('circle', { key: 'f2', cx: '975', cy: '295', r: '18', fill: pink }),
          React.createElement('circle', { key: 'f3', cx: '115', cy: '760', r: '14', fill: cyan }),
          React.createElement('rect', { key: 'f4', x: '955', y: '735', width: '26', height: '26', rx: '6', fill: yellow, transform: 'rotate(-18 968 748)' }),
        ]
      ),

      // TOP BAR
      React.createElement(
        'div',
        { key: 'hdr', style: { position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' } },
        [
          React.createElement('div', { key: 'l', style: { display: 'flex', alignItems: 'center', gap: '14px' } }, [
            React.createElement(
              'div',
              { key: 'lg', style: { width: '58px', height: '58px', borderRadius: '29px', backgroundColor: '#ffffff', border: `3px solid ${cyan}`, display: 'flex', alignItems: 'center', justifyContent: 'center' } },
              logoBase64 ? React.createElement('img', { src: logoBase64, style: { width: '50px', height: '50px' } }) : null
            ),
            React.createElement('div', { key: 't', style: { display: 'flex', flexDirection: 'column' } }, [
              React.createElement('span', { key: 'a', style: { fontSize: '15px', fontWeight: 800, letterSpacing: '2px', color: cyan } }, 'BADAN GIZI NASIONAL'),
              React.createElement('span', { key: 'b', style: { fontSize: '23px', fontWeight: 800, color: '#ffffff', lineHeight: '1.1' } }, sppgName),
            ]),
          ]),
          React.createElement(
            'div',
            {
              key: 'd',
              style: {
                backgroundColor: yellow,
                color: '#0f172a',
                borderRadius: '999px',
                padding: '8px 22px',
                fontSize: '19px',
                fontWeight: 800,
                transform: 'rotate(-1.5deg)',
              },
            },
            formattedDate
          ),
        ]
      ),

      // NEON POP HEADLINE
      React.createElement(
        'div',
        { key: 'title', style: { position: 'relative', display: 'flex', alignItems: 'baseline', justifyContent: 'center', gap: '18px' } },
        [
          React.createElement('span', { key: 'h1', style: { fontFamily: 'Lilita One', fontSize: '102px', lineHeight: '0.9', color: '#ffffff', letterSpacing: '3px', textShadow: `6px 6px 0px ${pink}` } }, 'MENU MBG'),
          React.createElement('span', { key: 'scr', style: { fontFamily: 'Pacifico', fontSize: '46px', color: yellow } }, 'Today!'),
        ]
      ),

      // HERO OMPRENG FLOATING INSIDE NEON RINGS
      React.createElement(
        'div',
        { key: 'hero', style: { position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: '510px', padding: '0 26px' } },
        isCutout && embeddedPhotoUrl
          ? React.createElement('img', {
              src: embeddedPhotoUrl,
              style: { width: '100%', height: '100%', objectFit: 'contain' },
            })
          : React.createElement(
              'div',
              {
                style: {
                  width: '820px',
                  height: '465px',
                  borderRadius: '30px',
                  border: `5px solid ${cyan}`,
                  boxShadow: '0 24px 50px rgba(0,0,0,0.5)',
                  overflow: 'hidden',
                  display: 'flex',
                  backgroundColor: '#0f172a',
                },
              },
              embeddedPhotoUrl
                ? React.createElement('img', { src: embeddedPhotoUrl, style: { width: '100%', height: '100%', objectFit: 'cover' } })
                : buildPhotoPlaceholder('#1e293b', '#94a3b8')
            )
      ),

      // HIGH-CONTRAST BOTTOM CARD (MENU + DUAL NUTRITION + CONTACTS)
      React.createElement(
        'div',
        {
          key: 'bot',
          style: {
            position: 'relative',
            backgroundColor: 'rgba(15,23,42,0.88)',
            border: `3px solid ${cyan}`,
            borderRadius: '28px',
            padding: '22px 26px',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
            boxShadow: '0 18px 36px rgba(0,0,0,0.45)',
          },
        },
        [
          React.createElement(
            'div',
            { key: 'menu', style: { textAlign: 'center', fontFamily: 'Lilita One', fontSize: layout.displayItems.length >= 5 ? '32px' : '36px', color: yellow, lineHeight: '1.16' } },
            layout.displayItems.join('  •  ')
          ),

          React.createElement(
            'div',
            { key: 'gizi', style: { display: 'flex', flexDirection: 'column', gap: '10px', borderTop: '2px solid rgba(34,211,238,0.35)', borderBottom: '2px solid rgba(34,211,238,0.25)', padding: '14px 0' } },
            [
              React.createElement('div', { key: 'h', style: { display: 'flex', alignItems: 'center' } }, [
                React.createElement('span', { key: 'c0', style: { width: '20%', fontSize: '17px', fontWeight: 800, color: '#94a3b8' } }, 'NILAI GIZI'),
                ...cols.map((r, i) => React.createElement('span', { key: i, style: { flex: 1, textAlign: 'center', fontSize: '17px', fontWeight: 800, color: cyan } }, r.label)),
              ]),
              React.createElement('div', { key: 'rb', style: { display: 'flex', alignItems: 'center' } }, [
                React.createElement('span', { key: 'c0', style: { width: '20%', fontSize: '21px', fontWeight: 800, color: '#ffffff' } }, 'Porsi Besar'),
                ...cols.map((r, i) => React.createElement('span', { key: i, style: { flex: 1, textAlign: 'center', fontFamily: 'Bebas Neue', fontSize: '40px', lineHeight: '1.0', color: '#ffffff', letterSpacing: '1px' } }, r.besar)),
              ]),
              React.createElement('div', { key: 'rk', style: { display: 'flex', alignItems: 'center' } }, [
                React.createElement('span', { key: 'c0', style: { width: '20%', fontSize: '21px', fontWeight: 800, color: pink } }, 'Porsi Kecil'),
                ...cols.map((r, i) => React.createElement('span', { key: i, style: { flex: 1, textAlign: 'center', fontFamily: 'Bebas Neue', fontSize: '36px', lineHeight: '1.0', color: '#fbcfe8', letterSpacing: '1px' } }, r.kecil)),
              ]),
            ]
          ),

          buildFooterContacts(params, '#ffffff', yellow, 21),
        ]
      ),
    ]
  );
}
