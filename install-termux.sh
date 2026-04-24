#!/data/data/com.termux/files/usr/bin/bash
# Instalare SpeedApp Stremio Addon in Termux

echo "=== SpeedApp Stremio Addon ==="

# Instaleaza Node daca nu e
pkg install -y nodejs 2>/dev/null

# Instaleaza dependinte
npm install

# Configureaza .env daca nu exista
if [ ! -f .env ]; then
    cp .env.example .env
    echo ""
    echo "IMPORTANT: Editeaza .env cu credentialele tale:"
    echo "  nano .env"
    echo ""
    echo "Pune:"
    echo "  SA_TOKEN = tokenul din speedapp.io/profile/api-tokens"
    echo "  SA_PASSKEY = passkey-ul din profil"
    echo "  TS_URL = http://localhost:8090 (TorrServer pe acelasi telefon)"
    echo ""
else
    echo ".env exista deja — OK"
fi

echo ""
echo "Pornire:"
echo "  node index.js"
echo ""
echo "Sau cu tmux (persistent):"
echo "  tmux new-session -d -s speedapp 'node index.js'"
