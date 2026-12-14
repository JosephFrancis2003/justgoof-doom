using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;

internal sealed class Composer : IDisposable
{
    private static readonly Bitmap Radiance = MakeRadiance();
    private static readonly Color Ink = Color.FromArgb(10, 18, 15);
    private static readonly Color Viridian = Color.FromArgb(45, 255, 116);
    private static readonly Color Acid = Color.FromArgb(174, 247, 86);
    private static readonly Color Filament = Color.FromArgb(239, 255, 214);
    private static readonly Color Newsprint = Color.FromArgb(255, 244, 206);
    private static readonly Color Jade = Color.FromArgb(29, 161, 87);
    private readonly Actor actor = new Actor();
    private readonly GraphicsPath drink = Lettering("DRINK WATER", new RectangleF(-173, -61, 346, 42));
    private readonly GraphicsPath son = Lettering("SON", new RectangleF(-108, -7, 216, 73));
    private readonly GraphicsPath panel = Polygon(
        -219,-2, -265,-12, -223,-57, -169,-54, -174,-87, -105,-75, -74,-104,
        -40,-86, 18,-101, 57,-82, 110,-103, 132,-75, 188,-87, 175,-60,
        228,-60, 205,-28, 260,-20, 221,4, 292,24, 206,33, 229,61,
        170,54, 183,84, 124,78, 104,105, 53,89, 7,108, -22,89, -85,105,
        -82,79, -155,90, -139,63, -205,68, -178,41, -235,30, -199,14);

    public void Render(Graphics g, Scene shot)
    {
        g.Clear(Color.Transparent);
        g.SmoothingMode = SmoothingMode.AntiAlias;
        g.PixelOffsetMode = PixelOffsetMode.HighQuality;
        // Read the atlas cell as a single silhouette.
        g.InterpolationMode = InterpolationMode.HighQualityBilinear;

        Glow(g, new PointF(shot.X + 6f * shot.Scale, shot.Floor + 2), 93f * shot.Scale,
            15f * shot.Scale, Color.FromArgb(8, 15, 13), .53f);
        Actor.Anchors anchors = actor.Draw(g, shot);
        if (shot.Plant > .015f)
            DrawFootfalls(g, shot, anchors);

        if (shot.Charge > .002f)
            DrawCharge(g, anchors.Hand, shot);

        float titleScale = Math.Min(1f, shot.Scale) * (shot.Centre.X < 230 ? .86f : 1f);
        PointF impact = new PointF(shot.Centre.X, shot.Centre.Y + 8f * shot.Scale);
        if (shot.Bolt > .005f)
            DrawStrike(g, shot, anchors, new PointF(impact.X - 195f * titleScale, impact.Y + 8f));

        if (shot.Text > .002f)
            DrawTypography(g, shot, impact, titleScale);
    }

    private static void DrawFootfalls(Graphics g, Scene shot, Actor.Anchors anchors)
    {
        PointF foot = anchors.LeftBoot;
        if (shot.Time >= Scene.FootPlants[1] && shot.Time < Scene.FootPlants[2])
            foot = anchors.RightBoot;
        float fade = shot.Plant * .54f;
        Glow(g, foot, 52 * shot.Scale, 8 * shot.Scale, Color.FromArgb(148, 175, 151), fade * .55f);
        for (int i = 0; i < 7; i++)
        {
            float x = foot.X + (i % 2 == 0 ? -1 : 1) * (6 + i * 4) * (1f + 1f - shot.Plant) * shot.Scale;
            float y = foot.Y - (i * 4 % 9) * (1f - shot.Plant) * shot.Scale;
            using (SolidBrush brush = new SolidBrush(Fade(Color.FromArgb(187, 204, 169), fade * (.35f + i * .025f))))
                g.FillEllipse(brush, x, y, 2.6f * shot.Scale, 1.2f * shot.Scale);
        }
    }

    private static void DrawCharge(Graphics g, PointF hand, Scene shot)
    {
        float charge = shot.Charge;
        float radius = (6 + charge * 17f) * shot.Scale;
        Glow(g, hand, radius * 1.6f, radius * 1.23f, Viridian, .26f * charge);
        for (int i = 0; i < 4; i++)
        {
            float angle = shot.Time * (6f - i * .58f) + i * 1.62f;
            PointF outer = Offset(hand, angle, radius * (1.3f + i * .22f));
            PointF inner = Offset(hand, angle - 1.4f, radius * (.28f + i * .10f));
            PointF[] small = Arc(inner, outer, 8, 3.6f * shot.Scale, shot.Time * 24f, i * 9);
            Stroke(g, small, 2.8f * shot.Scale, Fade(Viridian, charge * .46f));
            Stroke(g, small, .78f * shot.Scale, Fade(Filament, charge));
        }
        Sparks(g, hand, shot.Time, radius * 1.8f, charge * .85f, 13, false);
    }

