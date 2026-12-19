$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class HatcheryPresence {
    [StructLayout(LayoutKind.Sequential)]
    private struct Input { public uint size, tick; }
    [DllImport("user32.dll")]
    private static extern bool GetLastInputInfo(ref Input input);
    public static uint InactiveMilliseconds() {
        Input input = new Input { size = (uint)Marshal.SizeOf(typeof(Input)) };
        if (!GetLastInputInfo(ref input)) throw new InvalidOperationException();
        return unchecked((uint)Environment.TickCount - input.tick);
    }
}
'@
[HatcheryPresence]::InactiveMilliseconds()
