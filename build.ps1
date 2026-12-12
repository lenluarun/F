# Build Stageworks on x64 Windows with Inno Setup 6.
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
npm ci --ignore-scripts --no-audit --no-fund
if ($LASTEXITCODE) { throw 'Frontend dependency installation failed' }
python scripts/generate_mock_media.py
if ($LASTEXITCODE) { throw 'Sample generation failed' }
npm run build
if ($LASTEXITCODE) { throw 'Studio frontend build failed' }
$build = Join-Path $PSScriptRoot 'build'
$dist = Join-Path $PSScriptRoot 'dist'
$stage = Join-Path $build 'Stageworks'
foreach ($dir in @($build,$dist)) { New-Item -Type Directory -Path $dir -Force | Out-Null }
function Get-VerifiedFile($url, $target, $sha) {
    if (!(Test-Path $target) -or (Get-FileHash $target).Hash -ne $sha) {
        Invoke-WebRequest -Uri $url -OutFile $target
    }
    if ((Get-FileHash $target).Hash -ne $sha) { throw "Checksum mismatch for $target" }
}
$runtime = Join-Path $build 'electron-v45.7.0-win32-x64.zip'
$edit = Join-Path $build 'rcedit-x64.exe'
Get-VerifiedFile 'https://github.com/electron/electron/releases/download/v45.7.0/electron-v45.7.0-win32-x64.zip' $runtime '911cf1d9f6f0af55971f53a3e316b5c22706eaba6c54095f976446932c3cfd82'
Get-VerifiedFile 'https://github.com/electron/rcedit/releases/download/v2.0.0/rcedit-x64.exe' $edit '3e7801db1a5edbec91b49a24a094aad776cb4515488ea5a4ca2289c400eade2a'
if (Test-Path $stage) { Remove-Item -Recurse -Force $stage }
[IO.Compression.ZipFile]::ExtractToDirectory($runtime, $stage)
$codec = Join-Path $build 'ffmpeg-9.1-essentials_build.zip'
Get-VerifiedFile 'https://www.gyan.dev/ffmpeg/builds/packages/ffmpeg-9.1-essentials_build.zip' $codec 'b9bbbb3acece000cbeec994f856649354e52c773807841e78908374b24d658fd'
$tools = Join-Path $stage 'resources/tools'
New-Item -Type Directory -Path $tools -Force | Out-Null
$archive = [IO.Compression.ZipFile]::OpenRead($codec)
try {
    foreach ($name in @('bin/ffmpeg.exe','bin/ffprobe.exe','LICENSE','README.txt')) {
        $entry = $archive.GetEntry("ffmpeg-9.1-essentials_build/$name")
        [IO.Compression.ZipFileExtensions]::ExtractToFile($entry, (Join-Path $tools $entry.Name))
    }
} finally { $archive.Dispose() }
$env:PATH = "$tools;$env:PATH"
node --test tests/suite.cjs
if ($LASTEXITCODE) { throw 'Media tools test failed' }
$exe = Join-Path $stage 'Stageworks.exe'
Rename-Item (Join-Path $stage 'electron.exe') 'Stageworks.exe'
& $edit $exe --set-icon "$PSScriptRoot/studio/assets/Stageworks.ico" --set-version-string ProductName 'Lenlu Stageworks' --set-version-string FileDescription 'Lenlu Stageworks' --set-version-string CompanyName 'Lenlu Groups' --set-version-string OriginalFilename 'Stageworks.exe' --set-file-version 1.3.1 --set-product-version 1.3.1
if ($LASTEXITCODE) { throw 'Could not brand the Windows executable' }
Copy-Item -Recurse studio (Join-Path $stage 'resources/app')
Copy-Item -Recurse docs (Join-Path $stage 'docs')
Copy-Item README.md (Join-Path $stage 'README.md')
Set-Content -Path (Join-Path $stage 'Stageworks Converter.cmd') -Value '@start "" "%~dp0Stageworks.exe" --converter' -Encoding ascii
$portable = Join-Path $dist 'Lenlu-Stageworks-1.3.1-Windows-x64.zip'
if (Test-Path $portable) { Remove-Item $portable }
[IO.Compression.ZipFile]::CreateFromDirectory($stage, $portable, [IO.Compression.CompressionLevel]::Optimal, $true)
$iscc = Join-Path ${env:ProgramFiles(x86)} 'Inno Setup 6/ISCC.exe'
if (!(Test-Path $iscc)) { $iscc = (Get-Command ISCC.exe -ErrorAction Stop).Source }
& $iscc packaging/Stageworks.iss
if ($LASTEXITCODE) { throw 'Inno Setup failed' }
python scripts/build_zip.py
if ($LASTEXITCODE) { throw "Source archive verification failed" }
Get-ChildItem $dist -File | Where-Object Extension -in '.exe','.zip' | Sort-Object Name | ForEach-Object {
    '{0}  {1}' -f (Get-FileHash $_.FullName).Hash.ToLowerInvariant(),$_.Name
} | Set-Content (Join-Path $dist 'SHA256SUMS.txt') -Encoding ascii
