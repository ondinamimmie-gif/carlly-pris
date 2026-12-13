param([string]$out = "", [string]$go = "", [string]$ready = "")
try {
# Carlly - Pris : pipette. Fige l'ecran, le curseur devient une pipette avec une loupe,
# clic gauche = prend la couleur (ecrit #RRGGBB), Echap ou clic droit = annule.
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
try {
  $dll = Join-Path $env:TEMP 'cp_dpi_v1.dll'
  if (Test-Path $dll) { Add-Type -Path $dll } else {
Add-Type -OutputAssembly $dll -TypeDefinition @"
using System; using System.Runtime.InteropServices;
public static class CPDpi { [DllImport("user32.dll")] public static extern bool SetProcessDPIAware(); }
"@
    Add-Type -Path $dll }
  [void][CPDpi]::SetProcessDPIAware()
} catch { }
[System.Windows.Forms.Application]::EnableVisualStyles()

# curseur pipette : la pointe est au centre de l'image (le point chaud d'un curseur fait depuis une icone est au centre)
$cb = New-Object System.Drawing.Bitmap 64, 64
$cg = [System.Drawing.Graphics]::FromImage($cb)
$cg.SmoothingMode = 'AntiAlias'
$pink = [System.Drawing.Color]::FromArgb(255, 255, 196, 222)
$dark = [System.Drawing.Color]::FromArgb(255, 20, 24, 22)
$penO = New-Object System.Drawing.Pen $dark, 6
$penO.StartCap = 'Round'; $penO.EndCap = 'Round'
$penI = New-Object System.Drawing.Pen $pink, 3
$penI.StartCap = 'Round'; $penI.EndCap = 'Round'
$cg.DrawLine($penO, 33, 31, 50, 14); $cg.DrawLine($penI, 33, 31, 50, 14)
$bulbO = New-Object System.Drawing.SolidBrush $dark
$bulbI = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 215, 255, 193))
$cg.FillEllipse($bulbO, 44, 6, 15, 15); $cg.FillEllipse($bulbI, 46, 8, 11, 11)
$cg.FillEllipse($bulbO, 30, 30, 5, 5)
$cg.Dispose()
$cur = New-Object System.Windows.Forms.Cursor ($cb.GetHicon())
# pret : on attend le signal (processus prechauffe = pipette instantanee)
if ($ready) { Set-Content -LiteralPath $ready -Value 'ok' -Encoding ASCII }
if ($go) {
  $t0 = Get-Date
  $n = 0
  while (-not (Test-Path -LiteralPath $go)) {
    Start-Sleep -Milliseconds 25
    $n++; if ($ready -and ($n % 60) -eq 0) { Set-Content -LiteralPath $ready -Value 'ok' -Encoding ASCII }
    if (((Get-Date) - $t0).TotalMinutes -gt 15 -or ($ready -and -not (Test-Path -LiteralPath $ready))) { if ($ready) { Remove-Item -LiteralPath $ready -ErrorAction SilentlyContinue }; exit }
  }
  Remove-Item -LiteralPath $go -ErrorAction SilentlyContinue
}
if ($ready) { Remove-Item -LiteralPath $ready -ErrorAction SilentlyContinue }
$vs = [System.Windows.Forms.SystemInformation]::VirtualScreen
$shot = New-Object System.Drawing.Bitmap $vs.Width, $vs.Height
$g = [System.Drawing.Graphics]::FromImage($shot)
$g.CopyFromScreen($vs.Left, $vs.Top, 0, 0, $shot.Size)
$g.Dispose()



$f = New-Object System.Windows.Forms.Form
$f.FormBorderStyle = 'None'; $f.StartPosition = 'Manual'; $f.TopMost = $true; $f.ShowInTaskbar = $false
$f.Bounds = $vs; $f.KeyPreview = $true; $f.Cursor = $cur
$f.BackgroundImage = $shot; $f.BackgroundImageLayout = 'None'
$prop = $f.GetType().GetProperty('DoubleBuffered', [System.Reflection.BindingFlags]'Instance,NonPublic')
$prop.SetValue($f, $true, $null)