    private static void DrawStrike(Graphics g, Scene shot, Actor.Anchors anchors, PointF impact)
    {
        float life = shot.Time - Scene.Strike;
        float growth = Scene.Unit(life / .112f);
        growth = 1f - (1f - growth) * (1f - growth);
        float fade = shot.Bolt;
        float s = shot.Scale;
        PointF target = SceneMix(anchors.Hand, impact, growth);
        float pulse = .30f + .70f * Scene.Unit(
            (float)Math.Exp(-Math.Pow((life-.12f)/.082f,2)) +
            .52f * (float)Math.Exp(-Math.Pow((life-.32f)/.045f,2)));
        PointF[] core = Channel(anchors.Hand, target, growth * 43f * s, 42, life * 21f);
        Stroke(g, core, 25f * s, Fade(Viridian, fade * pulse * .095f));
        Stroke(g, core, 11f * s, Fade(Viridian, fade * pulse * .30f));
        Stroke(g, core, 4.8f * s, Fade(Viridian, fade * (.29f + .61f * pulse)));
        Stroke(g, core, 1.3f * s, Fade(Filament, fade * (.47f + .53f * pulse)));
        Stroke(g, core, .69f * s, Fade(Color.White, fade * pulse));
        for (int i = 0; i < 2; i++)
        {
            float shift = i == 0 ? -25f * s : 29f * s;
            PointF middle = new PointF(core[17+i*8].X, core[17+i*8].Y + shift * growth);
            PointF[] outgoing = Channel(anchors.Hand, middle, 20f*s*growth, 19, life*15f+11f*i);
            PointF[] returning = Channel(middle, target, 17f*s*growth, 19, life*17f+27f*i);
            Stroke(g,outgoing,1.26f*s,Fade(Viridian,fade*pulse*.62f));
            Stroke(g,returning,1.18f*s,Fade(Acid,fade*pulse*.69f));
        }

        for (int i = 0; i < 8; i++)
        {
            int join = 3 + i * 5;
            int direction = i % 2 == 0 ? -1 : 1;
            PointF end = new PointF(core[join].X + (14 + i % 4 * 18) * growth * s,
                core[join].Y + direction * (15 + 66f * Hash(i*21 + 19)) * growth * s);
            PointF[] branch = Channel(core[join], end, 12f * s * growth, 12, life * 11f + i * 13f);
            Stroke(g, branch, 4.0f * s, Fade(Viridian, fade * pulse * .21f));
            for (int part = 1; part < branch.Length; part++)
            {
                float taper = 1f - (part - 1f) / branch.Length;
                using (Pen hair = new Pen(Fade(part < 5 ? Filament : Viridian, fade * (.37f + .63f * pulse) * taper), Math.Max(.47f, taper * 1.3f) * s))
                    g.DrawLine(hair, branch[part - 1], branch[part]);
            }
            for (int forkIndex = 4; forkIndex < 12; forkIndex += 5)
            {
                float sign = forkIndex == 4 ? -direction : direction;
                PointF from = branch[forkIndex];
                PointF fork = new PointF(from.X + (7 + forkIndex * 2) * s * growth, from.Y + 15f * s * sign * growth);
                Stroke(g, Arc(from, fork, 6, 4f * s, life * 10f, i + 52 + forkIndex), .67f*s, Fade(Acid, fade * pulse * .73f));
            }
        }

        if (growth > .55f)
        {
            float shock = Math.Min(1f, life / .68f);
            Glow(g, impact, (35 + shock * 89f) * s, (22 + shock * 57f) * s, Viridian, .22f * fade);
            Sparks(g, impact, life, (21 + Math.Min(life * 194f, 122f)) * s, fade, 37, true);
        }
        float flash = fade * (float)Math.Exp(-Math.Pow((life-.092f)/.073f,2));
        Glow(g, anchors.Hand, 66 * s, 35 * s, Viridian, fade * .12f + flash * .65f);
        Glow(g, anchors.Hand, 26 * s, 15 * s, Filament, fade * .11f + flash * .92f);
        Sparks(g, anchors.Hand, life, (22f + life * 79f) * s, flash, 25, true);
    }

