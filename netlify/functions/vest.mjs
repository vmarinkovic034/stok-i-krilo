// ==========================================================================
// ŠTOK I KRILO — jedna vest na svojoj adresi
//   GET /vesti/<naslov-u-slugu>-<oznaka>
//
// Zašto postoji: portal se ceo iscrtava JavaScriptom iz jednog index.html,
// pa vest nije imala svoju adresu. Pretraživač je video samo naslovnu, a
// podeljen link je otvarao početnu stranu bez naslova i slike te vesti.
// Ova funkcija vraća gotov HTML sa naslovom, opisom, slikom i tekstom, pa
// vest postoji i za pretragu i za onoga ko je dobije na Vajberu.
//
// Strana je namerno samostalna i lagana — bez Chart.js, bez učitavanja
// celog portala. Ko dođe sa pretrage, prvo vidi tekst, a odatle vodi dalje.
// ==========================================================================
import { readJSON, KEY_APPROVED } from './_lib.mjs';

const DOMEN = 'https://stokikrilo.com';

// Slug mora da se računa isto ovde i u index.html. Ako se razlikuju, portal
// vodi na adresu koju server ne prepoznaje.
export function uSlug(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/č|ć/g, 'c').replace(/š/g, 's').replace(/ž/g, 'z')
    .replace(/đ/g, 'dj').replace(/dž/g, 'dz')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 70)
    .replace(/-+$/, '');
}

export const adresaVesti = (n) =>
  '/vesti/' + (uSlug(n.title) || 'vest') + '-' + encodeURIComponent(n.id || '');

const esc = (s) => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

// Slika za deljenje i za vrh strane. Ako je vest došla sa saopštenjem koje
// nosi fotografiju, ide ona. Inače naša ilustracija iz biblioteke, izabrana
// po temi naslova — ista vest uvek dobija istu sliku.
const ILUSTRACIJE = {
  energija: 4, gradiliste: 8, montaza: 8, okov: 7, pogon: 9, staklo: 5,
};
const RECI = {
  energija:   ['energetsk', 'energij', 'subvencij', 'sanacij', 'izolacij', 'ustec', 'ušted', 'efikasn', 'u-vrednost', 'toplotn'],
  okov:       ['okov', 'kvak', 'šarka', 'šarke', 'brav', 'ručic', 'standard', 'en 1', 'propis', 'sertifikat', 'klas'],
  montaza:    ['montaž', 'ugradnj', 'izvođač', 'majstor', 'monter', 'zaposlen', 'radnik'],
  staklo:     ['stakl', 'zastakljenj', 'troslojn', 'dvoslojn', 'float', 'laminiran', 'termopan', 'prozor', 'vrat', 'profil', 'pvc'],
  pogon:      ['proizvodn', 'fabrik', 'pogon', 'ekstruzij', 'mašin', 'kapacitet', 'recikl', 'preuzima', 'akvizicij', 'sajam', 'tržišt'],
  gradiliste: ['gradilišt', 'gradnj', 'izgradnj', 'stambena', 'stanov', 'investicij', 'obnov', 'dozvol', 'fasad'],
};
const RED = ['energija', 'okov', 'montaza', 'staklo', 'gradiliste', 'pogon'];

function slikaVesti(n) {
  if (n.img) return n.img;
  const t = ((n.title || '') + ' ' + (n.desc || '')).toLowerCase();
  let tema = RED.find(k => (RECI[k] || []).some(r => t.indexOf(r) !== -1)) || 'pogon';
  const koliko = ILUSTRACIJE[tema] || 1;
  // Otisak oznake vesti bira jednu od slika te teme; isti tekst uvek istu.
  let zbir = 0;
  const kljuc = String(n.id || n.title || '');
  for (let i = 0; i < kljuc.length; i++) zbir = (zbir * 31 + kljuc.charCodeAt(i)) % 100000;
  const broj = String((zbir % koliko) + 1).padStart(2, '0');
  return DOMEN + '/assets/foto/' + tema + '-' + broj + '.jpg';
}

