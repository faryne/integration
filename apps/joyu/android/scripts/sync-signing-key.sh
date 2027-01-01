#!/usr/bin/env bash
# 把 App 的正式簽章金鑰存進 GitHub repo secrets，給 joyu-android.yml 使用（secrets 不見了、要重設時才需要）。
# 金鑰在 1.0.0 發佈前已經產生，換掉的話已安裝的使用者就不能更新，所以這裡不會產生新的：
# 找不到金鑰、或跟已發佈的 APK 不是同一把（signing-cert.sha256）就停下來，secrets 維持原樣。
set -euo pipefail

repo="faryne/integration"
dir="${JOYU_SIGNING_DIR:-$HOME/joyu-android-signing}"
keystore="$dir/release.keystore"
password_file="$dir/password.txt"
expected="$(cat "$(dirname "${BASH_SOURCE[0]}")/signing-cert.sha256")"

for command in keytool openssl gh; do
  command -v "$command" > /dev/null || { echo "找不到 $command，請先安裝" >&2; exit 1; }
done

for file in "$keystore" "$password_file"; do
  if [ ! -s "$file" ]; then
    echo "找不到 $file，secrets 沒有變動。" >&2
    echo "請從備份還原整個資料夾，或用 JOYU_SIGNING_DIR 指定位置；不要重新產生金鑰。" >&2
    exit 1
  fi
done

actual="$(KEYSTORE_PASSWORD="$(cat "$password_file")" keytool -exportcert \
  -keystore "$keystore" -storepass:env KEYSTORE_PASSWORD -alias release \
  | openssl dgst -sha256 -r | cut -d ' ' -f 1)" || { echo "讀不出金鑰，請確認密碼檔是同一份備份。secrets 沒有變動。" >&2; exit 1; }
if [ "$actual" != "$expected" ]; then
  echo "這把金鑰跟已發佈的 App 不同，secrets 沒有變動。" >&2
  echo "已發佈：$expected" >&2
  echo "這一把：$actual" >&2
  exit 1
fi

gh auth status > /dev/null || { echo "請先執行 gh auth login" >&2; exit 1; }
openssl base64 -A -in "$keystore" | gh secret set JOYU_KEYSTORE_BASE64 --repo "$repo"
tr -d '\n' < "$password_file" | gh secret set JOYU_KEYSTORE_PASSWORD --repo "$repo"

echo "完成，金鑰跟已發佈的 App 是同一把。憑證指紋（SHA-256）：$actual"
