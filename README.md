# ⚡ SpeedApp.io Stremio Addon

Addon Stremio pentru [SpeedApp.io](https://speedapp.io) — tracker privat românesc.

## Deploy în 1 minut

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/TU_USER/stremio-speedapp)

1. Click pe buton
2. Loghează-te cu GitHub pe Vercel (gratuit)
3. Deploy automat
4. Mergi la URL-ul generat și completează:
   - **API Token** (din [profil → api-tokens](https://speedapp.io/profile/api-tokens)) **sau** email + parolă
   - **Passkey** (din profilul SpeedApp)
   - **TorrServer URL** — IP-ul telefonului/TV-ului tău (ex: `http://192.168.1.5:8090`)
5. Click **Instalează în Stremio**

## TorrServer

Instalează TorrServer pe telefon/TV Android:
- Download APK: [github.com/YouROK/TorrServe/releases](https://github.com/YouROK/TorrServe/releases)
- Rulează pe portul **8090**
- Introdu `http://IP_TELEFON:8090` în formular

## Arhitectură

```
Vercel (cod public, fara credentiale)
    ↓
User completeaza token + passkey + TorrServer URL
    ↓
Link unic generat → instalat în Stremio
    ↓
Addon cauta pe SpeedApp CU CONTUL LUI
    ↓
TorrServer pe telefonul/TV-ul LUI streamează
```

## Features

- ✅ Cautare dupa IMDB ID
- ✅ Suport filme și seriale (sezon + episod)
- ✅ TorrServer integration (streaming direct)
- ✅ Fallback infoHash dacă TorrServer offline
- ✅ Freeleech indicator 🆓
- ✅ Sortare după seederi și rezoluție
- ✅ Fiecare user are propriile credentiale — fara ban

## Local (pentru test)

```bash
git clone https://github.com/TU_USER/stremio-speedapp
cd stremio-speedapp
npm install
node index.js
# Deschide http://localhost:7001
```

## Donează 
https://revolut.me/elisunou
