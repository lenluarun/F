# FolderGate for Windows

FolderGate is a Lenlu Groups desktop text-file editor with a review step before each save. It opens a folder you choose in a dedicated Microsoft Edge app window. A bundled helper serves the packaged interface on a temporary loopback port while the app window is open. Edge handles workspace reads and writes through the folder picker. A separate mobile bridge demo is included for trying pairing and device approvals with sample data.

## Install and open

1. Use x64 Windows 10 or 11 with Microsoft Edge installed. On a managed PC, your administrator must allow Edge's File System Access API. The desktop editor uses Edge directly. Web AI conversations use the optional FolderGate extension.
2. Download the **FolderGate-Windows-Setup** artifact from a successful **Actions → Windows installer** run in this repository. Sign in to GitHub to download an artifact. Extract the ZIP and run **FolderGate-Setup-1.1.0.exe**. The build currently produces an unsigned installer.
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

The demo has an independent in-memory filesystem, simulated pairing and a sample QR code. The mobile demo uses sample data. The Windows MCP host and web AI extension described below operate on real, user-approved files. Closing the demo resets its data.

## Connect ChatGPT, Gemini or Grok in Chrome or Edge

1. Run Setup 1.1.0. It registers the native messaging host for Chrome and Edge under your Windows user account. Start a new browser session if the host was just upgraded.
2. Open **chrome://extensions** or **edge://extensions**, turn on **Developer mode**, select **Load unpacked**, and select **%LOCALAPPDATA%\Programs\FolderGate\extension**. If you changed the install location, use its extension subfolder. Pin FolderGate. Organization policy may require an administrator to deploy the extension.
3. Open a conversation on **chatgpt.com**, **gemini.google.com**, or **grok.com**. Click FolderGate, select **Copy instructions for AI**, and paste them in the conversation along with your task. Ask for one JSON tool request at a time.
4. Select the AI's JSON response in the chat and click FolderGate, or use **Review selection with FolderGate** in the selection menu. Paste or edit the JSON manually if the website changes its selection behavior.
5. Select **Request desktop approval**. On the first request, choose a trusted project directory in Windows. Choose **No** for a read-only session, or **Yes** to permit individual write requests. Review the Windows prompt for each operation. You can deny a read, directory listing or write.
6. The extension shows the result. **Insert result in original chat** fills the draft for the same conversation when it has one identifiable editor. Review and send it yourself. **Copy result** works with other chat editors, including AI websites outside the three supported origins.
7. Use **End session** or close the extension review tab to release its native connection. Each new review tab starts a fresh session. Keep one tab open and paste subsequent requests there to reuse its folder and permission settings. Use the desktop editor separately to inspect the file on disk.

Examples for the extension request box:

~~~json
{"name":"list_directory","arguments":{}}
~~~
~~~json
{"name":"read_text_file","arguments":{"name":"notes.md"}}
~~~
~~~json
{"name":"write_text_file","arguments":{"name":"notes.md","text":"# Meeting notes\nReview this draft."}}
~~~

### Connect a local MCP client directly

Configure a client that supports **stdio MCP servers** with the following entry. Replace USERNAME with the Windows account name or use the actual install path. Restart the client, inspect its FolderGate tools and request a directory listing. The folder picker and approval prompt appear on the interactive Windows desktop.

~~~json
{
  "mcpServers": {
    "foldergate": {
      "command": "C:\\Users\\USERNAME\\AppData\\Local\\Programs\\FolderGate\\FolderGateMcp.exe",
      "args": ["--stdio"]
    }
  }
}
~~~

Hosted AI connector fields that expect a public HTTPS URL cannot launch a Windows executable. The extension acts as the local MCP client for browser chats. It uses an explicit request/result handoff, with no background page scraping or automatic chat submission.

### MCP permissions and scope

- **list_directory** returns up to 200 supported filenames directly inside the chosen folder.
- **read_text_file** presents the text on the desktop before returning it to the client.
- **write_text_file** presents the current and proposed text for replacement, or previews a new file. File changes during review cause a conflict. Replacement uses a temporary file in the selected directory.
- MCP supports UTF-8 .txt, .md and .csv up to 64 KiB. Subpaths, hidden files, system files, reparse points, hard-linked file contents, credential-like names, roots, network shares and system directories are restricted. Choose another project folder by ending the session.
- The native host exposes the three documented tools. Terminal commands, remote desktop, public network serving and unattended system-wide access are outside its permissions.
- Installation creates current-user native host registrations. Uninstall removes those registrations. Remove the unpacked extension from the browser's extensions manager. To end a direct MCP session, disconnect it in the local client.

### Troubleshooting the bridge

**Native host not found:** rerun the installer under the same Windows account as the browser, check the loaded extension folder and restart the browser. Use the bundled manifest with its supplied key. The host registration accepts that extension ID.

**Read-only session:** end the session, submit the request again, choose the folder and opt into write requests. Every proposed change still opens the desktop review.

**Cannot insert result:** the original tab may have closed, navigated, or changed its editor. Use Copy result, open the intended conversation and paste manually.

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

The script builds the **FolderGateHost.exe** loopback helper, compiles **windows/Launcher.cs** into **build/FolderGate.exe** and compiles **installer/FolderGate.iss** into **dist/FolderGate-Setup-1.1.0.exe**. The launcher finds Edge in its standard machine or per-user installation directories. The build prints a SHA-256 hash. GitHub Actions runs the same build on Windows, installs in a path containing spaces, checks the launcher prerequisites, exercises the installed editor in Edge using isolated test files, and uninstalls the app.

## Troubleshooting and removal

- **No folder picker** — open the installed app and check any Edge policies with your administrator.
- **Permission declined** — the draft stays in the editor. Review again and allow write access when prompted, or copy the draft before closing.
- **Unsupported encoding or binary data** — open a UTF-8 text copy.
- **Missing Edge or app files** — install Edge in its standard location or rerun Setup to repair packaged files.
- **Remove FolderGate** — close the app, then uninstall it from Windows **Settings → Apps**. Your chosen workspace and exported logs remain yours.

## Component credits

The app uses all four supplied Originkit components. **QR Code Assemble** renders simulated pairing codes, **Scroll Progress Outline** shows the web AI connection steps, **Button Morph Card** expands file permission details, and **Gooey Delete Confirm** confirms the demo emergency stop. The native Windows approval dialog remains the authority for actual MCP file operations.

Component source is in **ui/src**. To rebuild after editing those components, run **npm ci** and **npm run build** in **ui** with Node.js 22 or later. The installer uses the committed offline bundle in **app/demo/components.js**. FolderGate's desktop workspace, file editor, approval view, installer and product branding are part of this project.
