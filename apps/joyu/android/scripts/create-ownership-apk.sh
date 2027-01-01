#!/usr/bin/env bash
# 產生 Google「Android 開發人員驗證」要的驗證用 APK，證明 fyi.joyu.app 的簽章金鑰是自己的：
# 把 Android Developer Console 給的代碼放進最新正式版 APK 的 assets/adi-registration.properties，再用正式金鑰重新簽章。
# 代碼從標準輸入讀，例如複製代碼後執行：pbpaste | scripts/create-ownership-apk.sh
# 在放金鑰的電腦執行；repo 是公開的，代碼和產生的 APK 不要放進 Actions 或 Release。
set -euo pipefail

repo="faryne/integration"
dir="${JOYU_SIGNING_DIR:-$HOME/joyu-android-signing}"
keystore="$dir/release.keystore"
password_file="$dir/password.txt"
expected="$(cat "$(dirname "${BASH_SOURCE[0]}")/signing-cert.sha256")"
output="$PWD/joyu-ownership.apk"

fail() { echo "$1" >&2; exit 1; }

for command in gh zip; do
  command -v "$command" > /dev/null || fail "找不到 $command，請先安裝"
done
apksigner="$(command -v apksigner || ls -d "${ANDROID_HOME:-$HOME/Library/Android/sdk}"/build-tools/*/apksigner 2> /dev/null | sort -V | tail -n 1 || true)"
[ -n "$apksigner" ] || fail "找不到 apksigner，請安裝 Android SDK Build-Tools，或用 ANDROID_HOME 指定 SDK 位置"
for file in "$keystore" "$password_file"; do
  [ -s "$file" ] || fail "找不到 $file，請從備份還原，或用 JOYU_SIGNING_DIR 指定位置"
done

[ ! -t 0 ] || echo "貼上 Android Developer Console 的代碼，再按 Enter 與 Ctrl-D：" >&2
snippet="$(cat)"
[ -n "$snippet" ] || fail "沒有收到代碼"

# 驗章失敗（損毀、沒簽章）時不會印出指紋
fingerprint() { "$apksigner" verify --print-certs "$1" | sed -n 's/.*certificate SHA-256 digest: //p' | sort -u; }

umask 077
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

# repo 裡還有其他 App 的 Release，不能用 latest
tag="$(gh release list --repo "$repo" --limit 100 --json tagName \
  --jq '[.[].tagName | select(startswith("joyu-android-v"))][0] // empty')"
[ -n "$tag" ] || fail "找不到 joyu-android-v* 的 Release"
gh release download "$tag" --repo "$repo" --pattern "$tag.apk" --output "$work/app.apk"

# 先確認下載的就是這把金鑰簽的 App，才碰它；這把金鑰只簽 fyi.joyu.app
actual="$(fingerprint "$work/app.apk")" || fail "$tag.apk 的簽章無效，沒有簽章"
[ "$actual" = "$expected" ] || fail "$tag.apk 不是用已發佈的金鑰簽的，沒有簽章"

mkdir "$work/assets"
printf '%s' "$snippet" > "$work/assets/adi-registration.properties"
(cd "$work" && zip -q app.apk assets/adi-registration.properties)

KEYSTORE_PASSWORD="$(cat "$password_file")" "$apksigner" sign \
  --ks "$keystore" --ks-pass env:KEYSTORE_PASSWORD --out "$work/signed.apk" "$work/app.apk"
[ "$(fingerprint "$work/signed.apk")" = "$expected" ] || fail "$keystore 跟已發佈的 App 不是同一把金鑰"
mv "$work/signed.apk" "$output"

echo "完成（$tag）：$output"
echo "上傳到 Android Developer Console 後就可以刪掉，不要發佈。"
