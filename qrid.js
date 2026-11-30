/* MagphAARS QRID v1 — shared browser / Node / Apps Script implementation. */
(function(root, factory) {
  var api = factory(typeof module === 'object' && module.exports ? require('./qr-vendor.js') : root.qrcode);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.MagphAARS = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function(qrcode) {
  'use strict';
  var VERSION = 1, MAX_PAYLOAD = 220;
  function clean(value, max, label) {
    var s = String(value || '').trim();
    if (s.length > max || /[\u0000-\u001f\u007f]/.test(s)) throw new Error(label + ' is too long or contains invalid characters.');
    return s;
  }
  function encode(s) { return encodeURIComponent(s).replace(/[!'()*]/g, function(c) { return '%' + c.charCodeAt(0).toString(16).toUpperCase(); }); }
  function uuid() {
    if (typeof crypto === 'undefined' || !crypto.getRandomValues) throw new Error('Secure ID generation needs HTTPS or a local browser file.');
    var bytes = new Uint8Array(16); crypto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 15) | 64; bytes[8] = (bytes[8] & 63) | 128;
    return Array.from(bytes, function(b) { return b.toString(16).padStart(2, '0'); }).join('').toUpperCase();
  }
  function pack(id, ms, org, call, ref) { return ['MA1', id, String(ms), encode(org), encode(call), encode(ref)].join(':'); }
  function parse(payload) {
    if (typeof payload !== 'string' || payload.length > MAX_PAYLOAD) throw new Error('Invalid QRID payload length.');
    var p = payload.split(':');
    if (p.length !== 6 || p[0] !== 'MA1' || !/^[A-F0-9]{32}$/.test(p[1]) || !/^\d{13}$/.test(p[2])) throw new Error('Unrecognised QRID format.');
    var ms = Number(p[2]);
    if (ms < Date.UTC(2020,0,1) || ms > Date.UTC(2100,0,1)) throw new Error('QRID timestamp is outside the supported range.');
    var org, call, ref;
    try { org = clean(decodeURIComponent(p[3]),60,'Organisation'); call = clean(decodeURIComponent(p[4]),40,'Callsign'); ref = clean(decodeURIComponent(p[5]),40,'Episode reference'); } catch(e) { throw new Error('Invalid QRID details: ' + e.message); }
    if (pack(p[1], ms, org, call, ref) !== payload) throw new Error('QRID payload is not canonical.');
    return Object.freeze({version: VERSION, id: p[1], created_at: new Date(ms).toISOString(), organisation: org, callsign: call, episode_reference: ref, payload: payload});
  }
  function matrix(payload) {
    parse(payload);
    var qr = qrcode(0, 'M'); qr.addData(payload, 'Byte'); qr.make();
    var n = qr.getModuleCount();
    if (n > 65) throw new Error('QRID is too detailed for a watch display. Shorten the organisation, callsign or reference.');
    var hex = '', nibble = 0, bits = 0;
    for (var y=0; y<n; y++) for (var x=0; x<n; x++) {
      nibble = (nibble << 1) | (qr.isDark(y,x) ? 1 : 0); bits++;
      if (bits === 4) { hex += nibble.toString(16).toUpperCase(); nibble=0; bits=0; }
    }
    if (bits) hex += (nibble << (4-bits)).toString(16).toUpperCase();
    return {size:n, hex:hex};
  }
  function create(details, suppliedId) {
    details = details || {};
    var at = details.created_at === undefined ? Date.now() : new Date(details.created_at).getTime();
    if (!Number.isSafeInteger(at)) throw new Error('Enter a valid date and time.');
    var id = String(suppliedId || uuid()).replace(/-/g,'').toUpperCase();
    var parsed = parse(pack(id,at,clean(details.organisation,60,'Organisation'),clean(details.callsign,40,'Callsign'),clean(details.episode_reference,40,'Episode reference')));
    return Object.freeze(Object.assign({}, parsed, {matrix:matrix(parsed.payload)}));
  }
  function validate(snapshot) {
    if (!snapshot || typeof snapshot !== 'object') throw new Error('Missing QRID.');
    var parsed = parse(snapshot.payload), expected = matrix(parsed.payload);
    if (snapshot.matrix && (snapshot.matrix.size !== expected.size || snapshot.matrix.hex !== expected.hex)) throw new Error('The QR image does not match its QRID.');
    return Object.freeze(Object.assign({},parsed,{matrix:expected}));
  }
  function dark(m,x,y) { var i=y*m.size+x; return (parseInt(m.hex.charAt(Math.floor(i/4)),16) & (8 >> (i%4))) !== 0; }
  function svg(snapshot) {
    var s=validate(snapshot), m=s.matrix, n=m.size+8, path='';
    for(var y=0;y<m.size;y++) for(var x=0;x<m.size;x++) if(dark(m,x,y)) path+='M'+(x+4)+','+(y+4)+'h1v1h-1z';
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+n+' '+n+'" shape-rendering="crispEdges" role="img" aria-label="Airway session QR code"><rect width="'+n+'" height="'+n+'" fill="white"/><path d="'+path+'" fill="black"/></svg>';
  }
  function handoff(snapshot, base) { var s=validate(snapshot); return (base || 'https://qrid.magphaars.onlyhems.com/').split('#')[0]+'#qrid='+encode(s.payload); }
  return Object.freeze({VERSION:VERSION,MAX_PAYLOAD:MAX_PAYLOAD,create:create,parse:parse,matrix:matrix,validate:validate,svg:svg,dark:dark,handoff:handoff});
});
