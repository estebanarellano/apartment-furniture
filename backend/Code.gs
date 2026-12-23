/**
 * Apartment furniture: backend for the shared list at the GitHub Pages site.
 * It reads and writes the "App items", "App options", "App people" and "App rooms" tabs of
 * the Google Sheet this script is attached to (and creates any that are missing), saves
 * uploaded photos to Drive, and looks up a product's main photo, name and price from its link.
 *
 * Open it from the sheet (Extensions > Apps Script) so it is attached to that sheet.
 * Deploy once: Deploy > New deployment > type "Web app",
 * Execute as "Me", Who has access "Anyone". Copy the Web app URL into the site.
 */

// The house code lives in the sheet, in the "App settings" tab next to house_code (the tab is
// created the first time this runs). Everyone using the site types it once. Keeping it in the
// sheet means this file can be replaced as a whole on updates, and the code never reaches GitHub.
// HOUSE_CODE below is only used when that cell is empty.
const HOUSE_CODE = 'CHANGE-ME';
const SETTINGS_TAB = 'App settings';

const PHOTO_FOLDER = 'Apartment furniture photos';
const TABS = {
  items:   { name: 'App items',   cols: ['id', 'room', 'name', 'qty', 'est', 'status', 'pick', 'pay', 'paid', 'notes', 'order', 'updated'] },
  options: { name: 'App options', cols: ['id', 'item', 'name', 'price', 'link', 'photo', 'notes', 'created'] },
  people:  { name: 'App people',  cols: ['id', 'name'] },
  rooms:   { name: 'App rooms',   cols: ['id', 'name', 'color', 'order'] }
};
const JSON_COLS = ['pay', 'paid'];

function doGet(e) { return handle_(e && e.parameter ? e.parameter : {}); }
function doPost(e) {
  let p = {};
  try { p = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (err) {}
  return handle_(p);
}

function handle_(p) {
  try {
    const code = houseCode_();
    if (!code) return out_({ ok: false, error: 'Set the house code in the App settings tab first' });
    if (String(p.code || '').trim().toLowerCase() !== code.toLowerCase()) return out_({ ok: false, error: 'code' });
    const a = p.action || 'all';
    if (a === 'all') return out_(Object.assign({ ok: true, at: Date.now() }, readAll_()));
    if (a === 'save') return out_(locked_(() => { upsert_(p.kind, p.row); return { ok: true }; }));
    if (a === 'delete') return out_(locked_(() => { remove_(p.kind, p.id); return { ok: true }; }));
    if (a === 'photo') return out_({ ok: true, url: savePhoto_(p.data, p.type) });
    if (a === 'lookup') return out_(Object.assign({ ok: true }, lookup_(p.url)));
    return out_({ ok: false, error: 'Unknown action' });
  } catch (err) {
    return out_({ ok: false, error: String((err && err.message) || err) });
  }
}

// Reads house_code from the "App settings" tab, making the tab if it isn't there yet.
function houseCode_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SETTINGS_TAB);
  if (!sh) { sh = ss.insertSheet(SETTINGS_TAB); sh.getRange(1, 1, 2, 2).setValues([['key', 'value'], ['house_code', '']]); }
  const rows = sh.getDataRange().getValues();
  for (const r of rows) if (String(r[0]).trim() === 'house_code' && String(r[1]).trim()) return String(r[1]).trim();
  return HOUSE_CODE && HOUSE_CODE !== 'CHANGE-ME' ? HOUSE_CODE : '';
}

function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function locked_(fn) { const l = LockService.getScriptLock(); l.waitLock(20000); try { return fn(); } finally { l.releaseLock(); } }

function tab_(kind) {
  const t = TABS[kind];
  if (!t) throw new Error('Unknown list');
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(t.name);
  if (!sh) { sh = ss.insertSheet(t.name); sh.appendRow(t.cols); }
  return sh;
}

function read_(kind) {
  const sh = tab_(kind), v = sh.getDataRange().getValues(), head = v.shift() || [];
  return v.filter(r => String(r[0]) !== '').map(r => {
    const o = {};
    head.forEach((k, i) => {
      let x = r[i];
      if (JSON_COLS.indexOf(k) >= 0) { try { x = x ? JSON.parse(x) : {}; } catch (e) { x = {}; } }
      else if (x instanceof Date) x = x.toISOString();
      o[k] = x;
    });
    return o;
  });
}
function readAll_() { return { items: read_('items'), options: read_('options'), people: read_('people'), rooms: read_('rooms') }; }

