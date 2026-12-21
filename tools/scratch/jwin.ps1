param([long]$H, [string]$Cmd, [int]$X = 0, [int]$Y = 0, [string]$Out = "")
Add-Type -AssemblyName System.Drawing
Add-Type @"
using System;using System.Runtime.InteropServices;
public class JW{[DllImport("user32.dll")]public static extern bool ShowWindow(IntPtr h,int c);[DllImport("user32.dll")]public static extern bool SetProcessDPIAware();[DllImport("user32.dll")]public static extern bool PrintWindow(IntPtr h,IntPtr dc,uint f);[DllImport("user32.dll")]public static extern bool PostMessage(IntPtr h,uint m,IntPtr w,IntPtr l);[DllImport("user32.dll")]public static extern bool GetClientRect(IntPtr h,out RC r);public struct RC{public int L,T,R,B;}}
"@
[JW]::SetProcessDPIAware() | Out-Null
$h = [IntPtr]$H
[JW]::ShowWindow($h,4) | Out-Null; Start-Sleep -Milliseconds 800
if ($Cmd -eq "click") {
  $y = $Y - 45; $l = [IntPtr](($y -shl 16) -bor $X)
  [JW]::PostMessage($h,0x200,[IntPtr]0,$l) | Out-Null; Start-Sleep -Milliseconds 250
  [JW]::PostMessage($h,0x201,[IntPtr]1,$l) | Out-Null; Start-Sleep -Milliseconds 150
  [JW]::PostMessage($h,0x202,[IntPtr]0,$l) | Out-Null; Start-Sleep -Milliseconds 2500
}
if ($Out -ne "") {
  $r = New-Object JW+RC; [JW]::GetClientRect($h,[ref]$r) | Out-Null
  $b = New-Object Drawing.Bitmap $r.R,$r.B; $g = [Drawing.Graphics]::FromImage($b); $dc = $g.GetHdc()
  [JW]::PrintWindow($h,$dc,2) | Out-Null; $g.ReleaseHdc($dc); $b.Save($Out)
}
