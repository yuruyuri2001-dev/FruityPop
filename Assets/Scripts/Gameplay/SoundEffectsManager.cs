using UnityEngine;

namespace SuikaDelivery.Gameplay
{
    /// <summary>
    /// Quản lý toàn bộ hiệu ứng âm thanh (SFX) với slot AudioClip tùy chỉnh
    /// và bộ tổng hợp procedural AudioClip.Create() trong RAM khi slot để trống
    /// (không ghi bất kỳ file âm thanh nào xuống ổ đĩa).
    /// </summary>
    public class SoundEffectsManager : MonoBehaviour
    {
        private const string MutePrefKey = "suika_rhythm_muted";
        private const int SampleRate = 22050;

        [Header("Audio Source")]
        [SerializeField] private AudioSource sfxSource;
        [SerializeField, Range(0f, 1f)] private float masterVolume = 0.75f;

        [Header("Optional Custom AudioClips (null -> Procedural Synth)")]
        [SerializeField] private AudioClip dropClip;
        [SerializeField] private AudioClip mergeClip;
        [SerializeField] private AudioClip countdownTickClip;
        [SerializeField] private AudioClip truckArriveClip;
        [SerializeField] private AudioClip goldShrinkClip;
        [SerializeField] private AudioClip inflatePenaltyClip;
        [SerializeField] private AudioClip shelfLiftClip;
        [SerializeField] private AudioClip floorDropClip;
        [SerializeField] private AudioClip jackpotClip;
        [SerializeField] private AudioClip clickClip;
        [SerializeField] private AudioClip loseClip;

        private AudioClip _procDrop;
        private AudioClip _procMerge;
        private AudioClip _procCountdownTick;
        private AudioClip _procTruckArrive;
        private AudioClip _procGoldShrink;
        private AudioClip _procInflatePenalty;
        private AudioClip _procShelfLift;
        private AudioClip _procFloorDrop;
        private AudioClip _procJackpot;
        private AudioClip _procClick;
        private AudioClip _procLose;

        public bool IsMuted { get; private set; }

        private void Awake()
        {
            if (sfxSource == null)
            {
                sfxSource = GetComponent<AudioSource>();
                if (sfxSource == null)
                {
                    sfxSource = gameObject.AddComponent<AudioSource>();
                }
            }

            sfxSource.playOnAwake = false;
            sfxSource.loop = false;
            sfxSource.spatialBlend = 0f;

            IsMuted = PlayerPrefs.GetInt(MutePrefKey, 0) == 1;
            BuildProceduralFallbacks();
        }

        public void SetMuted(bool muted)
        {
            IsMuted = muted;
            PlayerPrefs.SetInt(MutePrefKey, muted ? 1 : 0);
            PlayerPrefs.Save();
        }

        public void ToggleMute()
        {
            SetMuted(!IsMuted);
            if (!IsMuted)
            {
                PlayClick();
            }
        }

        public void PlayDrop()
        {
            PlayOneShot(dropClip != null ? dropClip : _procDrop, 0.7f, Random.Range(0.95f, 1.05f));
        }

        public void PlayMerge(int resultingTier = 2)
        {
            float pitch = Mathf.Clamp(0.88f + (resultingTier - 1) * 0.06f, 0.85f, 1.55f);
            PlayOneShot(mergeClip != null ? mergeClip : _procMerge, 0.85f, pitch);
        }

        public void PlayCountdownTick(int dropsLeft = 1)
        {
            float pitch = dropsLeft <= 1 ? 1.28f : (dropsLeft == 2 ? 1.12f : 1.0f);
            PlayOneShot(countdownTickClip != null ? countdownTickClip : _procCountdownTick, 0.65f, pitch);
        }

        public void PlayTruckArrive(int matchCount = 1)
        {
            float pitch = matchCount >= 3 ? 1.15f : (matchCount == 2 ? 1.04f : (matchCount == 1 ? 0.96f : 0.82f));
            PlayOneShot(truckArriveClip != null ? truckArriveClip : _procTruckArrive, 0.85f, pitch);
        }

        public void PlayGoldShrink()
        {
            PlayOneShot(goldShrinkClip != null ? goldShrinkClip : _procGoldShrink, 0.9f, 1.0f);
        }

        public void PlayGoldOrbSpawn()
        {
            PlayOneShot(goldShrinkClip != null ? goldShrinkClip : _procGoldShrink, 0.92f, 1.06f);
        }

        public void PlayGoldBurst()
        {
            PlayOneShot(jackpotClip != null ? jackpotClip : _procJackpot, 1.0f, 1.08f);
        }

        public void PlayBronzeDrop()
        {
            PlayOneShot(inflatePenaltyClip != null ? inflatePenaltyClip : _procInflatePenalty, 0.95f, 0.85f);
        }

        public void PlayInflatePenalty()
        {
            PlayOneShot(inflatePenaltyClip != null ? inflatePenaltyClip : _procInflatePenalty, 0.9f, 1.0f);
        }

        public void PlayShelfLift()
        {
            PlayOneShot(shelfLiftClip != null ? shelfLiftClip : _procShelfLift, 0.85f, 1.0f);
        }

        public void PlayFloorDrop()
        {
            PlayOneShot(floorDropClip != null ? floorDropClip : _procFloorDrop, 0.9f, 1.0f);
        }

        public void PlayJackpot()
        {
            PlayOneShot(jackpotClip != null ? jackpotClip : _procJackpot, 1.0f, 1.0f);
        }

