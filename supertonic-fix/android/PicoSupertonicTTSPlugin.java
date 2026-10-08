package com.yazaryadka.ai;

import android.media.AudioAttributes;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioTrack;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import com.yazaryadka.ai.supertonic.Helper;
import com.yazaryadka.ai.supertonic.Style;
import com.yazaryadka.ai.supertonic.TextToSpeech;
import com.yazaryadka.ai.supertonic.TTSResult;

import ai.onnxruntime.OrtEnvironment;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Arrays;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

@CapacitorPlugin(name = "PicoSupertonicTTS")
public class PicoSupertonicTTSPlugin extends Plugin {
    private static final String ASSET_DIR = "supertonic";
    private static final List<String> VOICES = Arrays.asList("F1", "F2", "F3", "F4", "F5");

    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private final AtomicBoolean stopped = new AtomicBoolean(false);
    private final Object lock = new Object();

    private volatile TextToSpeech tts;
    private volatile OrtEnvironment env;
    private volatile boolean ready = false;
    private final Style[] styles = new Style[VOICES.size()];
    private volatile AudioTrack audioTrack;

    private File copyAssetsToFiles() throws IOException {
        File root = new File(getContext().getFilesDir(), ASSET_DIR);
        File marker = new File(root, ".ready-supertonic3");
        if (marker.exists()) return root;

        if (!root.exists() && !root.mkdirs()) {
            throw new IOException("Cannot create " + root);
        }
        copyAssetTree(ASSET_DIR, root);
        if (!marker.createNewFile()) {
            throw new IOException("Cannot create " + marker);
        }
        return root;
    }

    private void copyAssetTree(String assetPath, File target) throws IOException {
        String[] children = getContext().getAssets().list(assetPath);
        if (children == null || children.length == 0) {
            File parent = target.getParentFile();
            if (parent != null && !parent.exists() && !parent.mkdirs()) {
                throw new IOException("Cannot create " + parent);
            }
            try (InputStream in = getContext().getAssets().open(assetPath);
                 FileOutputStream out = new FileOutputStream(target)) {
                byte[] buf = new byte[1024 * 1024];
                int n;
                while ((n = in.read(buf)) != -1) {
                    if (n > 0) out.write(buf, 0, n);
                }
            }
            return;
        }

        if (!target.exists() && !target.mkdirs()) {
            throw new IOException("Cannot create " + target);
        }

        for (String child : children) {
            copyAssetTree(assetPath + "/" + child, new File(target, child));
        }
    }

    private void ensureReady() throws Exception {
        if (ready) return;

        synchronized (lock) {
            if (ready) return;

            File root = copyAssetsToFiles();
            File onnx = new File(root, "onnx");
            File voiceDir = new File(root, "voice_styles");

            OrtEnvironment runtime = OrtEnvironment.getEnvironment();
            TextToSpeech engine = Helper.loadTextToSpeech(onnx.getAbsolutePath(), false, runtime);
            Style[] loaded = new Style[VOICES.size()];
            for (int i = 0; i < VOICES.size(); i++) {
                String voice = VOICES.get(i);
                loaded[i] = Helper.loadVoiceStyle(
                    java.util.Collections.singletonList(
                        new File(voiceDir, voice + ".json").getAbsolutePath()
                    ),
                    false,
                    runtime
                );
            }

            env = runtime;
            tts = engine;
            for (int i = 0; i < loaded.length; i++) styles[i] = loaded[i];
            ready = true;
        }
    }

    private int voiceIndex(String voice) {
        if (voice == null) return 0;
        for (int i = 0; i < VOICES.size(); i++) {
            if (VOICES.get(i).equalsIgnoreCase(voice)) return i;
        }
        return 0;
    }

    @PluginMethod
    public void getVoices(PluginCall call) {
        JSArray voices = new JSArray();
        for (String voice : VOICES) voices.put(voice);
        JSObject result = new JSObject();
        result.put("voices", voices);
        result.put("language", "ru");
        result.put("sampleRate", 44100);
        call.resolve(result);
    }

