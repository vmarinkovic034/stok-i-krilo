// ==========================================================================
// ŠTOK I KRILO — mapa sajta koja se sama dopunjava
//   GET /sitemap.xml
//
// Statična mapa je nabrajala devet adresa i poslednji put je menjana ručno.
// Vesti u njoj nije bilo nijedne, pa pretraživač nije znao da postoje.
// Sada se spisak sastavlja iz istih odobrenih vesti koje vidi i portal:
// svaka nova vest je u mapi čim je urednik odobri.
// ==========================================================================
import { readJSON, KEY_APPROVED } from './_lib.mjs';
import { adresaVesti } from './vest.mjs';

const DOMEN = 'https://stokikrilo.com';

const STRANE = [
  { put: '/',          prioritet: '1.0', ucestalost: 'daily' },
  { put: '/vesti',     prioritet: '0.9', ucestalost: 'daily' },
  { put: '/cene',      prioritet: '0.8', ucestalost: 'daily' },
  { put: '/barometar', prioritet: '0.8', ucestalost: 'weekly' },
  { put: '/kompanije', prioritet: '0.7', ucestalost: 'weekly' },
  { put: '/edukacija', prioritet: '0.6', ucestalost: 'weekly' },
  { put: '/sajmovi',   prioritet: '0.6', ucestalost: 'weekly' },
  { put: '/tenderi',   prioritet: '0.7', ucestalost: 'daily' },
  { put: '/analize',   prioritet: '0.6', ucestalost: 'weekly' },
  { put: '/alati',     prioritet: '0.5', ucestalost: 'monthly' },
];

const esc = (s) => String(s || '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&apos;');

const danas = () => new Date().toISOString().slice(0, 10);

function datumVesti(n) {
  const d = n.datumISO || n.approvedAt;
  if (!d) return danas();
  const t = new Date(d);
  return isNaN(t) ? danas() : t.toISOString().slice(0, 10);
}

export default async () => {
  let vesti = [];
  try { vesti = await readJSON(KEY_APPROVED, []); } catch (e) { vesti = []; }

  const redovi = [];

  for (const s of STRANE) {
    redovi.push(
      '  <url>\n' +
      '    <loc>' + DOMEN + s.put + '</loc>\n' +
      '    <lastmod>' + danas() + '</lastmod>\n' +
      '    <changefreq>' + s.ucestalost + '</changefreq>\n' +
      '    <priority>' + s.prioritet + '</priority>\n' +
      '  </url>'
    );
  }

  // Najnovije vesti idu prve i nose veći prioritet. Pretraživač prvo obilazi
  // ono što je na vrhu spiska, a stare vesti ostaju dostupne bez žurbe.
  const poredane = vesti
    .filter(n => n && n.id && n.title)
    .sort((a, b) => new Date(b.datumISO || b.approvedAt || 0) - new Date(a.datumISO || a.approvedAt || 0));

  poredane.forEach((n, i) => {
    redovi.push(
      '  <url>\n' +
      '    <loc>' + DOMEN + esc(adresaVesti(n)) + '</loc>\n' +
      '    <lastmod>' + datumVesti(n) + '</lastmod>\n' +
      '    <changefreq>monthly</changefreq>\n' +
      '    <priority>' + (i < 20 ? '0.8' : i < 60 ? '0.6' : '0.4') + '</priority>\n' +
      '  </url>'
    );
  });

  const xml =
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    redovi.join('\n') + '\n</urlset>\n';

  return new Response(xml, {
    headers: {
      'content-type': 'application/xml; charset=utf-8',
      'cache-control': 'public, max-age=1800',
    },
  });
};
