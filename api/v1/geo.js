// Visitor country and its currency, for showing prices in local money. Never cached.
const CCY = {
  AE:'AED',AO:'AOA',AR:'ARS',AU:'AUD',AZ:'AZN',BA:'BAM',BD:'BDT',BG:'BGN',BH:'BHD',BR:'BRL',BW:'BWP',
  CA:'CAD',CD:'CDF',CH:'CHF',CI:'XOF',CL:'CLP',CM:'XAF',CN:'CNY',CO:'COP',CR:'CRC',CZ:'CZK',
  DK:'DKK',DO:'DOP',DZ:'DZD',EG:'EGP',ET:'ETB',GB:'GBP',GE:'GEL',GH:'GHS',GT:'GTQ',
  HK:'HKD',HN:'HNL',HU:'HUF',ID:'IDR',IL:'ILS',IN:'INR',IQ:'IQD',IS:'ISK',JM:'JMD',JO:'JOD',JP:'JPY',
  KE:'KES',KH:'KHR',KR:'KRW',KW:'KWD',KZ:'KZT',LB:'LBP',LK:'LKR',MA:'MAD',MD:'MDL',MM:'MMK',MN:'MNT',
  MO:'MOP',MU:'MUR',MW:'MWK',MX:'MXN',MY:'MYR',MZ:'MZN',NA:'NAD',NG:'NGN',NO:'NOK',NP:'NPR',NZ:'NZD',
  OM:'OMR',PA:'PAB',PE:'PEN',PH:'PHP',PK:'PKR',PL:'PLN',PY:'PYG',QA:'QAR',RO:'RON',RS:'RSD',RU:'RUB',
  RW:'RWF',SA:'SAR',SE:'SEK',SG:'SGD',SN:'XOF',TH:'THB',TN:'TND',TR:'TRY',TT:'TTD',TW:'TWD',TZ:'TZS',
  UA:'UAH',UG:'UGX',US:'USD',UY:'UYU',UZ:'UZS',VN:'VND',ZA:'ZAR',ZM:'ZMW',ZW:'USD',
  AT:'EUR',BE:'EUR',CY:'EUR',DE:'EUR',EE:'EUR',ES:'EUR',FI:'EUR',FR:'EUR',GR:'EUR',HR:'EUR',IE:'EUR',
  IT:'EUR',LT:'EUR',LU:'EUR',LV:'EUR',MT:'EUR',NL:'EUR',PT:'EUR',SI:'EUR',SK:'EUR'
};
module.exports = function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ ok: false, error: 'METHOD_NOT_ALLOWED' });
  const c = String(req.headers['x-vercel-ip-country'] || '').toUpperCase().slice(0, 2);
  res.setHeader('Cache-Control', 'private, no-store');
  return res.status(200).json({ ok: true, country: /^[A-Z]{2}$/.test(c) ? c : '', ccy: CCY[c] || '' });
};
