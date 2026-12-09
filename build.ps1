[CmdletBinding()]
param([string]$IsccPath)
$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
    $compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
    if (!(Test-Path $compiler)) { $compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework\v4.0.30319\csc.exe' }
    if (!(Test-Path $compiler)) { throw 'Install Windows .NET Framework 4.8, then retry.' }
    if (!$IsccPath) {
        $candidates = @((Get-Command ISCC.exe -ErrorAction SilentlyContinue).Source,
            "${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe",
            "$env:LOCALAPPDATA\Programs\Inno Setup 6\ISCC.exe")
        $IsccPath = $candidates | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
    }
    if (!$IsccPath -or !(Test-Path $IsccPath)) { throw 'Install Inno Setup 6 or pass -IsccPath with the full path to ISCC.exe.' }
    New-Item -ItemType Directory -Force build,dist | Out-Null
    & $compiler /nologo /target:winexe /platform:anycpu /reference:System.Windows.Forms.dll /win32icon:windows/FolderGate.ico /out:build/FolderGate.exe windows/Launcher.cs
    if ($LASTEXITCODE) { throw 'Launcher compilation failed.' }
    & $IsccPath installer/FolderGate.iss
    if ($LASTEXITCODE) { throw 'Installer compilation failed.' }
    Get-ChildItem dist/FolderGate-Setup-*.exe | Get-FileHash -Algorithm SHA256
} finally { Pop-Location }
