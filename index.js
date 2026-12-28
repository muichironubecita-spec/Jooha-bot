require('http').createServer((req,res)=>{res.end('Jooha-bot online 💜')}).listen(process.env.PORT || 3000)
const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys')
const pino = require('pino')
const fs = require('fs')
const yts = require('yt-search')
const ytdl = require('@distube/ytdl-core')
let warnings = {}

const GIFS = {
  kiss: 'https://media.tenor.com/0AVbKG4r7XUAAAAC/kiss-anime.gif',
  marry: 'https://media.tenor.com/9ZgG9Xv1J1YAAAAC/wedding-ring.gif',
  divorce: 'https://media.tenor.com/5bXw8R6J1YAAAAC/sad-crying.gif',
  kill: 'https://media.tenor.com/3Gz2Q2J1YAAAAC/anime-hit.gif',
  ship: 'https://media.tenor.com/8J1Y9Xv1J1YAAAAC/love-hearts.gif',
  couple: 'https://media.tenor.com/7K2Q9Xv1J1YAAAAC/couple-hug.gif'
}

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
    const low = text.toLowerCase()
    const mentioned = m.message.extendedTextMessage?.contextInfo?.mentionedJid || []
    const reply = (t) => sock.sendMessage(from, { text: t }, { quoted: m })
    const replyGif = (gif, caption) => sock.sendMessage(from, { video: { url: gif }, gifPlayback: true, caption: caption, mentions: mentioned }, { quoted: m })

    // ===== JOOHA - SOLO 2 DIALOGOS =====
    if (!text.startsWith('#')) {
      if (low.includes('hola') || low.includes('hey') || low.includes('buenas')) {
        return reply('hola... 💜\nperdón, es que me pongo nervioso... ¿cómo estás? 🐚')
      }
      if (low.includes('quien eres') || low.includes('quién eres') || low.includes('como te llamas')) {
        return reply('yo soy Jooha... Jin Jooha... 💜\nTrabajo en el restaurante de mariscos... perdón si hablo bajito, es que soy penoso...')
      }
      return
    }

    const args = text.slice(1).trim().split(/ +/)
    const cmd = args.shift().toLowerCase()

    if (cmd === 'menu' || cmd === 'help') {
      const menuText = `╭━─━─━─━─━─━─━─━─━─━╮
┃  💜   𝐽𝐼𝑁 𝐽𝑂𝑂𝐻𝐴  💜  ┃
╰━─━─━─━─━─━─━─━─━─━╯

hola... soy Jooha... Jin Jooha... 🐚
perdón si hablo bajito, es que soy penoso...

┏━━━━━━━━━━━━━━┓
┃ 👥 *𝑮𝑹𝑼𝑷𝑶* ┃
┗━━━━━━━━━━━━━━┛
✦ #tag - Por favor activense
✦ #open - abrir grupo
✦ #close - cerrar grupo
✦ #kick @alguien
✦ #warning @alguien

┏━━━━━━━━━━━━━━┓
┃ 💘 *𝑨𝑴𝑶𝑹* ┃
┗━━━━━━━━━━━━━━┛
✦ #kiss @alguien
✦ #marry @alguien
✦ #divorce @alguien
✦ #ship @uno @otro
✦ #couple

┏━━━━━━━━━━━━━━┓
┃ 🎵 *𝑴𝑼́𝑺𝑰𝑪𝑨* ┃
┗━━━━━━━━━━━━━━┛
✦ #playaudio [canción]
✦ #playvideo [canción]

┏━━━━━━━━━━━━━━┓
┃ 🔪 *𝑫𝑰𝑽𝑬𝑹𝑺𝑰𝑶́𝑵* ┃ 
┗━━━━━━━━━━━━━━┛
✦ #kill @alguien

╭━─━─━─━─━─━─━─━─━─━╮
┃ 💜 *𝑳𝑰𝑵𝑲 𝑫𝑬 𝑱𝑶𝑶𝑯𝑨* 💜 ┃
    https://wa.me/
╰━─━─━─━─━─━─━─━─━─━╯
...gracias por usarme... perdón por ser tan penoso... 🥺💜`

      try {
        const ppUrl = await sock.profilePictureUrl(sock.user.id, 'image')
        return sock.sendMessage(from, { image: { url: ppUrl }, caption: menuText }, { quoted: m })
      } catch {
        return reply(menuText)
      }
    }

    if (cmd === 'tag' || cmd === 'todos' || cmd === 'tagall') {
      if (!isGroup) return reply('perdón... eso solo lo hago en grupos... 💜')
      const metadata = await sock.groupMetadata(from)
      const members = metadata.participants.map(p => p.id)
      return sock.sendMessage(from, { text: `*📣 Por favor activense 💜*\n\n` + members.map(id => `@${id.split('@')[0]}`).join(' '), mentions: members }, { quoted: m })
    }

    if (cmd === 'open' || cmd === 'close') {
      if (!isGroup) return reply('perdón... solo en grupos...')
      const metadata = await sock.groupMetadata(from)
      const isAdmin = metadata.participants.find(p => p.id === m.key.participant)?.admin
      if (!isAdmin) return reply('a-ah... solo los admins pueden hacerlo... 😓')
      await sock.groupSettingUpdate(from, cmd === 'open' ? 'not_announcement' : 'announcement')
      return reply(cmd === 'open' ? 'ya abrí el grupo... 💜' : 'ya cerré el grupo... perdón... 🔒')
    }

    if (cmd === 'kiss') {
      if (!mentioned[0]) return reply('etiqueta a alguien... Ej: #kiss @amiga 🫣')
      const target = mentioned[0].split('@')[0]
      const sender = m.key.participant.split('@')[0]
      return replyGif(GIFS.kiss, `@${sender} besó a @${target} 😘💜\n...me dio penita verlo...`)
    }

    if (cmd === 'marry') {
      if (!mentioned[0]) return reply('etiqueta a alguien... Ej: #marry @amiga 🫣')
      const target = mentioned[0].split('@')[0]
      const sender = m.key.participant.split('@')[0]
      return replyGif(GIFS.marry, `@${sender} se casó con @${target} 💍💜\n¡qué bonito! ¡felicidades! ...me puse nervioso...`)
    }

    if (cmd === 'divorce') {
      if (!mentioned[0]) return reply('etiqueta a alguien... Ej: #divorce @amiga')
      const target = mentioned[0].split('@')[0]
      const sender = m.key.participant.split('@')[0]
      return replyGif(GIFS.divorce, `@${sender} se divorció de @${target} 💔\n...oye, ¿estás bien? ...ven, te hago un caldito...`)
    }

    if (cmd === 'warning' || cmd === 'warn') {
      if (!mentioned[0]) return reply('etiqueta a alguien... Ej: #warning @amiga')
      const target = mentioned[0]
      warnings[target] = (warnings[target] || 0) + 1
      return reply(`⚠️ @${target.split('@')[0]} tiene ${warnings[target]}/3 warnings...\n...perdón, pero si llega a 3 lo tengo que sacar... 💜`)
    }

    if (cmd === 'ship') {
      if (mentioned.length < 2) return reply('etiqueta a 2... Ej: #ship @uno @otro 🫣')
      const por = Math.floor(Math.random() * 101)
      return replyGif(GIFS.ship, `💘 *SHIP* 💘\n@${mentioned[0].split('@')[0]} x @${mentioned[1].split('@')[0]}\nCompatibilidad: ${por}% ${por > 70 ? '¡se casan! 💍' : por > 40 ? 'hay química... 👀💜' : 'mejor amiguitos... 😅'}`)
    }

    if (cmd === 'couple') {
      if (!isGroup) return reply('solo en grupos... perdón...')
      const metadata = await sock.groupMetadata(from)
      const members = metadata.participants.map(p => p.id)
      if (members.length < 2) return reply('faltan miembros... perdón...')
      const a = members[Math.floor(Math.random() * members.length)]
      let b = members[Math.floor(Math.random() * members.length)]
      while (b === a) b = members[Math.floor(Math.random() * members.length)]
      return replyGif(GIFS.couple, `💑 *PAREJA DEL DÍA* 💑\n@${a.split('@')[0]} x @${b.split('@')[0]}\n¡qué lindos juntos! 💜 me dio ternura...`)
    }

    if (cmd === 'kill') {
      if (!mentioned[0]) return reply('etiqueta a quién... Ej: #kill @amiga')
      const target = mentioned[0].split('@')[0]
      const sender = m.key.participant.split('@')[0]
      const muertes = [
        `🔪 @${sender} apuñaló a @${target} con un cuchillo de plástico... perdón...`,
        `🔫 @${sender} le disparó a @${target} con una pistola de agua...`,
        `💣 @${sender} le tiró una bomba de brillantina a @${target}...`,
        `🍳 @${sender} le pegó a @${target} con un sartén... ay...`,
        `🚗 @${sender} atropelló a @${target} con un carrito de juguete...`
      ]
      const random = muertes[Math.floor(Math.random() * muertes.length)]
      return replyGif(GIFS.kill, `${random}\n¡RIP @${target}! ⚰️💜 ...perdón, fue de broma...`)
    }

    if (cmd === 'kick') {
      if (!isGroup) return reply('solo en grupos... perdón...')
      if (!mentioned[0]) return reply('etiqueta a quién... Ej: #kick @amiga')
      const metadata = await sock.groupMetadata(from)
      const isAdmin = metadata.participants.find(p => p.id === m.key.participant)?.admin
      if (!isAdmin) return reply('a-ah... solo los admins pueden hacerlo... 💜')
      try {
        await sock.groupParticipantsUpdate(from, [mentioned[0]], 'remove')
        return reply(`@${mentioned[0].split('@')[0]} fue sacado del grupo... 👋\n...perdón... bye bye...`)
      } catch {
        return reply
      }
    }

    if (cmd === 'playaudio' || cmd === 'playvideo') {
      if (!args.length) return reply(`pon el nombre... Ej: #${cmd} Hobi - canción... 💜`)
      const query = args.join(' ')
      await reply(`buscando tu ${cmd === 'playaudio' ? 'audio' : 'video'}: *${query}* 🎵\n...perdón por tardar, lo estoy descargando...`)
      try {
        const search = await yts(query)
        const video = search.videos[0]
        if (!video) return reply('perdón... no encontré esa canción... 🤧')
        const file = `/tmp/jooha_${Date.now()}.${cmd === 'playaudio' ? 'mp3' : 'mp4'}`
        if (cmd === 'playaudio') {
          await new Promise((res, rej) => {
            ytdl(video.url, { filter: 'audioonly', quality: 'highestaudio' }).pipe(fs.createWriteStream(file)).on('finish', res).on('error', rej)
          })
          await sock.sendMessage(from, { audio: fs.readFileSync(file), mimetype: 'audio/mpeg', fileName: `${video.title}.mp3` }, { quoted: m })
        } else {
          await new Promise((res, rej) => {
            ytdl(video.url, { filter: 'videoandaudio', quality: 'lowestvideo' }).pipe(fs.createWriteStream(file)).on('finish', res).on('error', rej)
          })
          await sock.sendMessage(from, { video: fs.readFileSync(file), caption: `🎬 *${video.title}*\n...aquí está, perdón por tardar... 💜`, mimetype: 'video/mp4' }, { quoted: m })
        }
        if (fs.existsSync(file)) fs.unlinkSync(file)
      } catch (e) {
        console.log('Error play:', e)
        return reply('perdón... no pude descargarlo... ¿intentamos con otra canción? 😓\nA veces YouTube bloquea la descarga...')
      }
    }
  })
}
start()