function cell_(k, v) {
  if (JSON_COLS.indexOf(k) >= 0) return JSON.stringify(v || {});
  if (v === null || v === undefined) return '';
  if (typeof v === 'string' && /^[=+\-@]/.test(v)) return "'" + v; // keep text from being read as a formula
  return v;
}

function upsert_(kind, row) {
  if (!row || !row.id) throw new Error('Missing id');
  const sh = tab_(kind), cols = TABS[kind].cols;
  const vals = [cols.map(k => cell_(k, row[k]))];
  const last = sh.getLastRow();
  const ids = last ? sh.getRange(1, 1, last, 1).getValues().map(r => String(r[0])) : [];
  const i = ids.indexOf(String(row.id));
  if (i > 0) sh.getRange(i + 1, 1, 1, cols.length).setValues(vals);
  else sh.getRange(last + 1, 1, 1, cols.length).setValues(vals);
}

function remove_(kind, id) {
  const sh = tab_(kind), last = sh.getLastRow();
  if (!last) return;
  const ids = sh.getRange(1, 1, last, 1).getValues().map(r => String(r[0]));
  const i = ids.indexOf(String(id));
  if (i > 0) sh.deleteRow(i + 1);
}

function folder_() {
  const it = DriveApp.getFoldersByName(PHOTO_FOLDER);
  return it.hasNext() ? it.next() : DriveApp.createFolder(PHOTO_FOLDER);
}

function savePhoto_(b64, type) {
  if (!b64) throw new Error('No photo');
  if (b64.length > 8000000) throw new Error('That photo is too large');
  const blob = Utilities.newBlob(Utilities.base64Decode(b64), type || 'image/jpeg', 'photo-' + Date.now() + '.jpg');
  const f = folder_().createFile(blob);
  f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return 'https://drive.google.com/thumbnail?id=' + f.getId() + '&sz=w1000';
}

// Finds a product page's main photo, title and price from its meta tags or product data.
function lookup_(url) {
  url = String(url || '').trim();
  if (!/^https?:\/\//i.test(url)) return { image: '', title: '', price: '' };
  const res = UrlFetchApp.fetch(url, {
    muteHttpExceptions: true, followRedirects: true,
    headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', 'Accept-Language': 'en-US,en;q=0.9' }
  });
  if (res.getResponseCode() >= 400) return { image: '', title: '', price: '', blocked: res.getResponseCode() };
  const html = res.getContentText().slice(0, 800000);
  const meta = (names) => {
    for (const n of names) {
      const a = new RegExp('<meta[^>]+(?:property|name|itemprop)=["\']' + n + '["\'][^>]*content=["\']([^"\']+)["\']', 'i').exec(html)
             || new RegExp('<meta[^>]+content=["\']([^"\']+)["\'][^>]*(?:property|name|itemprop)=["\']' + n + '["\']', 'i').exec(html);
      if (a) return a[1];
    }
    return '';
  };
  const clean = (s) => String(s || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\\u002F/gi, '/').replace(/\\\//g, '/').trim();
  let image = clean(meta(['og:image:secure_url', 'og:image', 'twitter:image', 'twitter:image:src', 'image']));
  if (!image) { const m = /"image"\s*:\s*\[?\s*"(https?:[^"]+)"/i.exec(html); if (m) image = clean(m[1]); }
  if (image.indexOf('//') === 0) image = 'https:' + image;
  else if (image.indexOf('/') === 0) image = url.match(/^https?:\/\/[^\/]+/i)[0] + image;
  if (!/^https:\/\//i.test(image)) image = '';
  let title = clean(meta(['og:title', 'twitter:title']));
  if (!title) { const t = /<title[^>]*>([^<]+)<\/title>/i.exec(html); if (t) title = clean(t[1]); }
  let price = clean(meta(['product:price:amount', 'og:price:amount', 'price']));
  if (!price) { const m = /"price"\s*:\s*"?([0-9][0-9,]*(?:\.[0-9]{1,2})?)"?/i.exec(html); if (m) price = m[1]; }
  price = price.replace(/,/g, '');
  return { image: image, title: title.slice(0, 140), price: /^[0-9]+(\.[0-9]+)?$/.test(price) ? Number(price) : '' };
}

// Run this once from the editor (select "authorize" and press Run) to grant access before deploying.
function authorize() {
  houseCode_();
  readAll_();
  folder_();
  UrlFetchApp.fetch('https://www.google.com', { muteHttpExceptions: true });
}