// Telo vesti stiže sa prelomima redova. Na portalu ih drži CSS, ovde se
// pretvaraju u prave pasuse, da ih pretraživač i čitač ekrana vide kao tekst.
function pasusi(telo) {
  return String(telo || '')
    .split(/\n{1,}/)
    .map(p => p.trim())
    .filter(Boolean)
    .map(p => '<p>' + esc(p) + '</p>')
    .join('\n');
}

function strana(n, srodne) {
  const naslov = esc(n.title);
  const opis = esc((n.desc || String(n.body || '').slice(0, 180)).slice(0, 300));
  const adresa = DOMEN + adresaVesti(n);
  const slika = slikaVesti(n);
  const izvor = n.url
    ? '<a href="' + esc(n.url) + '" target="_blank" rel="noopener nofollow">' + esc(n.source || 'izvor') + ' ↗</a>'
    : esc(n.source || 'Redakcija');

  const podaci = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: n.title,
    description: n.desc || '',
    image: [slika],
    datePublished: n.datumISO || undefined,
    inLanguage: 'sr-Latn-RS',
    articleSection: n.catLabel || undefined,
    author: { '@type': 'Organization', name: 'Štok i Krilo' },
    publisher: { '@type': 'Organization', name: 'ŠTOK I KRILO', url: DOMEN },
    mainEntityOfPage: { '@type': 'WebPage', '@id': adresa },
  };

  const drugeVesti = srodne.map(s => `
      <a href="${adresaVesti(s)}" class="blok">
        <div class="rubrika">${esc(s.catLabel || '')}</div>
        <div class="naslovic">${esc(s.title)}</div>
        <div class="datum">${esc(s.date || '')}</div>
      </a>`).join('');

  return `<!DOCTYPE html>
<html lang="sr-Latn">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${naslov} — ŠTOK I KRILO</title>
<meta name="description" content="${opis}" />
<link rel="canonical" href="${esc(adresa)}" />
<meta property="og:type" content="article" />
<meta property="og:site_name" content="ŠTOK I KRILO" />
<meta property="og:locale" content="sr_RS" />
<meta property="og:url" content="${esc(adresa)}" />
<meta property="og:title" content="${naslov}" />
<meta property="og:description" content="${opis}" />
<meta property="og:image" content="${esc(slika)}" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${naslov}" />
<meta name="twitter:description" content="${opis}" />
<meta name="twitter:image" content="${esc(slika)}" />
<link rel="icon" type="image/png" sizes="32x32" href="/assets/brend/znak-32.png" />
<link rel="apple-touch-icon" href="/assets/brend/znak-180.png" />
<meta name="theme-color" content="#17284F" />
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Playfair+Display:wght@700;800&display=swap" rel="stylesheet" />
<script type="application/ld+json">${JSON.stringify(podaci)}</script>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:Inter,system-ui,sans-serif;background:#fafafa;color:#111;line-height:1.6}
  a{color:#17284F}
  .traka{background:#fff;border-bottom:1px solid #e5e7eb}
  .sredina{max-width:760px;margin:0 auto;padding:0 20px}
  .zaglavlje{display:flex;align-items:center;justify-content:space-between;height:76px}
  .logo{display:block;text-decoration:none}
  .logo img{height:34px;width:auto;display:block}
  .logo span{display:block;font-family:Inter,sans-serif;font-size:9px;font-weight:600;letter-spacing:.18em;color:#9ca3af;text-transform:uppercase;margin-top:5px}
  .meni{display:flex;gap:18px;font-size:13px;font-weight:600;letter-spacing:.04em;text-transform:uppercase}
  .meni a{color:#4b5563;text-decoration:none}
  .meni a:hover{color:#17284F}
  article{background:#fff;border:1px solid #e9ebee;margin:28px auto;padding:38px 42px 44px;max-width:760px}
  .rubrika{font-size:11px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#17284F;margin-bottom:12px}
  h1{font-family:Playfair Display,serif;font-size:34px;line-height:1.2;font-weight:800;color:#0b1220;margin-bottom:16px}
  .podaci{font-size:13px;color:#8b93a1;padding-bottom:18px;border-bottom:1px solid #f0f1f3;margin-bottom:24px}
  .podaci a{color:#17284F;text-decoration:none}
  .slika{width:100%;height:auto;aspect-ratio:16/9;object-fit:cover;margin-bottom:8px;background:#eef1f4}
  .potpis{font-size:11px;color:#a3a9b4;margin-bottom:26px}
  .telo p{margin-bottom:17px;font-size:17px;color:#2b3340}
  .uvod{font-size:18px;color:#4b5563;font-weight:500;margin-bottom:22px}
  .prijava{margin-top:36px;padding:24px;background:#17284F;color:#fff}
  .prijava h2{font-family:Playfair Display,serif;font-size:20px;margin-bottom:6px}
  .prijava p{font-size:14px;color:#9fb2c8;margin-bottom:14px}
  .prijava form{display:flex;gap:8px;flex-wrap:wrap}
  .prijava input{flex:1;min-width:200px;padding:11px 13px;border:1px solid #2b4360;background:#fff;font-size:14px;font-family:inherit}
  .prijava button{padding:11px 22px;background:#f3b43f;color:#17284F;border:none;font-weight:700;font-size:14px;cursor:pointer;font-family:inherit}
  .prijava .poruka{font-size:13px;color:#9fe3b0;margin-top:10px;display:none}
  .srodno{max-width:760px;margin:0 auto 46px;padding:0 20px}
  .srodno h2{font-family:Playfair Display,serif;font-size:21px;margin-bottom:14px;color:#0b1220}
  .blok{display:block;background:#fff;border:1px solid #e9ebee;padding:16px 18px;margin-bottom:10px;text-decoration:none}
  .blok:hover{border-color:#17284F}
  .naslovic{font-family:Playfair Display,serif;font-size:17px;font-weight:700;color:#0b1220;line-height:1.3;margin:4px 0}
  .datum{font-size:12px;color:#9ca3af}
  .podnozje{background:#0b1220;color:#8b98a8;font-size:13px;padding:26px 0;text-align:center}
  .podnozje a{color:#c5d2e0;text-decoration:none;margin:0 8px}
  @media(max-width:640px){article{padding:26px 20px 32px;margin:16px auto;border-left:none;border-right:none}h1{font-size:26px}.meni{display:none}}
</style>
</head>
<body>

<div class="traka">
  <div class="sredina zaglavlje">
    <a href="/" class="logo"><img src="/assets/brend/stok-krilo-tamni.png" alt="ŠTOK &amp; KRILO" width="873" height="202" /><span>Balkansko tržište prozora i fasada</span></a>
    <nav class="meni">
      <a href="/vesti">Vesti</a><a href="/cene">Cene</a><a href="/barometar">Barometar</a>
      <a href="/kompanije">Kompanije</a><a href="/tenderi">Tenderi</a>
    </nav>
  </div>
</div>

<article>
  <div class="rubrika">${esc(n.catLabel || 'Vest')}</div>
  <h1>${naslov}</h1>
  <div class="podaci">Redakcija Štok &amp; Krilo · ${esc(n.date || '')} · Izvor: ${izvor}</div>
  <img class="slika" src="${esc(slika)}" alt="" />
  <div class="potpis">${n.img ? 'Foto: ' + esc(n.fotoPotpis || n.source || '') : 'Ilustracija (AI) · Štok &amp; Krilo'}</div>
  ${n.desc ? '<p class="uvod">' + esc(n.desc) + '</p>' : ''}
  <div class="telo">${pasusi(n.body)}</div>

  <div class="prijava">
    <h2>Svakog jutra, pre kafe</h2>
    <p>Vesti, cene materijala i tenderi iz branše na jedno mesto. Bez reklama u tekstu.</p>
    <form onsubmit="return posalji(event)">
      <input type="email" name="email" required placeholder="vasa@adresa.com" />
      <button type="submit">Prijavi se</button>
    </form>
    <div class="poruka" id="poruka">Hvala, prijava je zabeležena.</div>
  </div>
</article>

${srodne.length ? '<div class="srodno"><h2>Još iz industrije</h2>' + drugeVesti + '</div>' : ''}

<div class="podnozje">
  <img src="/assets/brend/stok-krilo-beli.png" alt="ŠTOK &amp; KRILO" width="873" height="202" style="height:22px;width:auto;margin:0 auto 14px;display:block;opacity:.9" />
  <a href="/">Početna</a><a href="/vesti">Vesti</a><a href="/barometar">Barometar cena</a><a href="/sajmovi">Sajmovi</a>
  <div style="margin-top:10px;color:#5d6b7c">ŠTOK I KRILO · industrijski portal za prozore, vrata, staklo i fasade</div>
</div>

<script>
async function posalji(e){
  e.preventDefault();
  var f=e.target, d=f.querySelector('input').value;
  try{
    await fetch('/api/prijave',{method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({tip:'newsletter',email:d})});
    f.style.display='none';
    document.getElementById('poruka').style.display='block';
  }catch(x){ document.getElementById('poruka').textContent='Prijava nije prošla, pokušajte kasnije.'; document.getElementById('poruka').style.display='block'; }
  return false;
}
</script>
</body>
</html>`;
}

