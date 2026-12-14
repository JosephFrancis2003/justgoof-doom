using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Globalization;
using System.IO;
using System.Reflection;

internal sealed class Actor : IDisposable
{
    private const int Size = 440;
    private const int Columns = 13;
    private const int WalkFrames = 48;
    private const int CastFrames = 18;
    private const int SettleFrames = 12;
    private const int BreezeFrames = 39;
    private const int RecoilFrames = 13;
    private readonly Bitmap atlas;
    private readonly Anchors[] marks = new Anchors[WalkFrames + CastFrames + SettleFrames + BreezeFrames + RecoilFrames];

    internal struct Anchors
    {
        public PointF Floor, Hand, Eye, LeftBoot, RightBoot;
    }

    public Actor()
    {
        Assembly app = Assembly.GetExecutingAssembly();
        using (Stream stream = app.GetManifestResourceStream("Doom.Atlas"))
        using (Image image = Image.FromStream(stream))
            atlas = new Bitmap(image);
        using (Stream stream = app.GetManifestResourceStream("Doom.Frames"))
        using (StreamReader reader = new StreamReader(stream))
        {
            for (int i = 0; i < marks.Length; i++)
            {
                string[] coordinates = reader.ReadLine().Split(',');
                marks[i] = new Anchors
                {
                    Floor = Parse(coordinates, 0),
                    Hand = Parse(coordinates, 2),
                    Eye = Parse(coordinates, 4),
                    LeftBoot = Parse(coordinates, 6),
                    RightBoot = Parse(coordinates, 8)
                };
            }
        }
    }

    public Anchors Draw(Graphics graphics, Scene scene)
    {
        int frame;
        if (scene.Time >= Scene.FootPlants[2] && scene.Time < Scene.Arrival)
        {
            float stop = (scene.Time - Scene.FootPlants[2]) / (Scene.Arrival - Scene.FootPlants[2]);
            frame = WalkFrames + CastFrames + (int)Math.Round(stop * (SettleFrames - 1));
        }
        else if (scene.Walking)
        {
            int step = (int)Math.Round(scene.Pose / 6f * WalkFrames);
            frame = ((step % WalkFrames) + WalkFrames) % WalkFrames;
        }
        else if (scene.Exit == 0f && scene.Time >= Scene.Strike && scene.Time < Scene.Strike + .39f)
        {
            float kick = Scene.Unit((scene.Time - Scene.Strike) / .39f);
            frame = WalkFrames + CastFrames + SettleFrames + BreezeFrames + (int)Math.Round(kick * (RecoilFrames - 1));
        }
        else if (scene.Time > Scene.Strike + 1.36f && scene.Arm < .01f)
        {
            int drift = (int)((scene.Time - Scene.Strike - 1.36f) * (BreezeFrames * .60f));
            frame = WalkFrames + CastFrames + SettleFrames + drift % BreezeFrames;
        }
        else
        {
            frame = WalkFrames + (int)Math.Round(scene.Arm * (CastFrames - 1));
        }

        Anchors source = marks[frame];
        float stretch = scene.Walking ? 1f : 1f + .005f * (float)Math.Sin((scene.Time - Scene.Arrival) * 2.9f);
        float fx = scene.Facing * scene.ActorScale;
        float fy = scene.ActorScale * stretch;
        float cropX = (frame % Columns) * Size;
        float cropY = (frame / Columns) * Size;
        GraphicsState save = graphics.Save();
        graphics.TranslateTransform(scene.X, scene.Floor);
        graphics.ScaleTransform(fx, fy);
        graphics.TranslateTransform(-source.Floor.X, -source.Floor.Y);
        Rectangle destination = new Rectangle(0, 0, Size, Size);
        graphics.DrawImage(atlas, destination, cropX, cropY, Size, Size, GraphicsUnit.Pixel);
        float rootFlash = scene.Time >= Scene.Strike
            ? (float)Math.Exp(-(scene.Time - Scene.Strike) * 12f) * scene.Bolt
            : scene.Charge * .22f;
        if (rootFlash > .012f)
            Relight(graphics, destination, cropX, cropY, source.Hand, rootFlash);
        graphics.Restore(save);

        return new Anchors
        {
            Floor = new PointF(scene.X, scene.Floor),
            Hand = Transform(source.Hand, source.Floor, scene, stretch),
            Eye = Transform(source.Eye, source.Floor, scene, stretch),
            LeftBoot = Transform(source.LeftBoot, source.Floor, scene, stretch),
            RightBoot = Transform(source.RightBoot, source.Floor, scene, stretch)
        };
    }

    private void Relight(Graphics graphics, Rectangle destination, float cropX, float cropY, PointF hand, float amount)
    {
        using (ImageAttributes attributes = new ImageAttributes())
        {
            for (int band = 0; band < 3; band++)
            {
                float radius = 99f - 25f * band;
                ColorMatrix light = new ColorMatrix();
                light.Matrix00 = .79f;
                light.Matrix11 = 1.53f;
                light.Matrix22 = 1.27f;
                light.Matrix40 = .06f;
                light.Matrix41 = .24f;
                light.Matrix42 = .13f;
                light.Matrix33 = amount * (.14f + .064f * band);
                attributes.SetColorMatrix(light);
                GraphicsState clip = graphics.Save();
                using (GraphicsPath pool = new GraphicsPath())
                {
                    pool.AddEllipse(hand.X - radius, hand.Y - radius * .72f, radius * 2.18f, radius * 1.59f);
                    graphics.SetClip(pool, CombineMode.Intersect);
                }
                graphics.DrawImage(atlas,destination,cropX,cropY,Size,Size,GraphicsUnit.Pixel,attributes);
                graphics.Restore(clip);
            }
        }
    }

    private static PointF Transform(PointF point, PointF origin, Scene scene, float stretch)
    {
        return new PointF(scene.X + (point.X - origin.X) * scene.Facing * scene.ActorScale,
            scene.Floor + (point.Y - origin.Y) * scene.ActorScale * stretch);
    }

    private static PointF Parse(string[] cells, int offset)
    {
        return new PointF(float.Parse(cells[offset], CultureInfo.InvariantCulture),
            float.Parse(cells[offset + 1], CultureInfo.InvariantCulture));
    }

    public void Dispose()
    {
        atlas.Dispose();
    }
}
