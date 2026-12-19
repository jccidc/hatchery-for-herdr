// Windows Core Audio. Read and adjust only the Spotify session on the default playback device.
// Unused methods reserve their slots in the Windows SDK COM interfaces.
using System;
using System.Diagnostics;
using System.Runtime.InteropServices;

public static class HatcheryMix {
    [ComImport, InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("a95664d2-9614-4f35-a746-de8db63617e6")]
    interface OutputDevices {
        void Enumerate();
        void Default(int direction, int role, out Output device);
    }
    [ComImport, InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("d666063f-1587-4e43-81f1-b948e807363f")]
    interface Output {
        void Activate(ref Guid iid, int context, IntPtr args, [MarshalAs(UnmanagedType.IUnknown)] out object manager);
    }
    [ComImport, InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("77aa99a0-1bd6-484f-8bc7-2c654c9a9b6f")]
    interface Mixer {
        void Session(); void Volume();
        void All(out Sessions cursor);
    }
    [ComImport, InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("e2f5bb11-0570-40ca-acdd-3aa01277dee8")]
    interface Sessions {
        void Count(out int count);
        void At(int index, [MarshalAs(UnmanagedType.IUnknown)] out object session);
    }
    [ComImport, InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("bfb7ff88-7239-4fc9-8fa2-07c950be9c6d")]
    interface Owner {
        void State(out int state);
        void Name(); void Rename(); void Icon(); void SetIcon(); void Group(); void SetGroup();
        void Register(); void Unregister(); void Id(); void Instance();
        void Pid(out int id);
    }
    [ComImport, InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("87ce5498-68d6-44e5-9215-6da47ef883d8")]
    interface Fader {
        void Adjust(float level, ref Guid source);
        void Read(out float level);
    }

    public static int Spotify(int delta) {
        if(delta!=0 && delta!=10 && delta!=-10)throw new ArgumentOutOfRangeException();
        var cls = new Guid("bcde0395-e52f-467c-8e3d-c4579291692e");
        var outputs=(OutputDevices)Activator.CreateInstance(Type.GetTypeFromCLSID(cls));
        Output device=null;
        object mixer=null;
        Sessions cursor=null;
        try {
            outputs.Default(0,1,out device);
            Guid iid=typeof(Mixer).GUID;
            device.Activate(ref iid,23,IntPtr.Zero,out mixer);
            ((Mixer)mixer).All(out cursor);
            int count;
            cursor.Count(out count);
            for(int i=0;i<count;i++) {
                object instance=null;
                try {
                    cursor.At(i,out instance);
                    int pid,state;
                    ((Owner)instance).Pid(out pid);
                    ((Owner)instance).State(out state);
                    if(pid<=0 || state==2)continue;
                    using(var process=Process.GetProcessById(pid))
                        if(!String.Equals(process.ProcessName,"Spotify",StringComparison.OrdinalIgnoreCase))continue;
                    var gain=(Fader)instance;
                    float fraction;
                    gain.Read(out fraction);
                    int level=Math.Max(0,Math.Min(100,(int)Math.Round(100*fraction)+delta));
                    if(delta!=0) {
                        Guid source=Guid.Empty;
                        gain.Adjust(level/100f,ref source);
                    }
                    return level;
                } catch (ArgumentException) {} catch (COMException) {}
                finally { if(instance!=null)Marshal.ReleaseComObject(instance); }
            }
            return -1;
        } finally {
            if(cursor!=null)Marshal.ReleaseComObject(cursor);
            if(mixer!=null)Marshal.ReleaseComObject(mixer);
            if(device!=null)Marshal.ReleaseComObject(device);
            Marshal.ReleaseComObject(outputs);
        }
    }
}