function nemaVesti() {
  return new Response(
    '<!DOCTYPE html><html lang="sr-Latn"><head><meta charset="utf-8">' +
    '<title>Vest nije pronađena — ŠTOK I KRILO</title><meta name="robots" content="noindex">' +
    '<style>body{font-family:Inter,system-ui,sans-serif;background:#fafafa;color:#111;text-align:center;padding:90px 20px}' +
    'a{color:#17284F}</style></head><body><h1>Ove vesti nema</h1>' +
    '<p>Moguće je da je adresa pogrešno prepisana.</p>' +
    '<p><a href="/vesti">Pogledajte najnovije vesti</a></p></body></html>',
    { status: 404, headers: { 'content-type': 'text/html; charset=utf-8' } }
  );
}

export default async (req) => {
  const url = new URL(req.url);
  let slug = url.searchParams.get('slug') || '';
  if (!slug) slug = decodeURIComponent(url.pathname.replace(/^\/+vesti\/?/, '').replace(/\/+$/, ''));
  slug = slug.replace(/\/+$/, '');

  const vesti = await readJSON(KEY_APPROVED, []);
  // Bez oznake nema šta da se prikaže. Ranije je ovde stajalo preusmerenje na
  // /vesti, a to je pravilo petlju: Netlify pravilo je hvatalo i samu stranu
  // /vesti, pa je ona vraćala sebe u krug i strana se nije otvarala.
  if (!slug || !vesti.length) return nemaVesti();

  // Oznaka vesti stoji na kraju sluga. Ako je naslov u međuvremenu ispravljen,
  // stara adresa i dalje vodi na vest, a odatle 301 na novu — podeljen link
  // ostaje živ, a pretraživač vidi jednu adresu umesto dve.
  const oznaka = decodeURIComponent((slug.split('-').pop() || ''));
  let n = vesti.find(v => v && v.id === oznaka);
  if (!n) n = vesti.find(v => v && uSlug(v.title) === slug.replace(/-[^-]+$/, ''));

  if (!n) return nemaVesti();

  const prava = adresaVesti(n);
  if (decodeURIComponent(url.pathname) !== decodeURIComponent(prava)) {
    return new Response(null, { status: 301, headers: { location: prava } });
  }

  const red = vesti.indexOf(n);
  const srodne = vesti
    .filter((v, i) => i !== red && v && v.id)
    .sort((a, b) => (b.cat === n.cat ? 1 : 0) - (a.cat === n.cat ? 1 : 0))
    .slice(0, 4);

  return new Response(strana(n, srodne), {
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'public, max-age=600, s-maxage=600',
    },
  });
};
