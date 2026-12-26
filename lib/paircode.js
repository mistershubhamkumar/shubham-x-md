// Shubham Md Lite — pairing-code login
//
// Is file ko index.js ke sabse upar require kiya jata hai. Ye baileys ke
// makeWASocket ko wrap karta hai taaki naye session par QR ki jagah
// phone number se pairing code maanga jaye.
//
// Number kahan se aata hai:
//   1. config.env me PHONE_NUMBER=916260273863  (country code ke saath, bina +)
//   2. ya repo root me number.txt file

const fs = require('fs')
const path = require('path')

const ROOT = path.join(__dirname, '..')

// status file — panel ke file manager se dekhne ke liye (paircode.txt)
function writeStatus(text) {
  try {
    fs.writeFileSync(path.join(ROOT, 'paircode.txt'), String(text))
  } catch (err) {}
}

// config.env load karo (config.js bhi yahi karta hai)
try {
  const envPath = path.join(ROOT, 'config.env')
  if (fs.existsSync(envPath)) require('dotenv').config({ path: envPath })
} catch (err) {}

function getPhone() {
  let phone = String(process.env.PHONE_NUMBER || '').replace(/[^0-9]/g, '')
  if (!phone) {
    try {
      const f = path.join(ROOT, 'number.txt')
      if (fs.existsSync(f)) phone = fs.readFileSync(f, 'utf8').replace(/[^0-9]/g, '')
    } catch (err) {}
  }
  return phone
}

function silenceQrPrint() {
  try {
    const qrTerminal = require('qrcode-terminal')
    if (!qrTerminal.__shubhamPairSilenced) {
      qrTerminal.__shubhamPairSilenced = true
      qrTerminal.generate = function () {}
    }
  } catch (err) {}
}

function withoutQr(update) {
  if (!update || typeof update !== 'object' || !update.qr) return update
  const copy = Object.assign({}, update)
  delete copy.qr
  return copy
}

function attachPairing(sock, options) {
  const creds = options && options.auth && options.auth.creds
  if (creds && creds.registered) return // pehle se logged in hai

  // QR kabhi nahi dikhega — chahe number set ho ya na ho
  silenceQrPrint()

  const phone = getPhone()
  if (!phone) {
    console.log(
      '[paircode] PHONE_NUMBER config.env me set karo, jaise: PHONE_NUMBER=916260273863'
    )
    writeStatus('ERROR: PHONE_NUMBER config.env me set nahi hai')
    return
  }

  writeStatus('Pairing code maang rahe hain... (+' + phone + ')')

  const ev = sock && sock.ev
  if (!ev || typeof ev.on !== 'function') return

  const rawOn = ev.on.bind(ev)
  const rawProcess = typeof ev.process === 'function' ? ev.process.bind(ev) : null

  // client.js ka connection.update handler qr dekh kar 3 baar me bot band kar deta hai,
  // isliye uske handler se qr hata dete hain.
  if (rawProcess) {
    ev.process = function (handler) {
      return rawProcess(function (events) {
        if (!events || !events['connection.update']) return handler(events)
        const copy = Object.assign({}, events)
        copy['connection.update'] = withoutQr(events['connection.update'])
        return handler(copy)
      })
    }
  }

  ev.on = function (event, handler) {
    if (event !== 'connection.update') return rawOn(event, handler)
    return rawOn(event, function (update) {
      return handler(withoutQr(update))
    })
  }

  // pairing code maango — pehla qr aate hi, ya 4 second baad (jo pehle ho)
  let asked = false
  let tries = 0
  const askCode = async function () {
    if (asked) return
    asked = true
    tries++
    try {
      const code = await sock.requestPairingCode(phone)
      console.log('\n============================================')
      console.log(' SHUBHAM MD LITE — PAIRING CODE: ' + code)
      console.log(' Number : +' + phone)
      console.log(' WhatsApp > Linked devices > Link with phone number')
      console.log(' Code file : paircode.txt')
      console.log('============================================\n')
      writeStatus('PAIRING CODE: ' + code + '\nNumber: +' + phone)
    } catch (err) {
      asked = false
      console.log('[paircode] pairing code nahi mila: ' + err.message)
      writeStatus('ERROR: ' + err.message)
      if (tries < 5) setTimeout(askCode, 5000)
    }
  }

  rawOn('connection.update', function (update) {
    if (update && update.qr) askCode()
  })
  setTimeout(askCode, 4000)
}

function install(mod) {
  if (!mod || mod.__shubhamPairInstalled) return mod
  mod.__shubhamPairInstalled = true

  const originalMakeWASocket = mod.makeWASocket
  mod.makeWASocket = function () {
    const sock = originalMakeWASocket.apply(this, arguments)
    try {
      attachPairing(sock, arguments[0])
    } catch (err) {
      console.log('[paircode] hook error: ' + err.message)
    }
    return sock
  }
  return mod
}

// baileys loader ko wrap karo taaki client.js ko patched module mile
try {
  writeStatus('paircode hook loaded')

  const baileysLoader = require('./baileys')
  const originalLoadBaileys = baileysLoader.loadBaileys
  baileysLoader.loadBaileys = async function () {
    const mod = await originalLoadBaileys.apply(this, arguments)
    return install(mod)
  }
} catch (err) {
  console.log('[paircode] baileys loader patch nahi hua: ' + err.message)
}

module.exports = { install, attachPairing }
