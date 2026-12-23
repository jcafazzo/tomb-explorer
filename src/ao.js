function align4(n) { return (n + 3) & ~3; }

export function parseAoBin(buffer) {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const magic = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  if (magic !== 'TEA1') throw new Error('ao.bin magic mismatch');
  let o = 4;
  const version = view.getUint32(o, true); o += 4;
  if (version !== 1) throw new Error('unsupported ao.bin');
  const n = view.getUint32(o, true); o += 4;
  const ao = {};
  for (let i = 0; i < n; i++) {
    const len = view.getUint8(o);
    const name = new TextDecoder().decode(bytes.subarray(o + 1, o + 1 + len));
    o += align4(1 + len);
    const count = view.getUint32(o, true); o += 4;
    ao[name] = new Float32Array(buffer, o, count);
    o += count * 4;
  }
  return ao;
}

function b64ToBuf(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
}

export async function loadAo() {
  if (window.__AO_BIN_B64) return parseAoBin(b64ToBuf(window.__AO_BIN_B64));
  const r = await fetch('./data/ao.bin');
  if (!r.ok) return null;
  return parseAoBin(await r.arrayBuffer());
}
