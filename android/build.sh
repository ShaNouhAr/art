#!/bin/sh
set -eu
cd /work
B=/sdk/build-tools/34.0.0
P=/sdk/platforms/android-34
rm -rf build
mkdir -p build/gen build/classes build/dex
cp /icon.png res/drawable-nodpi/art.png
$B/aidl -Iaidl -p$P/framework.aidl -obuild/gen aidl/android/support/customtabs/ICustomTabsService.aidl
$B/aapt2 compile --dir res -o build/res.zip
$B/aapt2 link -I "$P/android.jar" --manifest AndroidManifest.xml build/res.zip --min-sdk-version 26 --target-sdk-version 34 --version-code 1 --version-name 1.0 -o build/art.apk
javac --release 11 -cp "$P/android.jar" -d build/classes $(find src build/gen -name '*.java')
$B/d8 --release --min-api 26 --lib "$P/android.jar" --output build/dex $(find build/classes -name '*.class')
jar uf build/art.apk -C build/dex classes.dex
$B/zipalign -f -p 4 build/art.apk build/aligned.apk
umask 077
if ! test -f /sign/art.p12; then
  openssl rand -hex 32 > /sign/password
  keytool -genkeypair -keystore /sign/art.p12 -storepass:file /sign/password -keyalg RSA -keysize 3072 -validity 12000 -alias art -dname "CN=Art, O=Shanouhar"
fi
$B/apksigner sign --ks /sign/art.p12 --ks-pass file:/sign/password --out build/Art.apk build/aligned.apk
$B/apksigner verify --verbose --print-certs build/Art.apk >build/signature
cat build/signature | head -10
$B/aapt dump badging build/Art.apk | head -8
mkdir -p /public/.well-known
cp build/Art.apk /public/Art.apk
fingerprint=$(awk '/certificate SHA-256 digest/{print toupper($NF)}' build/signature | sed 's/../&:/g;s/:$//')
test "${#fingerprint}" = 95
printf '[{"relation":["delegate_permission/common.handle_all_urls"],"target":{"namespace":"android_app","package_name":"fr.shanouhar.art","sha256_cert_fingerprints":["%s"]}}]\n' "$fingerprint" >/public/.well-known/assetlinks.json
chmod 755 /public/.well-known
chmod 644 /public/Art.apk /public/.well-known/assetlinks.json