$script:res = ''
$script:mx = -1; $script:my = -1
function Get-Hex([int]$x, [int]$y) {
  if ($x -lt 0 -or $y -lt 0 -or $x -ge $shot.Width -or $y -ge $shot.Height) { return '' }
  $c = $shot.GetPixel($x, $y); return ('#{0:X2}{1:X2}{2:X2}' -f $c.R, $c.G, $c.B)
}
$script:last = $null
function Loupe-Rect([int]$x, [int]$y) { return New-Object System.Drawing.Rectangle ($x - 200), ($y - 230), 400, 460 }
$f.Add_MouseMove({ param($s, $e)
  if ($script:last) { $f.Invalidate($script:last) }
  $script:mx = $e.X; $script:my = $e.Y
  $script:last = Loupe-Rect $e.X $e.Y
  $f.Invalidate($script:last)
})
$f.Add_Paint({ param($s, $e)
  if ($script:mx -lt 0) { return }
  $gr = $e.Graphics; $gr.SmoothingMode = 'AntiAlias'; $gr.InterpolationMode = 'NearestNeighbor'; $gr.PixelOffsetMode = 'Half'
  $z = 11; $cells = 11; $size = $z * $cells
  $lx = $script:mx + 26; $ly = $script:my + 26
  if ($lx + $size + 10 -gt $f.Width) { $lx = $script:mx - 26 - $size }
  if ($ly + $size + 40 -gt $f.Height) { $ly = $script:my - 26 - $size - 30 }
  $src = New-Object System.Drawing.Rectangle ($script:mx - 5), ($script:my - 5), $cells, $cells
  $dst = New-Object System.Drawing.Rectangle $lx, $ly, $size, $size
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath; $path.AddEllipse($dst)
  $gr.SetClip($path); $gr.DrawImage($shot, $dst, $src, [System.Drawing.GraphicsUnit]::Pixel); $gr.ResetClip()
  $gr.DrawRectangle((New-Object System.Drawing.Pen ([System.Drawing.Color]::White), 2), ($lx + 5 * $z), ($ly + 5 * $z), $z, $z)
  $gr.DrawEllipse((New-Object System.Drawing.Pen $dark, 6), $dst)
  $gr.DrawEllipse((New-Object System.Drawing.Pen $pink, 3), $dst)
  $hex = Get-Hex $script:mx $script:my
  if ($hex) {
    $col = [System.Drawing.ColorTranslator]::FromHtml($hex)
    $tb = New-Object System.Drawing.Rectangle $lx, ($ly + $size + 8), $size, 26
    $gr.FillRectangle((New-Object System.Drawing.SolidBrush $dark), $tb)
    $gr.FillRectangle((New-Object System.Drawing.SolidBrush $col), ($lx + 5), ($ly + $size + 13), 16, 16)
    $font = New-Object System.Drawing.Font 'Segoe UI', 10, ([System.Drawing.FontStyle]::Bold)
    $gr.DrawString($hex, $font, (New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::White)), ($lx + 26), ($ly + $size + 11))
  }
})
$f.Add_MouseDown({ param($s, $e)
  if ($e.Button -eq 'Left') { $script:res = Get-Hex $e.X $e.Y }
  $f.Close()
})
$f.Add_KeyDown({ param($s, $e) if ($e.KeyCode -eq 'Escape') { $f.Close() } })
$f.Add_Shown({ $f.Activate() })
[void]$f.ShowDialog()
$shot.Dispose()
$r = if ($script:res) { 'CP:' + $script:res } else { 'CP:CANCEL' }
if ($out) { Set-Content -LiteralPath $out -Value $r -Encoding ASCII }
Write-Output $r

} catch { $m = 'CPERR:' + $_.Exception.Message; if ($out) { Set-Content -LiteralPath $out -Value $m -Encoding ASCII }; Write-Output $m }
