#!/usr/bin/env bash
# 產生 App 的正式簽章金鑰，並存進 GitHub repo secrets 給 nekomaid-android.yml 使用。
# 只需要執行一次；金鑰遺失或更換後，已安裝的使用者就不能直接更新。
set -euo pipefail

repo="faryne/integration"
dir="${NEKOMAID_SIGNING_DIR:-$HOME/nekomaid-android-signing}"
keystore="$dir/release.keystore"
password_file="$dir/password.txt"

for command in keytool openssl gh; do
  command -v "$command" > /dev/null || { echo "找不到 $command，請先安裝" >&2; exit 1; }
done
gh auth status > /dev/null || { echo "請先執行 gh auth login" >&2; exit 1; }

if [ -e "$keystore" ]; then
  echo "沿用現有的金鑰：$keystore"
else
  umask 077
  mkdir -p "$dir"
  openssl rand -hex 24 > "$password_file"
  KEYSTORE_PASSWORD="$(cat "$password_file")" keytool -genkeypair \
    -keystore "$keystore" -storetype PKCS12 -storepass:env KEYSTORE_PASSWORD \
    -alias release -keyalg RSA -keysize 4096 -validity 10950 -dname "CN=neko.maid.tw"
fi

openssl base64 -A -in "$keystore" | gh secret set NEKOMAID_KEYSTORE_BASE64 --repo "$repo"
tr -d '\n' < "$password_file" | gh secret set NEKOMAID_KEYSTORE_PASSWORD --repo "$repo"

echo
echo "完成。請另外備份整個資料夾：$dir"
echo "登記套件名稱 tw.maid.neko 用的憑證指紋："
KEYSTORE_PASSWORD="$(cat "$password_file")" keytool -list -v \
  -keystore "$keystore" -storepass:env KEYSTORE_PASSWORD -alias release | grep 'SHA256:'
