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
    if (!(Get-Command go -ErrorAction SilentlyContinue)) { throw 'Install Go 1.23 or later for Windows x64, then retry.' }
    if ((go env GOOS) -ne 'windows' -or (go env GOARCH) -ne 'amd64') { throw 'Use a Windows x64 Go toolchain for this installer.' }
    go build -trimpath -o build/FolderGateHost.exe windows/host/main.go
    if ($LASTEXITCODE) { throw 'Local interface host compilation failed.' }
    & $compiler /nologo /target:winexe /platform:anycpu /reference:System.Windows.Forms.dll /reference:System.Drawing.dll /reference:System.Web.Extensions.dll /win32icon:windows\FolderGate.ico /out:build\FolderGate.exe windows\Launcher.cs windows\Dashboard.cs windows\SignedInTest.cs
    if ($LASTEXITCODE) { throw 'Launcher compilation failed.' }
    & $compiler /nologo /target:exe /platform:anycpu /reference:System.Windows.Forms.dll /reference:System.Web.Extensions.dll /reference:System.Drawing.dll /out:build\FolderGateMcp.exe windows\McpHost.cs
    if ($LASTEXITCODE) { throw 'MCP host compilation failed.' }
    & $IsccPath installer/FolderGate.iss
    if ($LASTEXITCODE) { throw 'Installer compilation failed.' }
    Get-ChildItem dist/FolderGate-Setup-*.exe | Get-FileHash -Algorithm SHA256
} finally { Pop-Location }
