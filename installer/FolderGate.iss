#define ProductVersion "1.0.0"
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
Source: "..\build\FolderGateHost.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\build\FolderGate.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\app\*"; DestDir: "{app}\app"; Flags: recursesubdirs createallsubdirs ignoreversion
Source: "..\README.md"; DestDir: "{app}"; Flags: ignoreversion
[Icons]
Name: "{group}\FolderGate"; Filename: "{app}\FolderGate.exe"
Name: "{autodesktop}\FolderGate"; Filename: "{app}\FolderGate.exe"; Tasks: desktopicon
[Run]
Filename: "{app}\FolderGate.exe"; Description: "Launch FolderGate"; Flags: postinstall nowait skipifsilent
