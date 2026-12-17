/* What the owner can change on the live website himself, from the staff console > Technicals
   (owner 17 December 2026: "in there we are going to be able to fix anything we want to fix on the website…
   I may want to change the music").

   One document in the private bucket, staff/site.json:
     words : { "<the English on the page>": "<the owner's wording>" }  applied by the i18n engine in ftm-app.js
     music : { on, v, vol, name, size, at, by }                        the song sound.js plays
   The song's bytes live beside it at site/music.mp3 and are served by /api/v1/site?music=<v>.

   A word change goes live in English at once. The other 49 languages keep the wording they already have
   (their file is keyed by the OLD English), so no visitor is ever shown untranslated English; the console
   says so and the change is in the permanent record, so the translation follows in the next release. */
const P = require('./push');
const DOC = 'staff/site.json', MUSIC = 'site/music.mp3';
const EMPTY = { words: {}, music: { on: false, v: '', vol: 0.5 } };
let cache = { at: 0, doc: null };

function tidy(d) {
  const w = {}, src = (d && d.words) || {};
  Object.keys(src).slice(0, 400).forEach(k => { const v = String(src[k] == null ? '' : src[k]); if (k && v) w[k] = v; });
  const m = (d && d.music) || {};
  return {
    words: w,
    music: { on: !!m.on, v: String(m.v || ''), vol: Math.min(1, Math.max(0.05, Number(m.vol) || 0.5)), name: String(m.name || ''), size: Number(m.size) || 0, at: m.at || '', by: m.by || '' }
  };
}
async function read(admin, fresh) {
  if (!fresh && cache.doc && Date.now() - cache.at < 20000) return cache.doc;
  let d = EMPTY;
  try { d = await P.read(admin, DOC, EMPTY); } catch (e) { d = EMPTY; }
  const doc = tidy(d); cache = { at: Date.now(), doc }; return doc;
}
async function write(admin, doc) { const t = tidy(doc); await P.write(admin, DOC, t); cache = { at: Date.now(), doc: t }; return t; }
/* What a visitor's browser is told: the wording and which song, never who changed it or when. */
function pub(doc) { return { words: doc.words, music: { on: doc.music.on, v: doc.music.v, vol: doc.music.vol } }; }
async function putMusic(admin, buf, type) {
  const r = await admin.storage.from(P.BUCKET).upload(MUSIC, buf, { upsert: true, contentType: type || 'audio/mpeg', cacheControl: '0' });
  if (r.error) throw new Error(r.error.message);
}
async function getMusic(admin) {
  const r = await admin.storage.from(P.BUCKET).download(MUSIC);
  if (r.error || !r.data) return null;
  return Buffer.from(await r.data.arrayBuffer());
}
module.exports = { read, write, pub, putMusic, getMusic, DOC, MUSIC, _reset: () => { cache = { at: 0, doc: null }; } };
