# Carlly - Pris : miniatures Windows (les mêmes que dans l'Explorateur)
param([string]$list)
$ErrorActionPreference = 'SilentlyContinue'
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @"
using System; using System.Runtime.InteropServices; using System.Drawing; using System.Drawing.Imaging;
public static class CPThumb {
  [ComImport, Guid("bcc18b79-ba16-442f-80c4-8a59c30c463b"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
  public interface IShellItemImageFactory { [PreserveSig] int GetImage(SIZE size, int flags, out IntPtr phbm); }
  [StructLayout(LayoutKind.Sequential)] public struct SIZE { public int cx; public int cy; }
  [DllImport("shell32.dll", CharSet = CharSet.Unicode, PreserveSig = false)]
  static extern void SHCreateItemFromParsingName(string path, IntPtr pbc, [MarshalAs(UnmanagedType.LPStruct)] Guid riid, [MarshalAs(UnmanagedType.Interface)] out IShellItemImageFactory ppv);
  [DllImport("gdi32.dll")] static extern bool DeleteObject(IntPtr h);
  public static bool Save(string src, string dst, int size) {
    try {
      IShellItemImageFactory f; SHCreateItemFromParsingName(src, IntPtr.Zero, new Guid("bcc18b79-ba16-442f-80c4-8a59c30c463b"), out f);
      IntPtr hb; SIZE s; s.cx = size; s.cy = size;
      if (f.GetImage(s, 0, out hb) != 0) return false;
      using (Bitmap b = Image.FromHbitmap(hb)) { b.Save(dst, ImageFormat.Png); }
      DeleteObject(hb); return true;
    } catch { return false; }
  }
}
"@
Get-Content -LiteralPath $list -Encoding UTF8 | ForEach-Object {
  $p = $_ -split '\|', 2
  if ($p.Length -eq 2) { [void][CPThumb]::Save($p[0], $p[1], 320) }
}
