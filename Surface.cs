using System;
using System.ComponentModel;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

internal sealed class Surface : IDisposable
{
    private IntPtr dc;
    private IntPtr buffer;
    private IntPtr selected;
    public Bitmap Image { get; private set; }

    public Surface(int width, int height)
    {
        dc = CreateCompatibleDC(IntPtr.Zero);
        if (dc == IntPtr.Zero)
            throw new Win32Exception();

        try
        {
            BitmapInfo info = new BitmapInfo();
            info.HeaderSize = 40;
            info.Width = width;
            info.Height = -height;
            info.Planes = 1;
            info.BitCount = 32;
            IntPtr pixels;
            buffer = CreateDIBSection(dc, ref info, 0, out pixels, IntPtr.Zero, 0);
            if (buffer == IntPtr.Zero)
                throw new Win32Exception();

            selected = SelectObject(dc, buffer);
            if (selected == IntPtr.Zero)
                throw new Win32Exception();

            Image = new Bitmap(width, height, width * 4, PixelFormat.Format32bppPArgb, pixels);
        }
        catch
        {
            Dispose();
            throw;
        }
    }

    public void Present(IntPtr window, Rectangle area)
    {
        Point destination = area.Location;
        Point source = Point.Empty;
        Size size = area.Size;
        Blend blend = new Blend { Alpha = 255, Format = 1 };
        if (!UpdateLayeredWindow(window, IntPtr.Zero, ref destination, ref size, dc, ref source, 0, ref blend, 2))
            throw new Win32Exception();
    }

    public void Dispose()
    {
        if (Image != null)
            Image.Dispose();
        if (selected != IntPtr.Zero)
            SelectObject(dc, selected);
        if (buffer != IntPtr.Zero)
            DeleteObject(buffer);
        if (dc != IntPtr.Zero)
            DeleteDC(dc);
        Image = null;
        selected = buffer = dc = IntPtr.Zero;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct BitmapInfo
    {
        public uint HeaderSize;
        public int Width;
        public int Height;
        public ushort Planes;
        public ushort BitCount;
        public uint Compression;
        public uint Size;
        public int PixelsPerMeterX;
        public int PixelsPerMeterY;
        public uint UsedColors;
        public uint ImportantColors;
    }

    [StructLayout(LayoutKind.Sequential, Pack = 1)]
    private struct Blend
    {
        public byte Operation;
        public byte Flags;
        public byte Alpha;
        public byte Format;
    }

    [DllImport("gdi32.dll", SetLastError = true)]
    private static extern IntPtr CreateCompatibleDC(IntPtr dc);

    [DllImport("gdi32.dll", SetLastError = true)]
    private static extern IntPtr CreateDIBSection(IntPtr dc, ref BitmapInfo bitmapInfo, uint usage,
        out IntPtr pixels, IntPtr section, uint offset);

    [DllImport("gdi32.dll", SetLastError = true)]
    private static extern IntPtr SelectObject(IntPtr dc, IntPtr item);

    [DllImport("gdi32.dll")]
    private static extern bool DeleteObject(IntPtr item);

    [DllImport("gdi32.dll")]
    private static extern bool DeleteDC(IntPtr dc);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern bool UpdateLayeredWindow(IntPtr window, IntPtr targetDc, ref Point destination,
        ref Size size, IntPtr sourceDc, ref Point source, int colorKey, ref Blend blend, uint flags);
}
