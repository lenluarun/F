# FolderGate for Windows

FolderGate is a Lenlu Groups desktop text-file editor with a review step before each save. It opens a folder you choose in a dedicated Microsoft Edge app window. A bundled helper serves the packaged interface on a temporary loopback port while the app window is open. Edge handles workspace reads and writes through the folder picker. A separate mobile bridge demo is included for trying pairing and device approvals with sample data.

## Install and open

1. Use x64 Windows 10 or 11 with Microsoft Edge installed. On a managed PC, your administrator must allow Edge's File System Access API. The installed app requires no browser extension, Python, Node.js, or separately installed server.
2. Download the **FolderGate-Windows-Setup** artifact from a successful **Actions → Windows installer** run in this repository. Sign in to GitHub to download an artifact. Extract the ZIP and run **FolderGate-Setup-1.0.0.exe**. The build currently produces an unsigned installer.
3. Choose the install location and optional desktop shortcut. The default is **%LOCALAPPDATA%\Programs\FolderGate** for the current user.
4. Select **Launch FolderGate**, or open **Lenlu Groups → FolderGate** from Start.

## Edit a local file

1. Select **Choose folder** and grant read access in Edge's folder picker. Start with a small project folder. Edge may restrict sensitive system folders.
2. Search by filename or relative path and select a file. The first view is read-only.
3. Select **Enable edits**, edit the text, then **Review edit**. Compare the saved version and proposed version. **Keep editing** returns to the draft.
4. Select **Approve and save**. Grant write access if Edge asks. This replaces that file's contents. A success message and a **Saved approved edit** activity entry confirm completion.
5. Use **Refresh** to rescan after external changes. If another program changed the file before the save check, copy your draft elsewhere, refresh, and reapply it to the current version. Avoid simultaneous editing in multiple programs.
6. Select **Export CSV** to keep the current session's activity history. Closing or reloading the window clears the history and selection. An unsaved draft prompts before switching files or folders.

### Supported workspace files

The editor supports UTF-8 TXT, Markdown, JSON, CSV, YAML, TOML, XML and LOG files up to 1 MiB. Names beginning with a dot, id_rsa, credentials or secrets are skipped, along with node_modules and __pycache__. Scans descend eight directory levels and stop with a message if they exceed 10,000 entries. Choose a smaller subfolder in that case. Edge controls access to each selected folder. This editor is intended for trusted local folders.

## Try the mobile bridge model

Choose **Open mobile bridge demo**. **Pair device → Simulate scan → Allow connection** adds a sample phone. For an edit walkthrough, enable **Workspace → Write requests**, grant the device **Read + approved writes** under **Devices → Manage**, then open its **Mobile preview → Request**. Submit the proposed replacement and review it in **Approvals**. Approved changes appear in the demo's **Files** view. **Emergency stop** disconnects demo devices. Use the browser back command (Alt+Left) to return to the local workspace.

The demo has an independent in-memory filesystem, simulated pairing and a sample QR code. Live phone connections, web AI integration and LAN serving are outside this build. Closing the demo resets its data.

## Build the Windows installer from source

Use Windows PowerShell or PowerShell 7 on Windows with Git, Go 1.23 or later for Windows x64, .NET Framework 4.8 and [Inno Setup 6](https://jrsoftware.org/isdl.php). Close FolderGate before upgrading.

~~~powershell
git clone https://github.com/lenluarun/F.git
cd F
.\build.ps1
~~~

If PowerShell blocks a downloaded script, inspect it first and run it in a process with an appropriate execution policy. For a custom Inno installation, use the following command.

~~~powershell
.\build.ps1 -IsccPath 'D:\Tools\Inno Setup 6\ISCC.exe'
~~~

The script builds the **FolderGateHost.exe** loopback helper, compiles **windows/Launcher.cs** into **build/FolderGate.exe** and compiles **installer/FolderGate.iss** into **dist/FolderGate-Setup-1.0.0.exe**. The launcher finds Edge in its standard machine or per-user installation directories. The build prints a SHA-256 hash. GitHub Actions runs the same build on Windows, installs in a path containing spaces, checks the launcher prerequisites, exercises the installed editor in Edge using isolated test files, and uninstalls the app.

## Troubleshooting and removal

- **No folder picker** — open the installed app and check any Edge policies with your administrator.
- **Permission declined** — the draft stays in the editor. Review again and allow write access when prompted, or copy the draft before closing.
- **Unsupported encoding or binary data** — open a UTF-8 text copy.
- **Missing Edge or app files** — install Edge in its standard location or rerun Setup to repair packaged files.
- **Remove FolderGate** — close the app, then uninstall it from Windows **Settings → Apps**. Your chosen workspace and exported logs remain yours.

## Component credits

The bundled bridge model adapts the supplied Originkit QR Code Assemble component for its QR display. FolderGate's desktop workspace, file editor, approval view, installer and product branding are part of this project.
