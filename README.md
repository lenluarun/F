# FolderGate 1.2 for Windows

FolderGate by Lenlu Groups connects a user-approved workspace to a local editor, AI chat extension, or private HTTPS client. A Windows dialog reviews every bridge listing, read and proposed write.

## Install and open the dashboard

1. Sign in to GitHub, open a successful **Actions → Windows installer** run, and download the **FolderGate-Windows-Setup** artifact. Extract it and run **FolderGate-Setup-1.2.0.exe** on x64 Windows 10 or 11. The installer is unsigned. Close any previous FolderGate controller before upgrading.
2. Choose an install directory and optional desktop shortcut. The default is **%LOCALAPPDATA%\Programs\FolderGate**. Open **Lenlu Groups → FolderGate** from Start.
3. The **Host controller** starts the local service, checks its health, then opens the dashboard in your Windows default browser. Keep the controller open. Close and reopen browser tabs freely, and use **Open dashboard** to recover the current address. Closing the controller ends its local and network hosts.
4. If an old bookmark says **127.0.0.1 refused to connect**, use **Open dashboard**. Each launch uses an available port. If the controller reports startup failure, check the installed helper files and repair the install. Settings or company policies blocking local services may require help from your administrator.

## Use FolderGate inside ChatGPT, Gemini and Grok

1. On the dashboard, under **Connections**, choose Chrome or Edge and click **Install extension**. FolderGate opens the installed extension folder and tries to open the browser’s extension manager. If needed, open **chrome://extensions** or **edge://extensions** manually.
2. Enable **Developer mode**, click **Load unpacked**, and choose the **extension** folder inside the install directory. After an upgrade, click **Reload** in the extension manager. The browser requires user confirmation for unpacked installation. Managed browsers may require administrator deployment.
3. Refresh your chat at **chatgpt.com**, **gemini.google.com**, or **grok.com**. Click **FolderGate** in the bottom corner. Your Windows default browser can still display the dashboard when you use a different browser for these conversations.
4. For a direct request, choose **Browse folder**, **Read file**, or **Save proposed text**. Use a workspace-relative path such as **drafts/notes.md**. Leave the browse path empty to list the workspace root.
5. To use an AI-generated request, click **Add tool instructions**, add your natural-language task to the chat draft, and send. Once the AI replies, click **Use AI request**. FolderGate fills in the operation, path and proposed content from a recognized code block. Review them. **Use latest reply** can also take selected text or a response as the proposed file contents. If the page layout changes, choose the operation and path directly.
6. Click **Request approval**. On the first request, browse or enter a workspace path on the Windows desktop. Leave writes off for a read-only session or check **Allow individual write requests**. Click **Use folder**. Review the Windows dialog and approve once or deny.
7. Read the approved result in the panel. **Add result to chat draft** inserts it for review and sending. FolderGate doesn't submit chat messages. **End session**, navigation to a different conversation, and closing the tab release the connection. The manual extension panel remains available from the context menu.

## File scope and permissions

The native host supports UTF-8 **.txt**, **.md** and **.csv** up to **64 KiB**. You can list a subfolder, read files and create or replace files in existing subfolders up to 16 path segments deep. Listings return up to 200 entries. Directory names end in a slash. Each path component is checked and directory handles stay open during review. Traversal, absolute paths, hidden and system entries, junctions, hard-linked file contents, private credential names and alternate streams are restricted. Choose a trusted project directory. If another program changes a file during review, request a fresh review. The bridge exposes file tools only.

## Localhost and private HTTPS access

**Localhost.** Choose **Open local file requests** in the dashboard to list, read, create or replace supported files through the native bridge from your default browser. The workspace is chosen on the desktop. The HTTP listener binds to loopback and checks the request host, browser origin and application header. The desktop browser editor and bridge have independent workspace permissions.

**Private network.** Connect both devices to the same trusted private network. Obtain a TLS certificate and matching PEM private key for the PC's private IPv4 address. The certificate must include that IP as a subject alternative name, be within its validity period, and chain to a CA trusted by the client device. Use your organization's private CA or a locally managed CA. Keep its private keys on the host.

1. In **Connections**, click **Start HTTPS host**. In the Windows controller choose the private interface, certificate and key. The controller copies a private connection link to the clipboard. Share it only with the intended client.
2. Open the full link on the other device. The fragment supplies an in-memory host access token to the page, which uses a bearer header for file requests. The client saves the token in session storage for reloads. The host owner chooses the workspace and approves every operation on Windows.
3. If Windows Firewall prompts, allow the private network appropriate to your environment. The listener uses an available port. There is no automatic firewall change or router port forwarding.
4. **End session** clears the client's token and releases the workspace. **Stop sharing** or closing the controller shuts down the network host and revokes its link. Starting again produces a new link. Use one trusted client at a time per link. Anyone possessing a live link can submit requests for desktop review.

**Logs.** The dashboard displays the most recent host and MCP events, refreshed every five seconds. Host activity records timestamps, tool names, and outcomes. File bodies, TLS keys and connection tokens are excluded. Logs are size-limited under **%APPDATA%\Lenlu Groups\FolderGate**. The desktop editor’s session activity can also be exported as CSV.

## Desktop editor and mobile preview

Use **Choose folder**, select a file, enable editing, then **Review edit → Approve and save**. The desktop editor accepts UTF-8 TXT, Markdown, JSON, CSV, YAML, TOML, XML and LOG up to 1 MiB, scans eight directory levels and limits each scan to 10,000 entries. Browsers without the directory-picker API use the native file-request page. The separate **mobile bridge demo** uses sample data and simulated QR pairing. Actual remote file access uses the private HTTPS workflow above.

## Local MCP clients

Configure a stdio-capable client with the installed executable and restart the client. Replace USERNAME or use the actual installation path.

~~~json
{"mcpServers":{"foldergate":{"command":"C:\\Users\\USERNAME\\AppData\\Local\\Programs\\FolderGate\\FolderGateMcp.exe","args":["--stdio"]}}}
~~~

Tools are **list_directory** with optional **directory**, **read_text_file** with **name**, and **write_text_file** with **name** and complete **text**. Browser chats use the extension as a local MCP client. The HTTPS file-request page uses the same native approval process.

## Build and verify

Use x64 Windows, Git, .NET Framework 4.8, Go 1.23 or later and Inno Setup 6. From PowerShell:

~~~powershell
git clone https://github.com/lenluarun/F.git
cd F
.\build.ps1
~~~

For a custom compiler location, pass **-IsccPath 'D:\Tools\Inno Setup 6\ISCC.exe'**. The script builds the launcher, HTTP(S) host and MCP executable, compiles **installer/FolderGate.iss**, writes **dist/FolderGate-Setup-1.2.0.exe**, and prints its SHA-256 hash.

The Windows workflow installs into a path with spaces, checks the controller and file transports, runs browser and approval tests, and uninstalls. The provider-page tests use local page fixtures on the three provider origins and real extension-to-Windows messaging. They run without AI accounts. The HTTPS integration test uses a trusted test certificate and the runner's private interface.

The dashboard and setup guide use the provided **Scroll Progress Outline** and **Button Morph Card** in the connection walkthrough. **QR Code Assemble** and **Gooey Delete Confirm** run in the pairing and emergency-stop demo. Component sources live in **ui/src**. After changing them, run **npm ci** and **npm run build** inside **ui** to rebuild the offline bundle.

To remove FolderGate, close the controller, uninstall from **Settings → Apps**, and remove the unpacked extension in each browser. Your workspace files are retained. You can remove the per-user log folder separately.
