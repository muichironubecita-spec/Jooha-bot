require('http').createServer((req,res)=>{res.end('Jooha-bot online')}).listen(process.env.PORT || 3000)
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
    const code = await sock.requestPairingCode('50578965530')
    console.log('=== CODIGO DE VINCULACION JOOHA ===')
    console.log(code)
    console.log('====================================')
  }

  sock.ev.on('creds.update', saveCreds)
  sock.ev.on('connection.update', (update) => {
    const { connection, lastDisconnect } = update
    if (connection === 'close') {
      const shouldReconnect = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut
      if (shouldReconnect) start()
    } else if (connection === 'open') console.log('Jooha-bot conectado')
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

    if (!text.startsWith('#')) {
      if (low.includes('hola') || low.includes('hey') || low.includes('buenas')) {
        return reply('hola... perdon, es que me pongo nervioso... como estas?')
      }
      if (low.includes('quien eres') || low.includes('quien eres') || low.includes('como te llamas')) {
        return reply('yo soy Jooha... Jin Jooha...')
      }
      return
    }

    const args = text.slice(1).trim().split(/ +/)
    const cmd = args.shift().toLowerCase()

    if (cmd === 'menu' || cmd === 'help') {
      const menuText = 'JOOHA - PEARL BOY\n\nhola... soy Jooha... Jin Jooha...\nperdon si hablo bajito, es que soy penoso...\n\nGRUPO:\n#tag - Por favor activense\n#open - abrir grupo\n#close - cerrar grupo\n#kick @alguien\n#warning @alguien\n\nAMOR:\n#kiss @alguien\n#marry @alguien\n#divorce @alguien\n#ship @uno @otro\n#couple\n\nMUSICA:\n#playaudio [cancion]\n#playvideo [cancion]\n\nDIVERSION:\n#kill @alguien\n\nLINK DE JOOHA:\nHablame por aqui\n\n...gracias por usarme... perdon por ser tan penoso...'
      try {
        const ppUrl = await sock.profilePictureUrl(sock.user.id, 'image')
        return sock.sendMessage(from, { image: { url: ppUrl }, caption: menuText }, { quoted: m })
      } catch {
        return reply(menuText)
      }
    }

    if (cmd === 'tag' || cmd === 'todos' || cmd === 'tagall') {
      if (!isGroup) return reply('perdon... eso solo lo hago en grupos...')
      const metadata = await sock.groupMetadata(from)
      const members = metadata.participants.map(p => p.id)
      return sock.sendMessage(from, { text: 'Por favor activense\n\n' + members.map(id => '@' + id.split('@')[0]).join(' '), mentions: members }, { quoted: m })
    }

    if (cmd === 'open' || cmd === 'close') {
      if (!isGroup) return reply('perdon... solo en grupos...')
      const metadata = await sock.groupMetadata(from)
      const isAdmin = metadata.participants.find(p => p.id === m.key.participant)?.admin
      if (!isAdmin) return reply('a-ah... solo los admins pueden hacerlo...')
      await sock.groupSettingUpdate(from, cmd === 'open' ? 'not_announcement' : 'announcement')
      return reply(cmd === 'open' ? 'ya abri el grupo...' : 'ya cerre el grupo... perdon...')
    }

    if (cmd === 'kiss') {
      if (!mentioned[0]) return reply('etiqueta a alguien... Ej: #kiss @amiga')
      const target = mentioned[0].split('@')[0]
      const sender = m.key.participant.split('@')[0]
      return replyGif(GIFS.kiss, '@' + sender + ' beso a @' + target + ' ...me dio penita verlo...')
    }

    if (cmd === 'marry') {
      if (!mentioned[0]) return reply('etiqueta a alguien... Ej: #marry @amiga')
      const target = mentioned[0].split('@')[0]
      const sender = m.key.participant.split('@')[0]
      return replyGif(GIFS.marry, '@' + sender + ' se caso con @' + target + ' que bonito! felicidades! ...')
    }

    if (cmd === 'divorce') {
      if (!mentioned[0]) return reply('etiqueta a alguien... Ej: #divorce @amiga')
      const target = mentioned[0].split('@')[0]
      const sender = m.key.participant.split('@')[0]
      return replyGif(GIFS.divorce, '@' + sender + ' se divorcio de @' + target + ' ...oye, estas bien? ...ven, te hago un caldito...')
    }

    if (cmd === 'warning' || cmd === 'warn') {
      if (!mentioned[0]) return reply('etiqueta a alguien... Ej: #warning @amiga')
      const target = mentioned[0]
      warnings[target] = (warnings[target] || 0) + 1
      return reply('@' + target.split('@')[0] + ' tiene ' + warnings[target] + '/3 warnings... perdon, pero si llega a 3 lo tengo que sacar...')
    }

    if (cmd === 'ship') {
      if (mentioned.length < 2) return reply('etiqueta a 2... Ej: #ship @uno @otro')
      const por = Math.floor(Math.random() * 101)
      let msgShip = 'SHIP\n@' + mentioned[0].split('@')[0] + ' x @' + mentioned[1].split('@')[0] + '\nCompatibilidad: ' + por + '% '
      if (por > 70) msgShip += 'se casan!'
      else if (por > 40) msgShip += 'hay quimica... me dio penita'
      else msgShip += 'mejor amiguitos...'
      return replyGif(GIFS.ship, msgShip)
    }

    if (cmd === 'couple') {
      if (!isGroup) return reply('solo en grupos... perdon...')
      const metadata = await sock.groupMetadata(from)
      const members = metadata.participants.map(p => p.id)
      if (members.length < 2) return reply('faltan miembros... perdon...')
      const a = members[Math.floor(Math.random() * members.length)]
      let b = members[Math.floor(Math.random() * members.length)]
      while (b === a) b = members[Math.floor(Math.random() * members.length)]
      return replyGif(GIFS.couple, 'PAREJA DEL DIA\n@' + a.split('@')[0] + ' x @' + b.split('@')[0] + '\nque lindos juntos! me dio ternura...')
    }

    if (cmd === 'kill') {
      if (!mentioned[0]) return reply('etiqueta a quien... Ej: #kill @amiga')
      const target = mentioned[0].split('@')[0]
      const sender = m.key.participant.split('@')[0]
      const muertes = [
        '@' + sender + ' apunalo a @' + target + ' con un cuchillo de plastico... perdon...',
        '@' + sender + ' le disparo a @' + target + ' con una pistola de agua...',
        '@' + sender + ' le tiro una bomba de brillantina a @' + target + '...',
        '@' + sender + ' le pego a @' + target + ' con un sarten... ay...',
        '@' + sender + ' atropello a @' + target + ' con un carrito de juguete...'
      ]
      const random = muertes[Math.floor(Math.random() * muertes.length)]
      return replyGif(GIFS.kill, random + '\nRIP @' + target + '! ...perdon, fue de broma...')
    }

    if (cmd === 'kick') {
      if (!isGroup) return reply('solo en grupos... perdon...')
      if (!mentioned[0]) return reply('etiqueta a quien... Ej: #kick @amiga')
      const metadata = await sock.groupMetadata(from)
      const isAdmin = metadata.participants.find(p => p.id === m.key.participant)?.admin
      if (!isAdmin) return reply('a-ah... solo los admins pueden hacerlo...')
      try {
        await sock.groupParticipantsUpdate(from, [mentioned[0]], 'remove')
        return reply('@' + mentioned[0].split('@')[0] + ' fue sacado del grupo... perdon... bye bye...')
      } catch {
        return reply('no pude sacarlo... perdon...')
      }
    }

    if (cmd === 'playaudio' || cmd === 'playvideo') {
      if (!args.length) return reply('pon el nombre... Ej: #' + cmd + ' cancion...')
      const query = args.join(' ')
      await reply('buscando tu ' + (cmd === 'playaudio' ? 'audio' : 'video') + ': ' + query + ' ...perdon por tardar, lo estoy descargando...')
      try {
        const search = await yts(query)
        const video = search.videos[0]
        if (!video) return reply('perdon... no encontre esa cancion...')
        const file = '/tmp/jooha_' + Date.now() + '.' + (cmd === 'playaudio' ? 'mp3' : 'mp4')
        if (cmd === 'playaudio') {
          await new Promise((res, rej) => {
            ytdl(video.url, { filter: 'audioonly', quality: 'highestaudio' }).pipe(fs.createWriteStream(file)).on('finish', res).on('error', rej)
          })
          await sock.sendMessage(from, { audio: fs.readFileSync(file), mimetype: 'audio/mpeg', fileName: video.title + '.mp3' }, { quoted: m })
        } else {
          await new Promise((res, rej) => {
            ytdl(video.url, { filter: 'videoandaudio', quality: 'lowestvideo' }).pipe(fs.createWriteStream(file)).on('finish', res).on('error', rej)
          })
          await sock.sendMessage(from, { video: fs.readFileSync(file), caption: video.title + '\n...aqui esta, perdon por tardar...', mimetype: 'video/mp4' }, { quoted: m })
        }
        if (fs.existsSync(file)) fs.unlinkSync(file)
      } catch (e) {
        console.log('Error play:', e)
        return reply('perdon... no pude descargarlo... intentamos con otra cancion? A veces YouTube bloquea la descarga...')
      }
    }
  })
}
start()
