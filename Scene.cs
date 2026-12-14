using System;
using System.Drawing;

internal struct Scene
{
    public const float Arrival = 2.32f;
    public const float Strike = 3.16f;
    public const float FullMessage = 3.76f;
    public const float ReadSeconds = 20f;
    public const float ExitSeconds = 2.12f;
    public const float PreviewSeconds = 7.8f;
    public static readonly float[] FootPlants = { 0.49f, 1.21f, 1.94f };

    public readonly float Time, Exit, X, Floor, Scale, ActorScale, Facing, Plant, Pose, Arm, Charge, Bolt, Text;
    public readonly PointF Centre;

    public Scene(float time, float exitTime, float width, float height, PointF centre)
    {
        Time = time;
        Exit = Math.Max(0f, time - exitTime);
        Centre = centre;
        Floor = height - 36f;
        Scale = Math.Min(1f, Math.Min(width / 860f, height / 535f));
        ActorScale = Scale * 1.23f;
        float start = -86f * ActorScale;
        float stop = 170f * ActorScale;
        float approach = WalkProgress(time);
        Facing = Exit >= .42f ? 1f : -1f;
        float travel = Smooth(Unit((Exit - .34f) / (ExitSeconds - .34f)));
        X = Mix(Mix(start, stop, approach), start, travel);

        float firstStep = (time - FootPlants[0]) / .72f;
        Pose = Exit >= .42f ? (Exit - .42f) / .63f * 3f : firstStep * 3f;
        Plant = time < Arrival ? Impact(time) : 0f;
        Charge = Smooth(Unit((time - Arrival - .12f) / .64f))
            * (1f - Smooth(Unit((time - Strike + .06f) / .32f)))
            * (1f - Smooth(Unit(Exit / .18f)));
        Bolt = time < Strike ? 0f : (1f - Smooth(Unit((time - Strike) / .83f)))
            * (1f - Smooth(Unit(Exit / .22f)));
        Arm = Smooth(Unit((time - Arrival - .12f) / .68f))
            * (1f - Smooth(Unit((time - Strike - .24f) / 1.10f)))
            * (1f - Smooth(Unit(Exit / .23f)));
        Text = Unit((time - Strike - .14f) / (FullMessage - Strike - .14f))
            * (1f - Smooth(Unit(Exit / .42f)));
    }

    public bool Walking { get { return Time < Arrival || Exit >= .42f; } }

    public static float Unit(float value)
    {
        return Math.Max(0f, Math.Min(1f, value));
    }

    public static float Smooth(float value)
    {
        return value * value * (3f - 2f * value);
    }

    public static float Mix(float from, float to, float amount)
    {
        return from + (to - from) * amount;
    }

    private static float WalkProgress(float time)
    {
        if (time <= FootPlants[0])
            return .316f * Unit(time / FootPlants[0]);
        if (time <= FootPlants[1])
            return Mix(.316f, .618f, (time - FootPlants[0]) / (FootPlants[1] - FootPlants[0]));
        if (time <= FootPlants[2])
            return Mix(.618f, .92f, (time - FootPlants[1]) / (FootPlants[2] - FootPlants[1]));

        float settle = Unit((time - FootPlants[2]) / (Arrival - FootPlants[2]));
        return Mix(.92f, 1f, 1f - (1f - settle) * (1f - settle));
    }

    private static float Impact(float time)
    {
        foreach (float foot in FootPlants)
        {
            float since = time - foot;
            if (since >= 0 && since < .26f)
                return (float)Math.Exp(-since * 15f);
        }
        return 0f;
    }
}
