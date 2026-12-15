# Build-ul de release al aplicației Android: APK (de instalat direct) și AAB (pentru Google Play),
# semnate cu cheia de upload android/ridelance-upload.jks.
#
# Parola se cere aici, în terminal, și ajunge doar la Gradle prin variabile de mediu ale acestui
# proces. Nu se scrie în niciun fișier.
#
#   powershell -ExecutionPolicy Bypass -File android\build-release.ps1
$ErrorActionPreference = 'Stop'
$android = $PSScriptRoot
$root = Split-Path $android -Parent

# Capacitor 8 cere Java 21. JDK-ul din Android Studio e mai nou (25), iar Gradle 8.14 nu-l acceptă.
$jdk21 = Get-ChildItem (Join-Path $env:USERPROFILE '.jdks') -Directory -Filter '*21*' -ErrorAction SilentlyContinue | Select-Object -First 1
if ($jdk21) { $env:JAVA_HOME = $jdk21.FullName }
if (-not $env:JAVA_HOME) { throw 'Lipsește un JDK 21: instalează-l din Android Studio (Settings > Build Tools > Gradle > Gradle JDK).' }
$keytool = Join-Path $env:JAVA_HOME 'bin\keytool.exe'

$keystore = Join-Path $android 'ridelance-upload.jks'
if (-not (Test-Path $keystore)) { throw "Lipsește cheia de upload: $keystore" }

$secure = Read-Host 'Parola cheii de upload (ridelance-upload.jks)' -AsSecureString
$password = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure))

# Aliasul cheii, citit din fișier: așa nu trebuie ținut minte.
$listing = & $keytool -J-Duser.language=en -list -v -keystore $keystore -storepass $password 2>&1
if ($LASTEXITCODE -ne 0) { throw 'Parola nu deschide ridelance-upload.jks.' }
$alias = ($listing | Select-String '^Alias name:\s*(.+)$' | Select-Object -First 1).Matches[0].Groups[1].Value.Trim()
Write-Host "Cheia: $alias"

$env:RIDELANCE_KEYSTORE_FILE = 'ridelance-upload.jks'
$env:RIDELANCE_KEYSTORE_PASSWORD = $password
$keySecure = Read-Host 'Parola cheii (Enter dacă e aceeași)' -AsSecureString
$keyPassword = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($keySecure))
$env:RIDELANCE_KEY_PASSWORD = if ($keyPassword) { $keyPassword } else { $password }
$env:RIDELANCE_KEY_ALIAS = $alias

Push-Location $root
try {
  npm run build:native
  if ($LASTEXITCODE -ne 0) { throw 'Build-ul web pentru aplicație a eșuat.' }
  npx cap sync android
  if ($LASTEXITCODE -ne 0) { throw 'cap sync a eșuat.' }
} finally { Pop-Location }

Push-Location $android
try {
  & .\gradlew.bat assembleRelease bundleRelease
  if ($LASTEXITCODE -ne 0) { throw 'Gradle a eșuat.' }
} finally {
  Pop-Location
  Remove-Item Env:RIDELANCE_KEYSTORE_PASSWORD, Env:RIDELANCE_KEY_PASSWORD -ErrorAction SilentlyContinue
}

$apk = Join-Path $android 'app\build\outputs\apk\release\app-release.apk'
$aab = Join-Path $android 'app\build\outputs\bundle\release\app-release.aab'
Write-Host ''
Write-Host "APK: $apk"
Write-Host "AAB: $aab"
