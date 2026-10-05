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
import com.k2fsa.sherpa.onnx.GenerationConfig;
import com.k2fsa.sherpa.onnx.OfflineTts;
import com.k2fsa.sherpa.onnx.OfflineTtsConfig;
import com.k2fsa.sherpa.onnx.OfflineTtsModelConfig;
import com.k2fsa.sherpa.onnx.OfflineTtsVitsModelConfig;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicLong;

@CapacitorPlugin(name = "PicoLocalTTS")
public class PicoLocalTTSPlugin extends Plugin {
    private static final String ASSET_DIR = "vits-piper-ru_RU-irina-medium";

    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private final AtomicBoolean stopped = new AtomicBoolean(false);
    private final Object lock = new Object();

    private volatile AudioTrack audioTrack;
    private volatile OfflineTts tts;

    private File copyAssetsToFiles() throws IOException {
        File root = new File(getContext().getFilesDir(), "pico-tts/" + ASSET_DIR);
        File marker = new File(root, ".ready");
        if (marker.exists()) return root;

        File parent = root.getParentFile();
        if (parent != null && !parent.exists() && !parent.mkdirs()) {
            throw new IOException("Cannot create " + parent);
        }

        copyAssetTree(ASSET_DIR, root);
        if (!marker.createNewFile()) {
            throw new IOException("Cannot create marker");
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
                byte[] buf = new byte[64 * 1024];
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

    private OfflineTts getTts() throws IOException {
        OfflineTts current = tts;
        if (current != null) return current;

        synchronized (lock) {
            current = tts;
            if (current != null) return current;

            File root = copyAssetsToFiles();

            OfflineTtsVitsModelConfig vits = new OfflineTtsVitsModelConfig();
            vits.setModel(new File(root, "ru_RU-irina-medium.onnx").getAbsolutePath());
            vits.setTokens(new File(root, "tokens.txt").getAbsolutePath());
            vits.setDataDir(new File(root, "espeak-ng-data").getAbsolutePath());

            OfflineTtsModelConfig model = new OfflineTtsModelConfig();
            model.setVits(vits);
            model.setNumThreads(2);
            model.setDebug(false);
            model.setProvider("cpu");

            OfflineTtsConfig config = new OfflineTtsConfig();
            config.setModel(model);
            config.setMaxNumSentences(1);

            // null AssetManager selects sherpa-onnx's file-based native loader.
            current = new OfflineTts(null, config);
            tts = current;
            return current;
        }
    }

    @PluginMethod
    public void speak(PluginCall call) {
        final String text = call.getString("text", "");
        if (text == null || text.trim().isEmpty()) {
            call.resolve();
            return;
        }

        Double rateValue = call.getDouble("rate");
        double requestedRate = rateValue != null ? rateValue : 0.95;
        final float speed = (float) Math.max(0.5, Math.min(1.6, requestedRate / 0.95));

        stopPlayback();
        stopped.set(false);

        executor.execute(() -> {
            AudioTrack playback = null;
            try {
                OfflineTts engine = getTts();
                int sampleRate = engine.sampleRate();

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
                    Math.max(minBuffer * 4, 16384),
                    AudioTrack.MODE_STREAM,
                    AudioManager.AUDIO_SESSION_ID_GENERATE
                );

                audioTrack = playback;
                playback.play();

                final AudioTrack output = playback;
                final AtomicLong writtenSamples = new AtomicLong(0);

                GenerationConfig gen = new GenerationConfig();
                gen.setSid(0);
                gen.setSpeed(speed);
                gen.setSilenceScale(0.2f);

                engine.generateWithConfigAndCallback(
                    text,
                    gen,
                    samples -> {
                        if (stopped.get()) return 0;

                        short[] pcm = new short[samples.length];
                        for (int i = 0; i < samples.length; i++) {
                            float x = samples[i];
                            if (x > 1.0f) x = 1.0f;
                            else if (x < -1.0f) x = -1.0f;
                            pcm[i] = (short) (x * 32767.0f);
                        }

                        if (!stopped.get()) {
                            output.write(pcm, 0, pcm.length);
                            writtenSamples.addAndGet(pcm.length);
                        }
                        return stopped.get() ? 0 : 1;
                    }
                );

                while (!stopped.get()
                    && output.getPlayState() == AudioTrack.PLAYSTATE_PLAYING
                    && output.getPlaybackHeadPosition() < writtenSamples.get()) {
                    Thread.sleep(25);
                }

                call.resolve();
            } catch (Exception e) {
                call.reject("Встроенный голос Пико не запустился", e);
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

    @PluginMethod
    public void getSupportedLanguages(PluginCall call) {
        JSArray languages = new JSArray();
        languages.put("ru-RU");
        JSObject result = new JSObject();
        result.put("languages", languages);
        call.resolve(result);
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

        OfflineTts engine = tts;
        if (engine != null) {
            try { engine.release(); } catch (Throwable ignored) {}
            tts = null;
        }
        super.handleOnDestroy();
    }
}
