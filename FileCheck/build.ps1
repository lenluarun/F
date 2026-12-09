$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
    New-Item build -ItemType Directory -Force | Out-Null
    $csc = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
    & $csc /nologo /optimize+ /target:winexe /platform:anycpu /codepage:65001 /r:System.Drawing.dll /r:System.Windows.Forms.dll /resource:Assets\product-logo.png,product-logo.png /resource:Assets\footer.png,footer.png /win32icon:Assets\FileCheck.ico /out:build\FileCheck.exe Window.cs Scanner.cs
    if ($LASTEXITCODE) { throw 'FileCheck compilation failed.' }
    $iscc = "${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe"
    if (!(Test-Path $iscc)) { $iscc = (Get-Command ISCC.exe).Source }
    & $iscc FileCheck.iss
    if ($LASTEXITCODE) { throw 'Installer compilation failed.' }
} finally { Pop-Location }
