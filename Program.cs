using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Globalization;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

internal static class Program
{
    public const string AppTitle = "JustGoof Doom Water Reminder";

    [STAThread]
    private static void Main(string[] args)
    {
        if (args.Length == 2 && args[0] == "--render-preview")
        {
            RenderPreview(args[1]);
            return;
        }

        if (args.Length == 2 && args[0] == "--render-sequence")
        {
            RenderSequence(args[1]);
            return;
        }

        const string instanceName = @"Local\JustGoofDoomWaterReminder";
        using (EventWaitHandle replay = new EventWaitHandle(false, EventResetMode.AutoReset, instanceName + ".Replay"))
        using (Mutex instance = new Mutex(false, instanceName))
        {
            bool acquired;
            try { acquired = instance.WaitOne(0); }
            catch (AbandonedMutexException) { acquired = true; }
            if (!acquired)
            {
                replay.Set();
                return;
            }
            try
            {
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                using (Reminder app = new Reminder(replay))
                    Application.Run(app);
            }
            finally
            {
                instance.ReleaseMutex();
            }
        }
    }

    private static void RenderPreview(string output)
    {
        using (Composer art = new Composer())
        using (Bitmap frame = new Bitmap(1120, 555, PixelFormat.Format32bppPArgb))
        {
            DrawFrame(art, frame, 3.77f, 5.40f);
            frame.Save(output, ImageFormat.Png);
        }
    }

    private static void RenderSequence(string folder)
    {
        Directory.CreateDirectory(folder);
        const int fps = 28;
        using (Composer art = new Composer())
        using (Bitmap frame = new Bitmap(840, 417, PixelFormat.Format32bppPArgb))
        {
            int count = (int)Math.Ceiling(Scene.PreviewSeconds * fps);
            for (int i = 0; i < count; i++)
            {
                DrawFrame(art, frame, i / (float)fps, 5.40f);
                string number = i.ToString("D4", CultureInfo.InvariantCulture);
                frame.Save(Path.Combine(folder, "frame-" + number + ".png"), ImageFormat.Png);
            }
        }
    }

    private static void DrawFrame(Composer art, Bitmap output, float time, float exitTime)
    {
        using (Graphics graphics = Graphics.FromImage(output))
        {
            graphics.ScaleTransform(output.Width / 1120f, output.Height / 555f);
            art.Render(graphics, new Scene(time, exitTime, 1120f, 555f, new PointF(684, 245)));
        }
    }
}

internal sealed class Reminder : ApplicationContext
{
    private const string StartupKey = @"Software\Microsoft\Windows\CurrentVersion\Run";
    private const string StartupEntry = "JustGoofDoomWaterReminder";
    private static readonly TimeSpan Interval = TimeSpan.FromHours(2);
    private readonly Overlay overlay = new Overlay();
    private readonly System.Windows.Forms.Timer timer = new System.Windows.Forms.Timer { Interval = 500 };
    private readonly NotifyIcon tray;
    private readonly Icon icon;
    private readonly ContextMenuStrip menu = new ContextMenuStrip();
    private readonly ToolStripMenuItem nextLabel = new ToolStripMenuItem { Enabled = false };
    private readonly ToolStripMenuItem startup = new ToolStripMenuItem("Start with Windows");
    private readonly EventWaitHandle replay;
    private DateTimeOffset next;

    public Reminder(EventWaitHandle replaySignal)
    {
        replay = replaySignal;
        icon = MakeIcon();
        menu.Items.Add(nextLabel);
        menu.Items.Add("Play reminder now", null, delegate { overlay.Remind(); });
        menu.Items.Add("Dismiss reminder", null, delegate { overlay.Dismiss(); });
        menu.Items.Add(new ToolStripSeparator());
        menu.Items.Add(startup);
        menu.Items.Add("Exit", null, delegate { ExitThread(); });
        menu.Opening += delegate
        {
            nextLabel.Text = "Next reminder at " + next.ToLocalTime().ToString("t");
            using (RegistryKey key = Registry.CurrentUser.OpenSubKey(StartupKey))
                startup.Checked = key != null && String.Equals(key.GetValue(StartupEntry) as string, Command,
                    StringComparison.OrdinalIgnoreCase);
        };
        startup.Click += delegate { SetStartup(!startup.Checked); };
        tray = new NotifyIcon { Text = Program.AppTitle, Icon = icon, ContextMenuStrip = menu, Visible = true };
        tray.DoubleClick += delegate { overlay.Remind(); };
        timer.Tick += delegate { CheckSchedule(); };
        ShowScheduled(DateTimeOffset.UtcNow);
        timer.Start();
    }

    private static string Command { get { return "\"" + Application.ExecutablePath + "\""; } }

    private void SetStartup(bool enabled)
    {
        try
        {
            using (RegistryKey key = Registry.CurrentUser.CreateSubKey(StartupKey))
            {
                if (enabled) key.SetValue(StartupEntry, Command);
                else key.DeleteValue(StartupEntry, false);
            }
        }
        catch (Exception error)
        {
            if (!(error is UnauthorizedAccessException || error is System.Security.SecurityException || error is IOException))
                throw;
            tray.ShowBalloonTip(3800, Program.AppTitle, "Windows couldn't save the startup preference.", ToolTipIcon.Warning);
        }
    }

    private void CheckSchedule()
    {
        DateTimeOffset now = DateTimeOffset.UtcNow;
        if (now >= next) ShowScheduled(now);
        else if (replay.WaitOne(0)) overlay.Remind();
    }

    private void ShowScheduled(DateTimeOffset now)
    {
        next = now + Interval;
        overlay.Remind();
    }

    private static Icon MakeIcon()
    {
        using (Bitmap stamp = new Bitmap(32, 32, PixelFormat.Format32bppArgb))
        using (Graphics g = Graphics.FromImage(stamp))
        using (SolidBrush forest = new SolidBrush(Color.FromArgb(24, 71, 44)))
        using (SolidBrush green = new SolidBrush(Color.FromArgb(128, 252, 113)))
        using (SolidBrush pale = new SolidBrush(Color.FromArgb(217, 232, 225)))
        using (SolidBrush black = new SolidBrush(Color.FromArgb(19, 24, 22)))
        {
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.FillEllipse(forest, 1, 0, 30, 32);
            Point[] hood = { new Point(16,1), new Point(27,12), new Point(29,27), new Point(16,31), new Point(3,27), new Point(5,12) };
            Point[] mask = { new Point(9,11), new Point(16,6), new Point(23,11), new Point(24,22), new Point(20,27),
                new Point(12,27), new Point(8,22) };
            g.FillPolygon(green, hood);
            g.FillPolygon(black, mask);
            g.FillPolygon(pale, new[] { new Point(10,12), new Point(16,8), new Point(22,12), new Point(21,21),
                new Point(18,25), new Point(14,25), new Point(11,21) });
            g.FillRectangle(black, 11, 14, 10, 4);
            g.FillRectangle(green, 12, 15, 3, 1.5f);
            g.FillRectangle(green, 17, 15, 3, 1.5f);
            g.FillRectangle(black, 14, 20, 4, 3);
            IntPtr handle = stamp.GetHicon();
            try { return (Icon)Icon.FromHandle(handle).Clone(); }
            finally { DestroyIcon(handle); }
        }
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing)
        {
            timer.Dispose();
            tray.Visible = false;
            tray.Dispose();
            menu.Dispose();
            icon.Dispose();
            overlay.Dispose();
        }
        base.Dispose(disposing);
    }

    [DllImport("user32.dll")]
    private static extern bool DestroyIcon(IntPtr icon);
}
