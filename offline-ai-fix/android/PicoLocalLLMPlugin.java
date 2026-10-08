package com.yazaryadka.ai;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.ai.edge.litertlm.Backend;
import com.google.ai.edge.litertlm.Contents;
import com.google.ai.edge.litertlm.ConversationConfig;
import com.google.ai.edge.litertlm.Engine;
import com.google.ai.edge.litertlm.EngineConfig;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "PicoLocalLLM")
public class PicoLocalLLMPlugin extends Plugin {
    private static final String MODEL_ASSET = "litertlm/Qwen3-0.6B_dynamic_wi4b32_afp32.litertlm";
    private static final String MODEL_NAME = "Qwen3-0.6B · LiteRT-LM · INT4";

    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private final Object lock = new Object();
    private volatile Engine engine;

    private File modelFile() throws IOException {
        File dir = new File(getContext().getFilesDir(), "litertlm");
        if (!dir.exists() && !dir.mkdirs()) {
            throw new IOException("Cannot create LiteRT-LM model directory");
        }

        File file = new File(dir, "Qwen3-0.6B_dynamic_wi4b32_afp32.litertlm");
        if (file.exists() && file.length() > 100_000_000L) return file;

        File tmp = new File(dir, file.getName() + ".part");
        try (InputStream in = getContext().getAssets().open(MODEL_ASSET);
             FileOutputStream out = new FileOutputStream(tmp)) {
            byte[] buf = new byte[1024 * 1024];
            int n;
            while ((n = in.read(buf)) != -1) {
                if (n > 0) out.write(buf, 0, n);
            }
            out.getFD().sync();
        }
        if (!tmp.renameTo(file)) {
            throw new IOException("Cannot finalize LiteRT-LM model");
        }
        return file;
    }

    private Engine ensureEngine() throws Exception {
        Engine current = engine;
        if (current != null) return current;

        synchronized (lock) {
            current = engine;
            if (current != null) return current;

            File model = modelFile();
            File cacheDir = new File(getContext().getCacheDir(), "litertlm-cache");
            if (!cacheDir.exists() && !cacheDir.mkdirs()) {
                throw new IOException("Cannot create LiteRT-LM cache");
            }

            EngineConfig config = new EngineConfig(
                model.getAbsolutePath(),
                new Backend.CPU(),
                cacheDir.getAbsolutePath()
            );

            current = new Engine(config);
            current.initialize();
            engine = current;
            return current;
        }
    }

    @PluginMethod
    public void ready(PluginCall call) {
        executor.execute(() -> {
            try {
                ensureEngine();
                JSObject result = new JSObject();
                result.put("ready", true);
                result.put("model", MODEL_NAME);
                call.resolve(result);
            } catch (Exception e) {
                call.reject("Офлайн ИИ LiteRT-LM не запустился", e);
            }
        });
    }

    @PluginMethod
    public void generate(PluginCall call) {
        final String prompt = call.getString("prompt", "");
        final String system = call.getString(
            "system",
            "Ты Пико — добрый и безопасный помощник ребёнка в приложении «Я-Зарядка AI». " +
            "Отвечай только по-русски и коротко. Помогай с зарядкой, привычками, учёбой и простыми бытовыми вопросами. " +
            "Не ставь диагнозы и не давай опасных медицинских советов. При боли, травме или плохом самочувствии советуй обратиться к взрослому."
        );

        if (prompt == null || prompt.trim().isEmpty()) {
            call.resolve(new JSObject().put("text", ""));
            return;
        }

        executor.execute(() -> {
            try {
                Engine local = ensureEngine();
                ConversationConfig config = new ConversationConfig(
                    Contents.of(system)
                );

                String answer;
                try (com.google.ai.edge.litertlm.Conversation conversation = local.createConversation(config)) {
                    answer = String.valueOf(conversation.sendMessage(prompt)).trim();
                }

                JSObject result = new JSObject();
                result.put("text", answer);
                result.put("model", MODEL_NAME);
                call.resolve(result);
            } catch (Exception e) {
                call.reject("Офлайн ИИ не смог ответить", e);
            }
        });
    }

    @PluginMethod
    public void stop(PluginCall call) {
        call.resolve();
    }

    @Override
    protected void handleOnDestroy() {
        executor.shutdownNow();
        Engine local = engine;
        engine = null;
        if (local != null) {
            try { local.close(); } catch (Throwable ignored) {}
        }
        super.handleOnDestroy();
    }
}
