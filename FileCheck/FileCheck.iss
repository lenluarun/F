[Setup]
AppId={{021BAE04-555F-4A94-A66C-FBD3C3056B84}
AppName=Lenlu FileCheck
AppVersion=1.0.1
AppPublisher=Lenlu Groups
DefaultDirName={localappdata}\Programs\Lenlu FileCheck
DefaultGroupName=Lenlu Groups
PrivilegesRequired=lowest
MinVersion=10.0
WizardStyle=modern
SetupIconFile=Assets\FileCheck.ico
UninstallDisplayIcon={app}\FileCheck.exe
OutputDir=build
OutputBaseFilename=Lenlu-FileCheck-Setup-1.0.1
Compression=lzma2
[Files]
Source: "build\FileCheck.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "README.md"; DestDir: "{app}"; Flags: ignoreversion
[Icons]
Name: "{group}\Lenlu FileCheck"; Filename: "{app}\FileCheck.exe"
[Run]
Filename: "{app}\FileCheck.exe"; Description: "Open Lenlu FileCheck"; Flags: postinstall nowait skipifsilent
