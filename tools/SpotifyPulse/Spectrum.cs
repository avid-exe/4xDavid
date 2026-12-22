using System.Runtime.InteropServices;
using NAudio.Dsp;

// WASAPI process loopback. Include only the Spotify audio process and its children.
[System.Runtime.Versioning.SupportedOSPlatform("windows")]
public sealed class Spectrum : IDisposable {
    [ComImport, Guid("72A22D78-CDE4-431D-B8CC-843A71199B6D"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface Operation {
        void GetActivateResult(out int result, [MarshalAs(UnmanagedType.IUnknown)] out object client);
    }
    [ComVisible(true), Guid("41D949AB-9862-444A-80F6-C261334DA5EB"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface Completion { void ActivateCompleted(Operation op); }
    [ComVisible(true), Guid("94EA2B94-E9CC-49E0-C0FF-EE64CA8F5B90"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface Agile {}
    [ComVisible(true)] public sealed class Handler : Completion, Agile {
        public TaskCompletionSource<Client> Ready = new(TaskCreationOptions.RunContinuationsAsynchronously);
        public void ActivateCompleted(Operation op) {
            try {
                op.GetActivateResult(out int result, out object client);
                Marshal.ThrowExceptionForHR(result);
                Ready.TrySetResult((Client)client);
            } catch (Exception e) { Ready.TrySetException(e); }
        }
    }
    [DllImport("Mmdevapi.dll", CharSet=CharSet.Unicode, ExactSpelling=true, PreserveSig=false)]
    static extern void ActivateAudioInterfaceAsync(string path, in Guid iid, in Variant parameters,
        Completion handler, out Operation operation);

    [StructLayout(LayoutKind.Sequential)]
    struct Variant { public long Type; public int Size; public IntPtr Data; }
    [StructLayout(LayoutKind.Sequential, Pack=2)]
    public struct Format { public short Tag, Channels; public int Rate, Bytes; public short Align, Bits, Extra; }

    [ComImport, Guid("1CB9AD4C-DBFA-4C32-B178-C2F568A703B2"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface Client {
        void Initialize(int mode, int flags, long duration, long period, in Format format, IntPtr session);
        void GetBufferSize(); void GetStreamLatency(); void GetCurrentPadding();
        void IsFormatSupported(); void GetMixFormat(); void GetDevicePeriod();
        void Start(); void Stop(); void Reset(); void SetEventHandle();
        void GetService(in Guid iid, out Capture capture);
    }
    [ComImport, Guid("C8ADBD64-E71E-48A0-A4DE-185C395CD317"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface Capture {
        void GetBuffer(out IntPtr data, out int frames, out int flags, IntPtr position, IntPtr timestamp);
        void ReleaseBuffer(int frames);
        void GetNextPacketSize(out int frames);
    }

    readonly Client client;
    readonly Capture input;
    public readonly uint Pid;
    const int Rate = 44100, Size = 2048;
    readonly short[] stereo = new short[Rate*2];
    readonly float[] samples = new float[Size];
    readonly Complex[] fft = new Complex[Size];
    readonly int[] edges = [1,3,5,8,13,21,34,55,89,144,233,377,768];
    readonly float[] peaks = new float[12];
    int cursor;

    public Spectrum(uint pid) {
        Pid = pid;
        var handler = new Handler();
        var blob = new Variant { Type=65, Size=12, Data=Marshal.AllocHGlobal(12) };
        try {
            Marshal.Copy(new int[]{1,(int)pid,0},0,blob.Data,12/4);
            ActivateAudioInterfaceAsync(@"VAD\Process_Loopback",typeof(Client).GUID,blob,handler,out var op);
            try { client = handler.Ready.Task.WaitAsync(TimeSpan.FromSeconds(3)).GetAwaiter().GetResult(); }
            finally { Marshal.ReleaseComObject(op); }
        } finally { Marshal.FreeHGlobal(blob.Data); }
        try {
            var format = new Format { Tag=1, Channels=2, Rate=Rate, Bytes=Rate*4, Align=4, Bits=16 };
            client.Initialize(0,0x20000,2000000,0,format,IntPtr.Zero);
            client.GetService(typeof(Capture).GUID,out input);
            client.Start();
        } catch { Dispose(); throw; }
    }

    public void Read(byte[] bands) {
        int count = 0;
        while (true) {
            input.GetNextPacketSize(out var pending);
            if (pending == 0) break;
            input.GetBuffer(out var ptr,out var n,out var flags,IntPtr.Zero,IntPtr.Zero);
            try {
                bool silent = (flags & 2) != 0;
                if (!silent) Marshal.Copy(ptr,stereo,0,n*2);
                for (int i=0;i<n;i++) {
                    samples[cursor] = silent ? 0 : (stereo[2*i]+stereo[2*i+1])/65536f;
                    cursor=(cursor+1)%Size;
                }
                count += n;
            } finally { input.ReleaseBuffer(n); }
        }
        if (count == 0) { Array.Clear(bands); return; }
        for (int i=0;i<Size;i++) {
            fft[i].X = samples[(cursor+i)%Size]*(float)FastFourierTransform.HannWindow(i,Size);
            fft[i].Y = 0;
        }
        FastFourierTransform.FFT(true,11,fft);
        for (int b=0;b<12;b++) {
            float sum=0;
            for(int i=edges[b];i<edges[b+1];i++) sum+=fft[i].X*fft[i].X+fft[i].Y*fft[i].Y;
            var level=MathF.Sqrt(sum);
            peaks[b]=Math.Max(.001f,Math.Max(level,peaks[b]*.986f));
            bands[b]=(byte)Math.Round(255*level/peaks[b]);
        }
    }
    public void Dispose() {
        try { client.Stop(); }
        finally {
            if (input != null) Marshal.ReleaseComObject(input);
            Marshal.ReleaseComObject(client);
        }
    }
}

