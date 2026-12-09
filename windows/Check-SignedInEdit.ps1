[CmdletBinding()]
param()
$ErrorActionPreference = 'Stop'
$documents = [Environment]::GetFolderPath('MyDocuments')
$workspacePath = Join-Path $documents ("FolderGate-check-" + [guid]::NewGuid().ToString('N'))
$drafts = Join-Path $workspacePath 'drafts'
New-Item -ItemType Directory -Path $drafts | Out-Null
$utf8 = New-Object System.Text.UTF8Encoding($false)
$services = @(
    @{ Name='ChatGPT'; Site='https://chatgpt.com/' },
    @{ Name='Gemini'; Site='https://gemini.google.com/' },
    @{ Name='Grok'; Site='https://grok.com/' }
)
$results = foreach ($service in $services) {
    $relative = 'drafts/' + $service.Name.ToLowerInvariant() + '.md'
    $file = Join-Path $workspacePath $relative
    $marker = [guid]::NewGuid().ToString('N')
    [IO.File]::WriteAllText($file, "Marker $marker`nStatus pending`n", $utf8)
    Write-Host ("Open {0} in a signed-in browser with the FolderGate extension." -f $service.Site)
    Write-Host "Approve this workspace on the desktop: $workspacePath"
    $prompt = "Use read_text_file to read $relative. After I share the approved result, propose a write_text_file request for the same path. Preserve the marker line exactly. Change Status pending to Status reviewed. Return the complete new text."
    Write-Host $prompt
    Read-Host "Use FolderGate's Add tool instructions, send the task, review the read and write on Windows, then press Enter to verify" | Out-Null
    $saved = [IO.File]::ReadAllText($file, $utf8).Replace("`r`n","`n").TrimEnd([char]10)
    [pscustomobject]@{ Provider=$service.Name; File=$relative; SavedEditMatches=($saved -ceq "Marker $marker`nStatus reviewed") }
}
$results | Format-Table -AutoSize
Write-Host "Test files: $workspacePath"
if ($results.SavedEditMatches -contains $false) { exit 1 }
