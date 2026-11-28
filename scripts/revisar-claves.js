// Busca claves en los archivos por commitear (los mismos patrones que la plataforma del hackathon, más Google).
// Uso: node scripts/revisar-claves.js archivo1 archivo2 …  → sale con código 1 si encuentra algo.
const fs = require('fs');
const P = [/\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{20,}/, /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36,}\b|\bgithub_pat_[A-Za-z0-9_]{50,}/,
  /\bAKIA[0-9A-Z]{16}\b/, /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/, /"type"\s*:\s*"service_account"/,
  /AIza[0-9A-Za-z_-]{30,}/, /sb_secret_/, /GOCSPX-/, /\b[0-9]{8,10}:AA[A-Za-z0-9_-]{30,}/];
let n = 0;
for (const f of process.argv.slice(2)) {
  let t; try { if (fs.statSync(f).size > 5e6 || /\.(glb|png|jpe?g|mp3|ogg|wav|woff2?)$/i.test(f)) continue; t = fs.readFileSync(f, 'utf8'); } catch (e) { continue; }
  if (/(^|\/)\.env(\.|$)/.test(f) && !/\.example$/.test(f)) { console.log('archivo .env:', f); n++; }
  t.split('\n').forEach((l, i) => {
    if (P.some(r => r.test(l))) { console.log('posible clave:', f + ':' + (i + 1)); n++; }
    const m = l.match(/eyJ[A-Za-z0-9_-]{8,}\.(eyJ[A-Za-z0-9_-]{8,})\.[A-Za-z0-9_-]{8,}/);
    if (m) { try { if (JSON.parse(Buffer.from(m[1], 'base64').toString()).role === 'service_role') { console.log('service_role:', f + ':' + (i + 1)); n++; } } catch (e) {} }
  });
}
process.exit(n ? 1 : 0);