    private static PointF[] Channel(PointF start, PointF end, float spread, int steps, float time)
    {
        PointF[] result = new PointF[steps + 1];
        float dx = end.X - start.X, dy = end.Y - start.Y;
        float length = Math.Max(1, (float)Math.Sqrt(dx*dx + dy*dy));
        for (int i = 0; i <= steps; i++)
        {
            float t = i / (float)steps;
            float contour = Wave(t * 11.1f + time * .5f) * .45f + Wave(t * 24.2f - time * .61f) * .19f;
            float fracture = (Hash(i * 71 + steps * 11) - .5f) * .62f + Wave(i * 2.19f + time * 1.97f) * .18f;
            float envelope = (float)Math.Sin(t * Math.PI);
            float offset = (contour + fracture) * spread * envelope;
            result[i] = new PointF(start.X + dx*t - dy/length*offset, start.Y + dy*t + dx/length*offset);
        }
        return result;
    }

    private void DrawTypography(Graphics g, Scene shot, PointF impact, float size)
    {
        float reveal = shot.Text;
        float opacity = Scene.Smooth(Scene.Unit(reveal * 2.75f));
        float sweep = Scene.Smooth(Scene.Unit(reveal * 1.18f));
        float edge = Scene.Mix(-235f, 315f, sweep);
        float settle = size * (.96f + .04f * sweep);
        GraphicsState all = g.Save();
        g.TranslateTransform(impact.X, impact.Y);
        g.RotateTransform(-4.8f);
        g.ScaleTransform(settle, settle);
        GraphicsState mask = g.Save();
        g.SetClip(new RectangleF(-303, -158, edge + 303, 322), CombineMode.Intersect);
        DrawPanel(g, opacity);
        DrawLetterLine(g, drink, opacity, false, Scene.Smooth(Scene.Unit(reveal * 1.26f)));
        DrawLetterLine(g, son, opacity, true, Scene.Smooth(Scene.Unit((reveal - .17f) * 1.25f)));
        g.Restore(mask);
        if (sweep < 1f)
        {
            float current = (float)Math.Sin(sweep * Math.PI) * opacity;
            PointF[] imprint = Arc(new PointF(edge - 7, -107), new PointF(edge + 1, 98), 16, 11, shot.Time * 24, 81);
            using (Pen trim = new Pen(Fade(Viridian, current), 3.5f))
            {
                GraphicsState trace = g.Save();
                g.SetClip(new RectangleF(edge - 11f, -133, 66f, 270), CombineMode.Intersect);
                g.DrawPath(trim, panel);
                g.Restore(trace);
            }
            Stroke(g, imprint, 4f, Fade(Viridian, current * .59f));
            Stroke(g, imprint, 1.15f, Fade(Filament, current));
            Sparks(g, new PointF(edge, 3), shot.Time, 87, current * .74f, 15, true);
        }

        for (int i = 0; i < 11; i++)
        {
            int side = i < 4 ? -1 : 1;
            float x = side * (223f + (i * 11 % 55));
            float y = i * 35 % 158 - 89f;
            float blink = .72f + .28f * (float)Math.Sin(shot.Time * 2.4f + i * 2.6f);
            using (SolidBrush accent = new SolidBrush(Fade(i % 2 == 0 ? Acid : Viridian, blink * opacity * .83f)))
            {
                g.FillPolygon(accent, new[]
                {
                    new PointF(x, y), new PointF(x + side * (12 + i % 4 * 5), y - 8),
                    new PointF(x + side * 9, y), new PointF(x + side * 22, y + 3),
                    new PointF(x + side * 3, y + 4)
                });
            }
        }
        g.Restore(all);
    }

    private static void DrawLetterLine(Graphics g, GraphicsPath path, float opacity, bool green, float progress)
    {
        if (progress <= 0f) return;
        GraphicsState state = g.Save();
        RectangleF bounds = path.GetBounds();
        float stop = bounds.Left - 8f + (bounds.Width + 24f) * progress;
        g.SetClip(new RectangleF(bounds.Left - 10, bounds.Top - 13, stop - bounds.Left + 13, bounds.Height + 26), CombineMode.Intersect);
        DrawLettering(g, path, opacity, green);
        if (progress < 1f)
        {
            using (Pen current = new Pen(Fade(Filament, opacity * .88f), 2.55f))
            {
                g.SetClip(new RectangleF(stop-18f,bounds.Top-8,23f,bounds.Height+16f),CombineMode.Intersect);
                g.DrawPath(current,path);
            }
        }
        g.Restore(state);
    }

