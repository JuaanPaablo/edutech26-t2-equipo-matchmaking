#!/usr/bin/env node
// Puente Telegram ↔ n8n local, sin webhook público: pregunta a Telegram por mensajes nuevos (getUpdates,
// "long polling") y se los pasa a n8n (/webhook/mascota-chat); la respuesta del aprendiz vuelve al chat.
// Notas de voz: se bajan y van a Gemini tal cual (OGG/Opus), sin convertir.
//
// Uso:  TELEGRAM_TOKEN=123:ABC node telegram-puente.mjs
//   o   guarda el token en el Llavero:  security add-generic-password -a arena -s "Telegram bot La Arena" -w
//       y ejecuta sin variable:          node telegram-puente.mjs
import { execFileSync } from 'node:child_process';

const N8N = process.env.N8N_URL || 'http://localhost:5678/webhook';
let TOKEN = process.env.TELEGRAM_TOKEN || '';
if (!TOKEN) {
  try { TOKEN = execFileSync('security', ['find-generic-password', '-a', 'arena', '-s', 'Telegram bot La Arena', '-w']).toString().trim(); } catch {}
}
if (!TOKEN) { console.error('Falta el token del bot. Créalo con @BotFather y pásalo en TELEGRAM_TOKEN o en el Llavero (ver arriba).'); process.exit(1); }

const TG = `https://api.telegram.org/bot${TOKEN}`;
const tg = async (metodo, datos) => {
  const r = await fetch(`${TG}/${metodo}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(datos || {}) });
  const j = await r.json(); if (!j.ok) throw new Error(`${metodo}: ${j.description}`); return j.result;
};
const n8n = async (ruta, cuerpo) => {
  const r = await fetch(`${N8N}/${ruta}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) });
  return r.json();
};

const yo = await tg('getMe');
// En producción el bot entrega los mensajes al Worker por webhook (/tg). Este puente solo sirve en local:
// si hay un webhook puesto, no lo quita salvo que se pida con --forzar (getUpdates no funciona con webhook).
const wh = await tg('getWebhookInfo');
if (wh.url && !process.argv.includes('--forzar')) {
  console.error(`El bot ya entrega sus mensajes a ${wh.url} (producción). No arranco para no desconectarlo.\nPara usar el puente local de todos modos: node telegram-puente.mjs --forzar  (y luego vuelve a poner el webhook).`);
  process.exit(2);
}
await tg('deleteWebhook', { drop_pending_updates: false }).catch(() => {});
await n8n('mascota-chat-config', { telegram_bot: yo.username });
console.log(`Puente listo: @${yo.username} → ${N8N}. La app ya puede mostrar el QR. Ctrl+C para parar.`);

async function atender(msg) {
  const chat = msg.chat.id;
  const nombre = [msg.from?.first_name, msg.from?.last_name].filter(Boolean).join(' ');
  const cuerpo = { canal: 'telegram', chat: String(chat), nombre, texto: msg.text || msg.caption || '' };
  const voz = msg.voice || msg.audio;
  if (voz) {
    if (voz.file_size > 15e6) { await tg('sendMessage', { chat_id: chat, text: 'Ese audio es muy largo 😅 ¿Me mandas uno más corto?' }); return; }
    const f = await tg('getFile', { file_id: voz.file_id });
    const bin = Buffer.from(await (await fetch(`https://api.telegram.org/file/bot${TOKEN}/${f.file_path}`)).arrayBuffer());
    cuerpo.audio = bin.toString('base64'); cuerpo.mime = voz.mime_type || 'audio/ogg';
  }
  if (!cuerpo.texto && !cuerpo.audio) return;
  tg('sendChatAction', { chat_id: chat, action: 'typing' }).catch(() => {});
  let r;
  try { r = await n8n('mascota-chat', cuerpo); } catch (e) { r = { respuesta: 'No me puedo conectar con La Arena ahora mismo 🙈 Intenta en un ratito.' }; console.error(e.message); }
  await tg('sendMessage', { chat_id: chat, text: r.respuesta || '…' });
  console.log(`${new Date().toLocaleTimeString()} ${nombre || chat}: ${voz ? '[voz] ' : ''}${(cuerpo.texto || '').slice(0, 60)} → ${(r.respuesta || '').slice(0, 60)}${r.aprendi?.length ? '  ✚ ' + r.aprendi.join(', ') : ''}`);
}

let desde = 0;
for (;;) {
  try {
    const ups = await tg('getUpdates', { offset: desde, timeout: 30, allowed_updates: ['message'] });
    for (const u of ups) { desde = u.update_id + 1; if (u.message) await atender(u.message).catch(e => console.error("mensaje:", e.message)); }   // en serie: n8n guarda la memoria al final de cada ejecución
  } catch (e) { console.error('getUpdates:', e.message); await new Promise(r => setTimeout(r, 3000)); }
}