    @PluginMethod
    public void ready(PluginCall call) {
        executor.execute(() -> {
            try {
                ensureReady();
                JSObject result = new JSObject();
                result.put("ready", true);
                result.put("sampleRate", tts.sampleRate);
                call.resolve(result);
            } catch (Exception e) {
                call.reject("Supertonic 3 не загрузился", e);
            }
        });
    }

    @PluginMethod
    public void speak(PluginCall call) {
        final String text = call.getString("text", "");
        if (text == null || text.trim().isEmpty()) {
            call.resolve();
            return;
        }

        final String voice = call.getString("voice", "F1");
        final String lang = call.getString("lang", "ru");
        final Double rateValue = call.getDouble("rate");
        final float speed = (float) Math.max(0.75, Math.min(1.5, rateValue != null ? rateValue : 1.05));

        stopPlayback();
        stopped.set(false);

        executor.execute(() -> {
            AudioTrack playback = null;
            try {
                ensureReady();
                int idx = voiceIndex(voice);

                final TextToSpeech engine = tts;
                final Style style = styles[idx];
                final int sampleRate = engine.sampleRate;

                TTSResult result = engine.call(
                    text,
                    lang == null || lang.trim().isEmpty() ? "ru" : lang,
                    style,
                    5,
                    speed,
                    0.18f,
                    env
                );

                if (stopped.get()) {
                    call.resolve();
                    return;
                }

                float[] samples = result.wav;
                int minBuffer = AudioTrack.getMinBufferSize(
                    sampleRate,
                    AudioFormat.CHANNEL_OUT_MONO,
                    AudioFormat.ENCODING_PCM_16BIT
                );
                if (minBuffer <= 0) minBuffer = sampleRate / 2;

                playback = new AudioTrack(
                    new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_MEDIA)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                        .build(),
                    new AudioFormat.Builder()
                        .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                        .setSampleRate(sampleRate)
                        .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                        .build(),
                    Math.max(minBuffer * 4, 32768),
                    AudioTrack.MODE_STREAM,
                    AudioManager.AUDIO_SESSION_ID_GENERATE
                );

                audioTrack = playback;
                playback.play();

                short[] pcm = new short[Math.min(16384, samples.length)];
                int off = 0;
                while (off < samples.length && !stopped.get()) {
                    int count = Math.min(pcm.length, samples.length - off);
                    for (int i = 0; i < count; i++) {
                        float x = samples[off + i];
                        if (x > 1f) x = 1f;
                        else if (x < -1f) x = -1f;
                        pcm[i] = (short) (x * 32767f);
                    }
                    playback.write(pcm, 0, count);
                    off += count;
                }

                while (!stopped.get()
                    && playback.getPlayState() == AudioTrack.PLAYSTATE_PLAYING
                    && playback.getPlaybackHeadPosition() < samples.length) {
                    Thread.sleep(20L);
                }

                call.resolve();
            } catch (Exception e) {
                call.reject("Supertonic 3 не смог озвучить текст", e);
            } finally {
                if (playback != null) {
                    try {
                        if (playback.getPlayState() == AudioTrack.PLAYSTATE_PLAYING) playback.stop();
                    } catch (Throwable ignored) {}
                    playback.release();
                }
                if (audioTrack == playback) audioTrack = null;
            }
        });
    }

    @PluginMethod
    public void stop(PluginCall call) {
        stopPlayback();
        call.resolve();
    }

    private void stopPlayback() {
        stopped.set(true);
        AudioTrack track = audioTrack;
        if (track != null) {
            try { track.pause(); } catch (Throwable ignored) {}
            try { track.flush(); } catch (Throwable ignored) {}
        }
    }

    @Override
    protected void handleOnDestroy() {
        stopPlayback();
        executor.shutdownNow();

        Style[] loaded = styles.clone();
        for (Style style : loaded) {
            if (style != null) {
                try { style.close(); } catch (Throwable ignored) {}
            }
        }

        TextToSpeech engine = tts;
        if (engine != null) {
            try { engine.close(); } catch (Throwable ignored) {}
            tts = null;
        }
        ready = false;
        super.handleOnDestroy();
    }
}