    private void DrawPanel(Graphics g, float opacity)
    {
        using (SolidBrush black = new SolidBrush(Fade(Ink, opacity)))
        using (SolidBrush paper = new SolidBrush(Fade(Newsprint, opacity)))
        using (SolidBrush offset = new SolidBrush(Fade(Jade, opacity)))
        using (SolidBrush dot = new SolidBrush(Fade(Jade, opacity * .44f)))
        using (Pen border = new Pen(Fade(Ink, opacity), 5f))
        {
            border.LineJoin = LineJoin.Round;
            GraphicsState shadow = g.Save();
            g.TranslateTransform(9f, 11f);
            g.FillPath(black, panel);
            g.DrawPath(border, panel);
            g.TranslateTransform(-16f, -15f);
            g.FillPath(offset, panel);
            g.DrawPath(border, panel);
            g.Restore(shadow);

            g.FillPath(paper, panel);
            GraphicsState clip = g.Save();
            g.SetClip(panel);
            for (int row = 0; row < 13; row++)
            {
                for (int col = 0; col < 61; col++)
                {
                    float x = (col - 26) * 8.2f + row % 2 * 4.1f;
                    float y = 95 - row * 6.1f;
                    float dotSize = 2.92f - row * .20f - Math.Max(0, 1f - Math.Abs(x / 230)) * row * .092f;
                    if (dotSize > .45f) g.FillEllipse(dot, x, y, dotSize, dotSize);
                }
            }
            g.Restore(clip);
            g.DrawPath(border, panel);
        }
    }

    private static void DrawLettering(Graphics g, GraphicsPath path, float opacity, bool green)
    {
        using (SolidBrush black = new SolidBrush(Fade(Ink, opacity)))
        using (SolidBrush printing = new SolidBrush(Fade(green ? Acid : Jade, opacity)))
        using (Pen edge = new Pen(Fade(Ink, opacity), 4.8f))
        {
            edge.LineJoin = LineJoin.Round;
            GraphicsState shadow = g.Save();
            g.TranslateTransform(green ? 5.3f : 3.5f, green ? 5.4f : 2.7f);
            g.FillPath(green ? black : printing, path);
            if (green) g.DrawPath(edge, path);
            g.Restore(shadow);
            g.FillPath(green ? printing : black, path);
            if (green) g.DrawPath(edge, path);
        }
        if (!green) return;
        RectangleF bounds = path.GetBounds();
        GraphicsState texture = g.Save();
        g.SetClip(path, CombineMode.Intersect);
        using (SolidBrush dot = new SolidBrush(Fade(Ink, opacity * .33f)))
        {
            for (int row = 0; row < 6; row++)
            {
                float y = bounds.Bottom - row * 4.8f - 1.8f;
                float radius = 1.75f - row * .24f;
                for (float x = bounds.Left + row % 2 * 3.1f; x < bounds.Right; x += 6.2f)
                    g.FillEllipse(dot, x, y, radius * 2f, radius * 2f);
            }
        }
        g.Restore(texture);
    }

    private static GraphicsPath Polygon(params float[] points)
    {
        PointF[] corners = new PointF[points.Length / 2];
        for (int i = 0; i < corners.Length; i++) corners[i] = new PointF(points[2*i],points[2*i+1]);
        GraphicsPath result = new GraphicsPath();
        result.AddPolygon(corners);
        return result;
    }

    private static GraphicsPath Lettering(string text, RectangleF bounds)
    {
        GraphicsPath letters = new GraphicsPath();
        using (FontFamily family = new FontFamily("Impact"))
        using (Matrix lean = new Matrix(1, 0, -.18f, 1, 0, 0))
        using (Matrix fit = new Matrix())
        {
            letters.AddString(text, family, (int)FontStyle.Regular, 120, Point.Empty, StringFormat.GenericTypographic);
            letters.Transform(lean);
            RectangleF from = letters.GetBounds();
            fit.Translate(bounds.X, bounds.Y);
            fit.Scale(bounds.Width / from.Width, bounds.Height / from.Height);
            fit.Translate(-from.X, -from.Y);
            letters.Transform(fit);
        }
        return letters;
    }

    private static void Glow(Graphics g, PointF center, float rx, float ry, Color color, float opacity)
    {
        if (opacity < .008f || rx <= 0 || ry <= 0) return;
        using (ImageAttributes attributes = new ImageAttributes())
        {
            ColorMatrix matrix = new ColorMatrix();
            matrix.Matrix00 = color.R / 255f;
            matrix.Matrix11 = color.G / 255f;
            matrix.Matrix22 = color.B / 255f;
            matrix.Matrix33 = Scene.Unit(opacity);
            attributes.SetColorMatrix(matrix);
            Rectangle rect = Rectangle.Round(new RectangleF(center.X-rx,center.Y-ry,2f*rx,2f*ry));
            g.DrawImage(Radiance,rect,0,0,Radiance.Width,Radiance.Height,GraphicsUnit.Pixel,attributes);
        }
    }

