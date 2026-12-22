using System.Diagnostics;
using System.Net.WebSockets;
using NAudio.CoreAudioApi;

if (!OperatingSystem.IsWindows()) return;
using var stop = new CancellationTokenSource();
Console.CancelKeyPress += (_, e) => { e.Cancel = true; stop.Cancel(); };
var token = stop.Token;

List<AudioSessionControl> FindSpotify() {
    var found = new List<AudioSessionControl>();
    using var devices = new MMDeviceEnumerator();
    foreach (var device in devices.EnumerateAudioEndPoints(DataFlow.Render, DeviceState.Active)) {
        using (device) {
            var sessions = device.AudioSessionManager.Sessions;
            for (int i = 0; i < sessions.Count; i++) {
                var s = sessions[i];
                try {
                    using var process = Process.GetProcessById((int)s.GetProcessID);
                    if (process.ProcessName.Equals("Spotify", StringComparison.OrdinalIgnoreCase)) {
                        found.Add(s);
                        continue;
                    }
                } catch (ArgumentException) { /* session ended */ }
                s.Dispose();
            }
        }
    }
    return found;
}

float Peak(List<AudioSessionControl> meters) =>
    meters.Select(m => m.AudioMeterInformation.MasterPeakValue).DefaultIfEmpty(0).Max();

if (args.Contains("--check")) {
    var meters = FindSpotify();
    Console.WriteLine($"Spotify sessions: {meters.Count}, peak: {Peak(meters):F3}");
    meters.ForEach(m => m.Dispose());
    return;
}

var secret = File.ReadAllText(".env.pulse.local").Trim();
Console.WriteLine("Spotify Pulse | Ctrl+C to stop. Only Spotify volume levels leave this PC.");
while (!token.IsCancellationRequested) {
    var meters = new List<AudioSessionControl>();
    try {
        using var socket = new ClientWebSocket();
        socket.Options.SetRequestHeader("Authorization", "Bearer " + secret);
        await socket.ConnectAsync(new Uri("wss://www.4xdavid.me/api/pulse"), token);
        var response = new byte[32];
        var ack = await socket.ReceiveAsync(response, token);
        if (System.Text.Encoding.UTF8.GetString(response, 0, ack.Count) != "ready")
            throw new InvalidOperationException("Server did not accept publisher.");
        Console.WriteLine("Connected. Waiting for playback in Spotify desktop.");
        var closed = socket.ReceiveAsync(response, token);
        var clock = Stopwatch.StartNew();
        long refresh = 0, lastSound = 0;
        var packet = new byte[1];
        while (!closed.IsCompleted && !token.IsCancellationRequested) {
            if (clock.ElapsedMilliseconds >= refresh) {
                meters.ForEach(m => m.Dispose());
                meters = FindSpotify();
                refresh = clock.ElapsedMilliseconds + 5000;
            }
            var peak = Math.Clamp(Peak(meters), 0f, 1f);
            if (peak > .0001f) lastSound = clock.ElapsedMilliseconds;
            if (clock.ElapsedMilliseconds - lastSound < 500) {
                packet[0] = (byte)Math.Round(peak * 255);
                await socket.SendAsync(packet, WebSocketMessageType.Binary, true, token);
            }
            await Task.Delay(meters.Count == 0 ? 1000 : 40, token);
        }
    } catch (OperationCanceledException) when (token.IsCancellationRequested) { break; }
    catch (Exception ex) { Console.WriteLine($"Connection or meter unavailable ({ex.GetType().Name}). Retrying."); }
    finally { meters.ForEach(m => m.Dispose()); }
    if (stop.Token.WaitHandle.WaitOne(4000)) break;
}
