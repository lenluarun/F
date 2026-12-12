[Setup]
AppId={{76994B09-604F-46D1-A4B9-74B8CDF575E7}
AppName=Lenlu Stageworks
AppVersion=1.3.0
AppPublisher=Lenlu Groups
DefaultDirName={localappdata}\Programs\Lenlu Stageworks
DefaultGroupName=Lenlu Groups
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0.19041
SetupIconFile=..\studio\assets\Stageworks.ico
UninstallDisplayIcon={app}\Stageworks.exe
WizardStyle=modern
DisableProgramGroupPage=yes
Compression=lzma2/fast
SolidCompression=yes
OutputDir=..\dist
OutputBaseFilename=Lenlu-Stageworks-Setup-1.3.0-x64

[Tasks]
Name: desktopicon; Description: "Create desktop shortcuts for both apps"; Flags: unchecked

[Files]
Source: "..\build\Stageworks\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{group}\Stageworks"; Filename: "{app}\Stageworks.exe"
Name: "{autodesktop}\Stageworks"; Filename: "{app}\Stageworks.exe"; Tasks: desktopicon

Name: "{group}\Stageworks Converter"; Filename: "{app}\Stageworks.exe"; Parameters: "--converter"
Name: "{autodesktop}\Stageworks Converter"; Filename: "{app}\Stageworks.exe"; Parameters: "--converter"; Tasks: desktopicon

[Run]
Filename: "{app}\Stageworks.exe"; Flags: nowait; Check: ShouldRelaunch
Filename: "{app}\Stageworks.exe"; Description: "Open Stageworks"; Flags: nowait postinstall skipifsilent

[Code]
function ShouldRelaunch: Boolean;
begin
  Result := WizardSilent and (ExpandConstant('{param:RELAUNCH|0}') = '1');
end;