    private static Bitmap MakeRadiance()
    {
        const int size = 81;
        Bitmap map = new Bitmap(size,size,PixelFormat.Format32bppArgb);
        for (int y=0;y<size;y++)
        {
            for (int x=0;x<size;x++)
            {
                float nx = (x - 40f) / 40f, ny = (y - 40f) / 40f;
                float radius = nx*nx + ny*ny;
                int a = (int)(255f * Math.Exp(-4.95f * radius) * Math.Max(0f,1f - radius));
                map.SetPixel(x,y,Color.FromArgb(a,255,255,255));
            }
        }
        return map;
    }

    private static void Sparks(Graphics g, PointF origin, float time, float radius, float fade, int count, bool rays)
    {
        using (Pen stroke = new Pen(Viridian, 1f))
        using (SolidBrush head = new SolidBrush(Filament))
        {
            for (int i = 0; i < count; i++)
            {
                float angle = (float)(i * 2.39996f + Wave(i * 19.47f)) + time * (rays ? .081f : .74f);
                float distance = radius * (.33f + .64f * Hash(i * 719 + 81));
                float brightness = fade * (.15f + .85f * Hash(i * 17 + 122));
                PointF p = Offset(origin, angle, distance);
                float tailLength = rays ? 3f + 34f * Hash(i * 97 + 191) : 1.4f + 5f * Hash(i * 97 + 191);
                PointF tail = Offset(p, angle + 3.14159f, tailLength * Math.Min(fade * 2f, 1f));
                stroke.Width = .61f + Hash(i * 23 + 99) * 1.37f;
                stroke.Color = Fade(i % 3 == 0 ? Acid : Viridian, brightness);
                head.Color = Fade(Filament, brightness * .86f);
                g.DrawLine(stroke, tail, p);
                g.FillEllipse(head, p.X - .8f, p.Y - .8f, 1.6f, 1.6f);
            }
        }
    }

    private static PointF[] Arc(PointF start, PointF end, int segments, float sharpness, float motion, int seed)
    {
        PointF[] points = new PointF[segments + 1];
        float dx = end.X - start.X, dy = end.Y - start.Y;
        float distance = Math.Max(1, (float)Math.Sqrt(dx * dx + dy * dy));
        for (int n = 0; n <= segments; n++)
        {
            float t = (float)n / segments;
            int beat = (int)motion;
            float mix = Scene.Smooth(Scene.Unit(motion - beat));
            float grain = Scene.Mix(Hash(n * 991 + seed + beat * 23), Hash(n * 991 + seed + (beat + 1) * 23), mix) - .5f;
            float underlying = Wave(n * .451f + motion + seed) * .52f;
            float f = n == 0 || n == segments ? 0f :
                (float)Math.Sin(Math.PI * t) * sharpness * (underlying + grain * 1.83f);
            points[n] = new PointF(start.X + dx * t - dy / distance * f,
                start.Y + dy * t + dx / distance * f);
        }
        return points;
    }

    private static void Stroke(Graphics graphics, PointF[] points, float width, Color color)
    {
        if (color.A == 0) return;
        using (Pen pen = new Pen(color, width))
        {
            pen.LineJoin = LineJoin.Round;
            pen.StartCap = pen.EndCap = LineCap.Round;
            graphics.DrawLines(pen, points);
        }
    }

    private static Color Fade(Color color, float opacity)
    {
        return Color.FromArgb((int)(255f * Scene.Unit(opacity)), color);
    }

    private static PointF Offset(PointF from, float angle, float distance)
    {
        return new PointF(from.X + distance * (float)Math.Cos(angle), from.Y + distance * (float)Math.Sin(angle));
    }

    private static PointF SceneMix(PointF a, PointF b, float t)
    {
        return new PointF(Scene.Mix(a.X,b.X,t), Scene.Mix(a.Y,b.Y,t));
    }

    private static float Wave(float phase) { return (float)Math.Sin(phase); }
    private static float Hash(int seed)
    {
        uint bits = unchecked((uint)seed * 747796405u + 2891336453u);
        bits = unchecked(((bits >> (int)((bits >> 28) + 4)) ^ bits) * 277803737u);
        return ((bits >> 22) ^ bits) / (float)UInt32.MaxValue;
    }

    public void Dispose()
    {
        actor.Dispose();
        drink.Dispose();
        son.Dispose();
        panel.Dispose();
    }
}
