[UninstallDelete]
; WebView2's working folder: private mode, normally deleted when the Hub closes.
Type: filesandordirs; Name: "{app}\WebView2"

[Code]
// Copyright (C) 2026 Mr-Aurevo-X
// SPDX-License-Identifier: GPL-3.0-or-later
//
// App-specific include (installer.json "customIss"), not part of the shared kit.
// The hub always runs as administrator, so its files must sit where only
// administrators can write: under Program Files. An earlier install that the user
// put elsewhere (the folder page of older setups allowed it) is not reused: setup
// stops with a clear message and changes nothing. Settings live in %LOCALAPPDATA%
// and are kept by an uninstall.
#define CustomPrepare

function HubUtil_IsUnder(const Path, Base: String): Boolean;
var
  P, B: String;
begin
  P := Lowercase(AddBackslash(Path));
  B := Lowercase(AddBackslash(Base));
  Result := (Length(B) > 3) and (Copy(P, 1, Length(B)) = B);
end;

function HubUtil_InProgramFiles(const Dir: String): Boolean;
begin
  Result := (Pos('..', Dir) = 0) and
            (HubUtil_IsUnder(Dir, ExpandConstant('{commonpf64}')) or
             HubUtil_IsUnder(Dir, ExpandConstant('{commonpf32}')));
end;

function HubUtil_PreviousDir(): String;
var
  Loc: String;
begin
  Result := '';
  if RegQueryStringValue(HKLM, 'Software\Microsoft\Windows\CurrentVersion\Uninstall\{' + '{#AppGuid}' + '}_is1',
                         'InstallLocation', Loc) then
    Result := RemoveBackslashUnlessRoot(Loc);
end;

function Custom_Prepare(): String;
var
  Dir, Prev, PF: String;
begin
  Result := '';
  Dir := RemoveBackslashUnlessRoot(WizardDirValue());
  if HubUtil_InProgramFiles(Dir) then Exit;
  PF := ExpandConstant('{commonpf64}');
  Prev := HubUtil_PreviousDir();
  Log('program-files-only: refused folder ' + Dir + ' (previous install: ' + Prev + ')');
  if (Prev <> '') and (CompareText(Prev, Dir) = 0) then
  begin
    if ActiveLanguage() = 'fr' then
      Result := 'Une version pr' + #$00E9 + 'c' + #$00E9 + 'dente de {#AppName} est install' + #$00E9 + 'e dans :' + #13#10 + Dir + #13#10 +
                'en dehors de ' + PF + '.' + #13#10#13#10 +
                '{#AppName} tourne en administrateur : il doit maintenant ' + #$00EA + 'tre install' + #$00E9 + ' dans ' + PF + '.' + #13#10 +
                'D' + #$00E9 + 'sinstallez la version actuelle (Param' + #$00E8 + 'tres Windows > Applications), puis relancez ce programme d''installation.' + #13#10 +
                'Vos r' + #$00E9 + 'glages sont conserv' + #$00E9 + 's (ils sont dans %LOCALAPPDATA%).'
    else
      Result := 'An earlier version of {#AppName} is installed in:' + #13#10 + Dir + #13#10 +
                'outside ' + PF + '.' + #13#10#13#10 +
                '{#AppName} runs as administrator: it must now be installed in ' + PF + '.' + #13#10 +
                'Uninstall the current version (Windows Settings > Apps), then run this setup again.' + #13#10 +
                'Your settings are kept (they are in %LOCALAPPDATA%).';
  end
  else
  begin
    if ActiveLanguage() = 'fr' then
      Result := '{#AppName} tourne en administrateur et doit ' + #$00EA + 'tre install' + #$00E9 + ' dans ' + PF + '.' + #13#10 +
                'Dossier choisi : ' + Dir + #13#10 +
                'Relancez l''installation et gardez le dossier propos' + #$00E9 + '.'
    else
      Result := '{#AppName} runs as administrator and must be installed in ' + PF + '.' + #13#10 +
                'Chosen folder: ' + Dir + #13#10 +
                'Run setup again and keep the suggested folder.';
  end;
end;
