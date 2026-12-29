; El comando `oficina` se copia a una carpeta que Windows ya tiene en el PATH: así no hay que tocar el PATH de nadie.
!macro NSIS_HOOK_POSTINSTALL
  CreateDirectory "$LOCALAPPDATA\Microsoft\WindowsApps"
  CopyFiles /SILENT "$INSTDIR\oficina.exe" "$LOCALAPPDATA\Microsoft\WindowsApps\oficina.exe"
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  Delete "$LOCALAPPDATA\Microsoft\WindowsApps\oficina.exe"
!macroend
