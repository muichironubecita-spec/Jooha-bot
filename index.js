require('http').createServer((req,res)=>{res.end('Jooha-bot online 💜')}).listen(process.env.PORT || 3000)
   const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys')
const pino = require('pino')
let warnings = {}

async function start() {
  const { state, saveCreds } = await useMultiFileAuthState('session')
  const { version } = await fetchLatestBaileysVersion()
  const sock = makeWASocket({ version, logger: pino({ level: 'silent' }), printQRInTerminal: false, auth: state, browser: ['Jooha-bot', 'Chrome', '1.0.0'] })

  if (!sock.authState.creds.registered) {
    const code = await sock.requestPairingCode('50578965530');
    console.log('=== CODIGO DE VINCULACION JOOHA ===');
    console.log(code);
    console.log('====================================');
  }

  sock.ev.on('creds.update', saveCreds)
  sock.ev.on('connection.update', (update) => {
    const { connection, lastDisconnect } = update
    if (connection === 'close') {
      const shouldReconnect = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut
      if (shouldReconnect) start()
    } else if (connection === 'open') console.log('Jooha-bot conectado 💜')
  })

  sock.ev.on('messages.upsert', async ({ messages }) => {
    const m = messages[0]
    if (!m.message || m.key.fromMe) return
    const from = m.key.remoteJid
    const isGroup = from.endsWith('@g.us')
    const text = m.message.conversation || m.message.extendedTextMessage?.text || ''
    if (!text.startsWith('#')) return
    const args = text.slice(1).trim().split(/ +/)
    const cmd = args.shift().toLowerCase()
    const mentioned = m.message.extendedTextMessage?.contextInfo?.mentionedJid || []
    const reply = (t) => sock.sendMessage(from, { text: t }, { quoted: m })

    if (cmd === 'menu' || cmd === 'help') {
      return reply(`*💜 JOOHA-BOT 💜*\n\n#tag - etiquetar a todos\n#open - abrir grupo\n#close - cerrar grupo\n#kiss @alguien\n#marry @alguien\n#divorce @alguien\n#warning @alguien\n#ship @uno @otro\n#couple - pareja del día\n#playaudio [cancion]\n#playvideo [video]\n#kill @alguien\n#kick @alguien`)
    }

    if (cmd === 'tag' || cmd === 'todos' || cmd === 'tagall') {
      if (!isGroup) return reply('Solo en grupos, we')
      const metadata = await sock.groupMetadata(from)
      const members = metadata.participants.map(p => p.id)
      const msg = args.join(' ') || 'Los llama Jooha 💜'
      return sock.sendMessage(from, { text: `*📣 ${msg}*\n\n` + members.map(id => `@${id.split('@')[0]}`).join(' '), mentions: members }, { quoted: m })
    }

    if (cmd === 'open' || cmd === 'close') {
      if (!isGroup) return reply('Solo en grupos')
      const metadata = await sock.groupMetadata(from)
      const isAdmin = metadata.participants.find(p => p.id === m.key.participant)?.admin
      if (!isAdmin) return reply('Solo admins, we')
      await sock.groupSettingUpdate(from, cmd === 'open' ? 'not_announcement' : 'announcement')
      return reply(cmd === 'open' ? 'Grupo abierto 💜' : 'Grupo cerrado 🔒')
    }

    if (cmd === 'kiss' || cmd === 'marry' || cmd === 'divorce') {
      if (!mentioned[0]) return reply(`Etiqueta a alguien. Ej: #${cmd} @amiga`)
      const target = mentioned[0].split('@')[0]
      const sender = m.key.participant.split('@')[0]
      if (cmd === 'kiss') return reply(`@${sender} besó a @${target} 😘💜`)
      if (cmd === 'marry') return reply(`@${sender} se casó con @${target} 💍💜 ¡Felicidades!`)
      if (cmd === 'divorce') return reply(`@${sender} se divorció de @${target} 💔 ¡Ya eres libre, we!`)
    }

    if (cmd === 'warning' || cmd === 'warn') {
      if (!mentioned[0]) return reply('Etiqueta a alguien. Ej: #warning @amiga')
      const target = mentioned[0]
      warnings[target] = (warnings[target] || 0) + 1
      return reply(`⚠️ @${target.split('@')[0]} tiene ${warnings[target]}/3 warnings\nSi llega a 3, kick, we`)
    }

    if (cmd === 'ship') {
      if (mentioned.length < 2) return reply('Etiqueta a 2. Ej: #ship @uno @otro')
      const por = Math.floor(Math.random() * 101)
      return reply(`💘 *SHIP* 💘\n@${mentioned[0].split('@')[0]} x @${mentioned[1].split('@')[0]}\nCompatibilidad: ${por}% ${por > 70 ? '¡Se casan! 💍' : por > 40 ? 'Hay química 👀' : 'Mejor amigos 😅'}`)
    }

    if (cmd === 'couple') {
      if (!isGroup) return reply('Solo en grupos')
      const metadata = await sock.groupMetadata(from)
      const members = metadata.participants.map(p => p.id)
      if (members.length < 2) return reply('Faltan miembros, we')
      const a = members[Math.floor(Math.random() * members.length)]
      let b = members[Math.floor(Math.random() * members.length)]
      while (b === a) b = members[Math.floor(Math.random() * members.length)]
      return reply(`💑 *PAREJA DEL DÍA* 💑\n@${a.split('@')[0]} x @${b.split('@')[0]}\n¡Qué lindos juntos! 💜`)
    }

    if (cmd === 'kill') {
      if (!mentioned[0]) return reply('Etiqueta a quién quieres matar de broma. Ej: #kill @amiga')
      const target = mentioned[0].split('@')[0]
      const sender = m.key.participant.split('@')[0]
      const muertes = [
        `🔪 @${sender} apuñaló a @${target} con un cuchillo de plástico`,
        `🔫 @${sender} le disparó a @${target} con una pistola de agua`,
        `💣 @${sender} le tiró una bomba de brillantina a @${target}`,
        `🍳 @${sender} le pegó a @${target} con un sartén`,
        `🚗 @${sender} atropelló a @${target} con un carrito de juguete`
      ]
      const random = muertes[Math.floor(Math.random() * muertes.length)]
      return reply(`${random}\n¡RIP @${target}! ⚰️💜`)
    }

    if (cmd === 'kick') {
      if (!isGroup) return reply('Solo en grupos, we')
      if (!mentioned[0]) return reply('Etiqueta a quién quieres sacar. Ej: #kick @amiga')
      const metadata = await sock.groupMetadata(from)
      const isAdmin = metadata.participants.find(p => p.id === m.key.participant)?.admin
      if (!isAdmin) return reply('Solo admins pueden sacar gente, we')
      try {
        await sock.groupParticipantsUpdate(from, [mentioned[0]], 'remove')
        return reply(`@${mentioned[0].split('@')[0]} fue sacado del grupo 👋\nBye bye, we`)
      } catch {
        return reply('No pude sacarlo, we. ¿El bot es admin?')
      }
    }

    if (cmd === 'playaudio' || cmd === 'playvideo') {
      if (!args.length) return reply(`Pon el nombre. Ej: #${cmd} Hobi - canción`)
      return reply(`Buscando tu ${cmd === 'playaudio' ? 'audio' : 'video'}: *${args.join(' ')}* 🎵\nYa casi lo pongo, we.`)
    }
  })
}
start()
