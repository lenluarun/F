#define ProductVersion "1.3.0"
[Setup]
AppId={{E4325766-9268-43F1-BE3D-21F5549F406B}
AppName=FolderGate
AppVersion={#ProductVersion}
AppPublisher=Lenlu Groups
AppPublisherURL=https://github.com/lenluarun/F
DefaultDirName={localappdata}\Programs\FolderGate
DefaultGroupName=Lenlu Groups
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
MinVersion=10.0
WizardStyle=modern
DisableProgramGroupPage=yes
OutputDir=..\dist
OutputBaseFilename=FolderGate-Setup-{#ProductVersion}
SetupIconFile=..\windows\FolderGate.ico
UninstallDisplayIcon={app}\FolderGate.exe
Compression=lzma2
SolidCompression=yes
[Tasks]
Name: "desktopicon"; Description: "Create a desktop shortcut"; GroupDescription: "Shortcuts:"; Flags: unchecked
[Files]
Source: "..\windows\Check-SignedInEdit.ps1"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\build\FolderGateMcp.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\windows\native-host.json"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\extension\*"; DestDir: "{app}\extension"; Flags: recursesubdirs createallsubdirs ignoreversion
Source: "..\build\FolderGateHost.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\build\FolderGate.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\app\*"; DestDir: "{app}\app"; Flags: recursesubdirs createallsubdirs ignoreversion
Source: "..\README.md"; DestDir: "{app}"; Flags: ignoreversion
[Registry]
Root: HKCU; Subkey: "Software\Google\Chrome\NativeMessagingHosts\com.lenlu.foldergate"; ValueType: string; ValueName: ""; ValueData: "{app}\native-host.json"; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\Microsoft\Edge\NativeMessagingHosts\com.lenlu.foldergate"; ValueType: string; ValueName: ""; ValueData: "{app}\native-host.json"; Flags: uninsdeletekey
[Icons]
Name: "{group}\FolderGate"; Filename: "{app}\FolderGate.exe"
Name: "{autodesktop}\FolderGate"; Filename: "{app}\FolderGate.exe"; Tasks: desktopicon
[Run]
Filename: "{app}\FolderGate.exe"; Description: "Launch FolderGate"; Flags: postinstall nowait skipifsilent
