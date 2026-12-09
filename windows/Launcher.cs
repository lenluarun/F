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
            Process.Start(new ProcessStartInfo(edge, "--app=\"" + new Uri(page).AbsoluteUri + "\"") { UseShellExecute = false });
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
