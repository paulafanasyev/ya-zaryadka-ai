package com.yazaryadka.ai

import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.google.ai.edge.litertlm.Backend
import com.google.ai.edge.litertlm.Contents
import com.google.ai.edge.litertlm.ConversationConfig
import com.google.ai.edge.litertlm.Engine
import com.google.ai.edge.litertlm.EngineConfig
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.util.concurrent.Executors

@CapacitorPlugin(name = "PicoLocalLLM")
class PicoLocalLLMPlugin : Plugin() {
    companion object {
        private const val MODEL_ASSET = "litertlm/Qwen3-0.6B_dynamic_wi4b32_afp32.litertlm"
        private const val MODEL_NAME = "Qwen3-0.6B · LiteRT-LM · INT4"
        private const val DEFAULT_SYSTEM =
            "Ты Пико — добрый и безопасный помощник ребёнка в приложении «Я-Зарядка AI». " +
            "Отвечай только по-русски и коротко. Помогай с зарядкой, привычками, учёбой и простыми бытовыми вопросами. " +
            "Не ставь диагнозы и не давай опасных медицинских советов. При боли, травме или плохом самочувствии советуй обратиться к взрослому."
    }

    private val executor = Executors.newSingleThreadExecutor()
    private val lock = Any()
    @Volatile private var engine: Engine? = null

    private fun modelFile(): File {
        val dir = File(context.filesDir, "litertlm")
        if (!dir.exists() && !dir.mkdirs()) {
            throw IOException("Cannot create LiteRT-LM model directory")
        }

        val file = File(dir, "Qwen3-0.6B_dynamic_wi4b32_afp32.litertlm")
        if (file.exists() && file.length() > 100_000_000L) return file

        val tmp = File(dir, file.name + ".part")
        context.assets.open(MODEL_ASSET).use { input ->
            FileOutputStream(tmp).use { output ->
                val buffer = ByteArray(1024 * 1024)
                while (true) {
                    val n = input.read(buffer)
                    if (n < 0) break
                    if (n > 0) output.write(buffer, 0, n)
                }
                output.fd.sync()
            }
        }
        if (!tmp.renameTo(file)) throw IOException("Cannot finalize LiteRT-LM model")
        return file
    }

    private fun ensureEngine(): Engine {
        engine?.let { return it }
        synchronized(lock) {
            engine?.let { return it }

            val model = modelFile()
            val cacheDir = File(context.cacheDir, "litertlm-cache")
            if (!cacheDir.exists() && !cacheDir.mkdirs()) {
                throw IOException("Cannot create LiteRT-LM cache")
            }

            val config = EngineConfig(
                modelPath = model.absolutePath,
                backend = Backend.CPU(),
                cacheDir = cacheDir.absolutePath,
            )
            val created = Engine(config)
            created.initialize()
            engine = created
            return created
        }
    }

    @PluginMethod
    fun ready(call: PluginCall) {
        executor.execute {
            try {
                ensureEngine()
                call.resolve(JSObject().apply {
                    put("ready", true)
                    put("model", MODEL_NAME)
                })
            } catch (e: Exception) {
                call.reject("Офлайн ИИ LiteRT-LM не запустился", e)
            }
        }
    }

    @PluginMethod
    fun generate(call: PluginCall) {
        val prompt = call.getString("prompt", "").orEmpty()
        val system = call.getString("system", DEFAULT_SYSTEM).orEmpty()
        if (prompt.isBlank()) {
            call.resolve(JSObject().apply { put("text", "") })
            return
        }

        executor.execute {
            try {
                val conversationConfig = ConversationConfig(
                    systemInstruction = Contents.of(system)
                )
                val answer = ensureEngine().createConversation(conversationConfig).use { conversation ->
                    conversation.sendMessage(prompt).toString().trim()
                }
                call.resolve(JSObject().apply {
                    put("text", answer)
                    put("model", MODEL_NAME)
                })
            } catch (e: Exception) {
                call.reject("Офлайн ИИ не смог ответить", e)
            }
        }
    }

    @PluginMethod
    fun stop(call: PluginCall) {
        call.resolve()
    }

    override fun handleOnDestroy() {
        executor.shutdownNow()
        val local = engine
        engine = null
        try { local?.close() } catch (_: Throwable) {}
        super.handleOnDestroy()
    }
}