        public void PlayClick()
        {
            PlayOneShot(clickClip != null ? clickClip : _procClick, 0.6f, Random.Range(0.97f, 1.03f));
        }

        public void PlayLose()
        {
            PlayOneShot(loseClip != null ? loseClip : _procLose, 0.95f, 1.0f);
        }

        private void PlayOneShot(AudioClip clip, float volumeScale, float pitch)
        {
            if (IsMuted || clip == null || sfxSource == null)
            {
                return;
            }

            sfxSource.pitch = pitch;
            sfxSource.PlayOneShot(clip, Mathf.Clamp01(masterVolume * volumeScale));
        }

        private void BuildProceduralFallbacks()
        {
            if (dropClip == null)
                _procDrop = CreateSweepClip("sfx_drop", 0.09f, 340f, 190f, 0.45f, Waveform.Sine);
            if (mergeClip == null)
                _procMerge = CreateSweepClip("sfx_merge", 0.14f, 420f, 760f, 0.55f, Waveform.Triangle);
            if (countdownTickClip == null)
                _procCountdownTick = CreateSweepClip("sfx_tick", 0.06f, 880f, 760f, 0.38f, Waveform.Sine);
            if (truckArriveClip == null)
                _procTruckArrive = CreateArpeggioClip("sfx_truck", new[] { 392f, 493.88f, 587.33f }, 0.075f, 0.50f, Waveform.Triangle);
            if (goldShrinkClip == null)
                _procGoldShrink = CreateArpeggioClip("sfx_gold_shrink", new[] { 587.33f, 739.99f, 880f, 1174.66f }, 0.065f, 0.50f, Waveform.Sine);
            if (inflatePenaltyClip == null)
                _procInflatePenalty = CreateSweepClip("sfx_inflate", 0.28f, 270f, 130f, 0.55f, Waveform.SawSoft);
            if (shelfLiftClip == null)
                _procShelfLift = CreateArpeggioClip("sfx_shelf_lift", new[] { 261.63f, 329.63f, 392f, 523.25f }, 0.07f, 0.48f, Waveform.Triangle);
            if (floorDropClip == null)
                _procFloorDrop = CreateSweepClip("sfx_floor_drop", 0.24f, 460f, 210f, 0.50f, Waveform.Triangle);
            if (jackpotClip == null)
                _procJackpot = CreateArpeggioClip("sfx_jackpot", new[] { 523.25f, 659.25f, 783.99f, 1046.5f, 1318.5f }, 0.08f, 0.55f, Waveform.Sine);
            if (clickClip == null)
                _procClick = CreateSweepClip("sfx_click", 0.045f, 720f, 540f, 0.35f, Waveform.Sine);
            if (loseClip == null)
                _procLose = CreateArpeggioClip("sfx_lose", new[] { 369.99f, 329.63f, 277.18f, 220f }, 0.12f, 0.52f, Waveform.SawSoft);
        }

        private enum Waveform { Sine, Triangle, SawSoft }

        private static AudioClip CreateSweepClip(string clipName, float duration, float startFreq, float endFreq, float amp, Waveform wave)
        {
            int samples = Mathf.Max(64, Mathf.RoundToInt(SampleRate * duration));
            float[] data = new float[samples];
            float phase = 0f;

            for (int i = 0; i < samples; i++)
            {
                float t = (float)i / samples;
                float freq = Mathf.Lerp(startFreq, endFreq, t);
                phase += (2f * Mathf.PI * freq) / SampleRate;
                float env = ComputeEnvelope(t, 0.06f, 0.35f);
                data[i] = SampleWave(phase, wave) * amp * env;
            }

            AudioClip clip = AudioClip.Create(clipName, samples, 1, SampleRate, false);
            clip.SetData(data, 0);
            return clip;
        }

        private static AudioClip CreateArpeggioClip(string clipName, float[] notes, float noteDuration, float amp, Waveform wave)
        {
            int perNote = Mathf.Max(64, Mathf.RoundToInt(SampleRate * noteDuration));
            int total = perNote * notes.Length;
            float[] data = new float[total];

            for (int n = 0; n < notes.Length; n++)
            {
                float freq = notes[n];
                float phase = 0f;
                int offset = n * perNote;
                for (int i = 0; i < perNote; i++)
                {
                    float t = (float)i / perNote;
                    phase += (2f * Mathf.PI * freq) / SampleRate;
                    float env = ComputeEnvelope(t, 0.08f, 0.40f);
                    data[offset + i] = SampleWave(phase, wave) * amp * env;
                }
            }

            AudioClip clip = AudioClip.Create(clipName, total, 1, SampleRate, false);
            clip.SetData(data, 0);
            return clip;
        }

        private static float ComputeEnvelope(float t, float attackFrac, float releaseStart)
        {
            if (t < attackFrac)
            {
                return t / Mathf.Max(0.001f, attackFrac);
            }

            if (t > releaseStart)
            {
                float rel = (t - releaseStart) / Mathf.Max(0.001f, 1f - releaseStart);
                return Mathf.Clamp01(1f - rel * rel);
            }

            return 1f;
        }

        private static float SampleWave(float phase, Waveform wave)
        {
            switch (wave)
            {
                case Waveform.Triangle:
                    return (2f / Mathf.PI) * Mathf.Asin(Mathf.Sin(phase));
                case Waveform.SawSoft:
                    return 0.65f * Mathf.Sin(phase) + 0.25f * Mathf.Sin(phase * 2f) + 0.10f * Mathf.Sin(phase * 3f);
                default:
                    return Mathf.Sin(phase);
            }
        }
    }
}
