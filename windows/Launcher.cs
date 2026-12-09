using System;
using System.Diagnostics;
using System.IO;
using System.Windows.Forms;

internal static class Launcher
{
    [STAThread]
    private static int Main(string[] args)
    {
        try
        {
            string page = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "app", "index.html");
            if (!File.Exists(page)) throw new FileNotFoundException("FolderGate files are missing. Run Setup again.");
            string edge = FindEdge();
            if (edge == null) throw new FileNotFoundException("Install Microsoft Edge, then open FolderGate again.");
            if (Array.IndexOf(args, "--self-test") >= 0) return 0;
            string hostPath = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "FolderGateHost.exe");
            using (var host = Process.Start(new ProcessStartInfo(hostPath) {
                UseShellExecute = false, CreateNoWindow = true, RedirectStandardInput = true, RedirectStandardOutput = true
            }))
            {
                try
                {
                    string url = host.StandardOutput.ReadLine();
                    Uri endpoint;
                    if (!Uri.TryCreate(url, UriKind.Absolute, out endpoint) || endpoint.Scheme != "http" || endpoint.Host != "127.0.0.1")
                        throw new InvalidOperationException("The local interface could not start.");
                    // A separate profile keeps this window independent of normal Edge sessions.
                    string profile = Path.Combine(Path.GetTempPath(), "FolderGate-" + Guid.NewGuid().ToString("N"));
                    try
                    {
                        string options = "--no-first-run --disable-background-mode --disable-features=msEdgeFirstRunExperience --user-data-dir=\"" + profile + "\" --app=\"" + url + "\"";
                        using (var window = Process.Start(new ProcessStartInfo(edge, options) { UseShellExecute = false }))
                            window.WaitForExit();
                    }
                    finally
                    {
                        try { if (Directory.Exists(profile)) Directory.Delete(profile, true); } catch (IOException) { }
                        catch (UnauthorizedAccessException) { }
                    }
                }
                finally { host.StandardInput.Close(); host.WaitForExit(3000); }
            }
            return 0;
        }
        catch (Exception error)
        {
            if (Array.IndexOf(args, "--self-test") < 0)
                MessageBox.Show(error.Message, "FolderGate", MessageBoxButtons.OK, MessageBoxIcon.Error);
            return 1;
        }
    }
    private static string FindEdge()
    {
        foreach (var root in new[] { Environment.SpecialFolder.ProgramFilesX86, Environment.SpecialFolder.ProgramFiles, Environment.SpecialFolder.LocalApplicationData })
        {
            var candidate = Path.Combine(Environment.GetFolderPath(root), @"Microsoft\Edge\Application\msedge.exe");
            if (File.Exists(candidate)) return candidate;
        }
        return null;
    }
}
