using System;

namespace SuikaDelivery.Core
{
    /// <summary>
    /// Tiện ích thuần C# tính chỉ số frame cho hoạt ảnh boiling-line (dễ unit test không cần UnityEngine).
    /// </summary>
    public static class DoodleFrameMath
    {
        public static int ComputeFrameIndex(int startOffset, float elapsedSeconds, float fps, int frameCount)
        {
            if (frameCount <= 0)
            {
                return -1;
            }

            if (frameCount == 1 || fps <= 0f || elapsedSeconds <= 0f)
            {
                return PositiveMod(startOffset, frameCount);
            }

            int advance = (int)Math.Floor(elapsedSeconds * fps);
            return PositiveMod(startOffset + advance, frameCount);
        }

        private static int PositiveMod(int value, int modulo)
        {
            int r = value % modulo;
            return r < 0 ? r + modulo : r;
        }
    }
}
