const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys');
const http = require('http');
const fs = require('fs');

http.createServer((req, res) => {
  res.end('Jooha-bot online');
}).listen(process.env.PORT || 3000);

async function start() {
  const { state, saveCreds } = await useMultiFileAuthState('./session');
  const sock = makeWASocket({
    auth: state,
    printQRInTerminal: true
  });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', (update) => {
    const { connection, lastDisconnect } = update;
    if (connection === 'close') {
      const shouldReconnect = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
      if (shouldReconnect) start();
    } else if (connection === 'open') {
      console.log('Jooha conectado');
    }
  });

  sock.ev.on('messages.upsert', async ({ messages }) => {
    const m = messages[0];
    if (!m.message || m.key.fromMe) return;
    const text = m.message.conversation || m.message.extendedTextMessage?.text || '';
    if (!text) return;

    const jid = m.key.remoteJid;

    if (text.toLowerCase() === '#menu') {
      await sock.sendMessage(jid, { text: 'Hola, soy Jooha. Estoy aqui.\n\nComandos:\n#menu - ver menu\n#hola - saludar' });
    }

    if (text.toLowerCase() === '#hola') {
      await sock.sendMessage(jid, { text: 'Holaa, aqui estoy' });
    }
  });
}

start();
