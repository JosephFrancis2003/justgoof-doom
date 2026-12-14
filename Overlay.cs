using System;
using System.Diagnostics;
using System.Drawing;
using System.Runtime.InteropServices;
using System.Windows.Forms;

internal sealed class Overlay : Form
{
    private readonly Composer art = new Composer();
    private readonly Timer frames = new Timer { Interval = 16 };
    private readonly Stopwatch clock = new Stopwatch();
    private Surface surface;
    private Rectangle area;
    private PointF centre;
    private float scale;
    private float exitTime;

    public Overlay()
    {
        Text = Program.AppTitle;
        FormBorderStyle = FormBorderStyle.None;
        StartPosition = FormStartPosition.Manual;
        ShowInTaskbar = false;
        TopMost = true;
        frames.Tick += delegate { Tick(); };
        MouseDown += delegate(object sender, MouseEventArgs e)
        {
            if (e.Button == MouseButtons.Right) Dismiss();
        };
    }

    protected override bool ShowWithoutActivation { get { return true; } }

    protected override CreateParams CreateParams
    {
        get
        {
            CreateParams parameters = base.CreateParams;
            parameters.ExStyle |= 0x00080000 | 0x08000000 | 0x00000080;
            return parameters;
        }
    }

    protected override void WndProc(ref Message message)
    {
        if (message.Msg == 0x0021)
        {
            message.Result = new IntPtr(3); // WM_MOUSEACTIVATE / MA_NOACTIVATE
            return;
        }
        base.WndProc(ref message);
    }

    public void Remind()
    {
        if (surface != null) return;

        Screen screen = Screen.PrimaryScreen;
        Rectangle bounds = screen.Bounds;
        scale = Math.Min(DisplayScale(bounds.Location), Math.Min(bounds.Width / 850f, bounds.Height / 620f));
        int centreX = bounds.Left + bounds.Width / 2;
        int centreY = bounds.Top + bounds.Height / 2;
        int left = bounds.Left;
        int right = Math.Min(bounds.Right, centreX + (int)Math.Ceiling(294f * scale));
        int bottom = Math.Min(bounds.Bottom, screen.WorkingArea.Bottom);
        int top = Math.Max(bounds.Top, Math.Min(centreY - (int)(177f * scale), bottom - (int)(540f * scale)));
        area = Rectangle.FromLTRB(left, top, right, bottom);
        centre = new PointF((centreX - left) / scale, (centreY - top) / scale);
        Bounds = area;
        surface = new Surface(area.Width, area.Height);
        exitTime = Scene.FullMessage + Scene.ReadSeconds;
        Draw(0f);
        Show();
        clock.Restart();
        frames.Interval = 16;
        frames.Start();
    }

    public void Dismiss()
    {
        if (surface == null) return;
        float time = (float)clock.Elapsed.TotalSeconds;
        if (time < Scene.Arrival)
        {
            Finish();
            return;
        }
        exitTime = Math.Min(exitTime, time);
        frames.Interval = 16;
    }

    private void Tick()
    {
        float time = (float)clock.Elapsed.TotalSeconds;
        if (time >= exitTime + Scene.ExitSeconds)
        {
            Finish();
            return;
        }
        // Idle breathing and the remaining embers don't need a full rate refresh.
        frames.Interval = time >= Scene.FullMessage + 1f && time < exitTime ? 32 : 16;
        Draw(time);
    }

    private void Draw(float time)
    {
        float width = area.Width / scale;
        float height = area.Height / scale;
        using (Graphics graphics = Graphics.FromImage(surface.Image))
        {
            graphics.ScaleTransform(scale, scale);
            art.Render(graphics, new Scene(time, exitTime, width, height, centre));
        }
        surface.Present(Handle, area);
    }

    private void Finish()
    {
        frames.Stop();
        clock.Reset();
        if (surface == null) return;
        Hide();
        surface.Dispose();
        surface = null;
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing)
        {
            Finish();
            frames.Dispose();
            art.Dispose();
        }
        base.Dispose(disposing);
    }

    private static float DisplayScale(Point point)
    {
        uint x, y;
        if (GetDpiForMonitor(MonitorFromPoint(point, 2), 0, out x, out y) == 0 && x > 0) return x / 96f;
        using (Graphics display = Graphics.FromHwnd(IntPtr.Zero)) return display.DpiX / 96f;
    }

    [DllImport("user32.dll")]
    private static extern IntPtr MonitorFromPoint(Point point, int flags);

    [DllImport("shcore.dll")]
    private static extern int GetDpiForMonitor(IntPtr monitor, int kind, out uint x, out uint y);
}
