// Προαιρετικός proxy για το OpenCar API (Cloudflare Worker).
// Χρειάζεται ΜΟΝΟ αν η εφαρμογή δείξει ότι δεν μπορεί να επικοινωνήσει με το
// OpenCar από τον browser (δηλ. το API δεν στέλνει CORS headers).
//
// Στήσιμο: dash.cloudflare.com → Workers & Pages → Create → Worker →
// επικόλλησε αυτό το αρχείο → Deploy. Μετά, στις Ρυθμίσεις (⚙) της εφαρμογής
// βάλε ως «Διεύθυνση API» το URL του worker, π.χ.
//   https://opencar-proxy.<το-όνομά-σου>.workers.dev/
//
// Σημείωση: το OpenCar επιτρέπει 1 αίτημα/δευτερόλεπτο ανά IP, και όλοι όσοι
// περνούν από τον ίδιο proxy μοιράζονται αυτό το όριο.

const UPSTREAM = 'https://opencar.data.gov.gr/api/v1/vehicles/';
// Βάλε εδώ τη διεύθυνση της εφαρμογής σου (π.χ. 'https://onoma.github.io')
// για να μην μπορεί να τον χρησιμοποιεί άλλος ιστότοπος.
const ALLOW_ORIGIN = '*';

const cors = {
  'Access-Control-Allow-Origin': ALLOW_ORIGIN,
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Accept',
  'Access-Control-Expose-Headers': 'Retry-After, X-Sample-Data, X-Data-Stale, X-Data-As-Of',
};

export default {
  async fetch(request) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (request.method !== 'GET') return new Response('Method not allowed', { status: 405, headers: cors });

    const plate = decodeURIComponent(new URL(request.url).pathname.replace(/^\/+/, ''));
    if (!/^[A-Za-z0-9Α-Ωα-ω\- ]{3,12}$/.test(plate)) {
      return new Response(JSON.stringify({ detail: 'invalid plate' }), {
        status: 400, headers: { ...cors, 'Content-Type': 'application/json' },
      });
    }

    const upstream = await fetch(UPSTREAM + encodeURIComponent(plate), { headers: { Accept: 'application/json' } });
    const headers = new Headers(cors);
    for (const h of ['Content-Type', 'Retry-After', 'X-Sample-Data', 'X-Data-Stale', 'X-Data-As-Of']) {
      const v = upstream.headers.get(h);
      if (v) headers.set(h, v);
    }
    headers.set('Cache-Control', 'no-store');
    return new Response(upstream.body, { status: upstream.status, headers });
  },
};
