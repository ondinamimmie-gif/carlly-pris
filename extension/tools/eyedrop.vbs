' Carlly - Pris : lance la pipette PowerShell sans aucune fenetre de commande
Dim a, sh, c
Set a = WScript.Arguments
Set sh = CreateObject("WScript.Shell")
c = "powershell.exe -NoProfile -STA -WindowStyle Hidden -ExecutionPolicy Bypass -File """ & a(0) & """ -out """ & a(1) & """ -go """ & a(2) & """ -ready """ & a(3) & """"
sh.Run c, 0, (a(4) = "1")
