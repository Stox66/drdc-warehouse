/**
 * DRDC Warehouse: the connection used by the app at
 * https://stox66.github.io/drdc-warehouse/
 *
 * Lives in the "DRDC Warehouse Inventory" Apps Script project next to Code.gs
 * and uses its store_() and PIN. Data stays in the "DRDC Warehouse App Data"
 * Google Sheet. Every request needs the PIN (Script Properties > APP_PIN).
 */
var API_WRITE = /^(locs|newitems|ccbox|history)\/[A-Za-z0-9._-]{1,120}$/;

// Starting catalog: [name, pallets, lb each, on hand, incoming]. Used only for
// items that have no saved row in the sheet yet.
var BASE_ITEMS = []; /*BASE*/

function doPost(e) {
  var out;
  try {
    var q = JSON.parse(e.postData.contents);
    apiPin_(q.pin);
    if (q.action === 'load') out = apiLoad_(q.tag);
    else if (q.action === 'save') out = apiSave_(q.writes);
    else if (q.action === 'order' && typeof readOrder_ === 'function') out = readOrder_(q);
    else out = { error: 'BAD_ACTION' };
  } catch (err) {
    out = { error: String((err && err.message) || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

/** Right PIN passes. Wrong ones are slowed down, and blocked after many tries. */
function apiPin_(pin) {
  var cache = CacheService.getScriptCache(), n = Number(cache.get('badpins') || 0);
  if (n >= 40) throw new Error('LOCKED');
  if (pinOk_(pin)) return;
  cache.put('badpins', String(n + 1), 600);
  Utilities.sleep(1500);
  throw new Error('WRONG_PIN');
}

function apiRows_(sh) {
  var last = sh.getLastRow();
  return last < 2 ? [] : sh.getRange(2, 1, last - 1, 3).getValues();
}

/** Everything the app needs. Answers {same:true} when nothing changed since tag. */
function apiLoad_(tag) {
  var rows = apiRows_(store_()), raw = '', data = {}, hist = [];
  for (var r = 0; r < rows.length; r++) {
    if (!rows[r][0]) continue;
    raw += rows[r][0] + rows[r][2];
  }
  var now = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, raw, Utilities.Charset.UTF_8));
  if (tag && tag === now) return { same: true };
  for (r = 0; r < rows.length; r++) {
    if (!rows[r][0]) continue;
    var k = split_(rows[r][0]), d;
    try { d = JSON.parse(rows[r][2]); } catch (e) { continue; }
    if (k[0] === 'history') hist.push([k[1], d]);
    else (data[k[0]] = data[k[0]] || {})[k[1]] = d;
  }
  hist.sort(function (a, b) { return (b[1].at || 0) - (a[1].at || 0); });
  data.history = {};
  hist.slice(0, 300).forEach(function (h) { data.history[h[0]] = h[1]; });
  return { tag: now, data: data, base: BASE_ITEMS, orders: typeof readOrder_ === 'function' && ordersReady_() };
}

/**
 * Saves a set of rows together: all of them or none.
 * writes: [{p: 'locs/tuna', d: {...} or null to delete, was: the row's "at" when the app read it, or null}]
 * If another device changed one of the rows first, nothing is saved.
 */
function apiSave_(writes) {
  if (!Array.isArray(writes) || !writes.length || writes.length > 400) return { error: 'BAD_WRITES' };
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sh = store_(), rows = apiRows_(sh), at = {}, i;
    for (i = 0; i < rows.length; i++) if (rows[i][0]) at[rows[i][0]] = i;
    var set = [], add = [], del = [], seen = {}, when = new Date();
    for (i = 0; i < writes.length; i++) {
      var w = writes[i], p = String(w.p);
      if (!API_WRITE.test(p) || seen[p]) return { error: 'BAD_PATH' };
      seen[p] = true;
      var has = Object.prototype.hasOwnProperty.call(at, p), cur = null;
      if (has) { try { cur = JSON.parse(rows[at[p]][2]).at || null; } catch (e) { cur = null; } }
      if ((w.was || null) !== cur) return { conflict: p };
      if (w.d === null) { if (has) del.push(at[p] + 2); continue; }
      var json = JSON.stringify(w.d);
      if (json.length > 48000) return { error: 'TOO_BIG' };
      var line = [p, split_(p)[0], json, when];
      if (has) set.push([at[p] + 2, line]); else add.push(line);
    }
    set.forEach(function (s) { sh.getRange(s[0], 1, 1, 4).setValues([s[1]]); });
    if (add.length) sh.getRange(sh.getLastRow() + 1, 1, add.length, 4).setValues(add);
    del.sort(function (a, b) { return b - a; }).forEach(function (n) { sh.deleteRow(n); });
    SpreadsheetApp.flush();
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}
