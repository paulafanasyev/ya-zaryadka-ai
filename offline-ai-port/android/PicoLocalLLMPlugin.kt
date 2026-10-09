package com.yazaryadka.ai

import android.os.StatFs
import com.getcapacitor.JSArray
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
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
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

        private data class DownloadSpec(
            val id: String,
            val name: String,
            val fileName: String,
            val url: String,
            val sha256: String,
            val sizeBytes: Long
        )

        // Immutable Hugging Face commit; SHA-256 and byte size are verified before activation.
        private val DOWNLOADABLE_MODELS = mapOf(
            "qwen3-1.7b" to DownloadSpec(
                id = "qwen3-1.7b",
                name = "Qwen3-1.7B · INT4",
                fileName = "Qwen3-1.7B_dynamic_wi4b32_afp32.litertlm",
                url = "https://huggingface.co/litert-community/Qwen3-1.7B/resolve/d9b8a9126e5ac18591306eacd4311ba43b92421e/Qwen3-1.7B_dynamic_wi4b32_afp32.litertlm?download=true",
                sha256 = "2eeffef7b51bc3e1225ea69fe7aa5f417397934b56a5b6c20cc068d6fd2c918b",
                sizeBytes = 977184032L
            )
        )
    }

    private val executor = Executors.newSingleThreadExecutor()
    private val lock = Any()
    @Volatile private var engine: Engine? = null
    @Volatile private var selectedModelId: String = "qwen3-0.6b"

    private fun modelDirectory(): File {
        val dir = File(context.filesDir, "litertlm")
        if (!dir.exists() && !dir.mkdirs()) throw IOException("Cannot create LiteRT-LM model directory")
        return dir
    }

    private fun modelFile(): File {
        val dir = modelDirectory()
        if (selectedModelId == "qwen3-1.7b") {
            val spec = DOWNLOADABLE_MODELS.getValue("qwen3-1.7b")
            val downloaded = File(dir, spec.fileName)
            if (!downloaded.isFile || downloaded.length() != spec.sizeBytes) {
                throw IOException("Qwen3-1.7B ещё не скачана или имеет неверный размер.")
            }
            return downloaded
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

    private fun sha256(file: File): String {
        val digest = MessageDigest.getInstance("SHA-256")
        file.inputStream().use { input ->
            val buffer = ByteArray(1024 * 1024)
            while (true) {
                val n = input.read(buffer)
                if (n < 0) break
                if (n > 0) digest.update(buffer, 0, n)
            }
        }
        return digest.digest().joinToString("") { "%02x".format(it) }
    }

    private fun ensureEngine(): Engine {
        engine?.let { return it }
        synchronized(lock) {
            engine?.let { return it }
            val model = modelFile()
            val cacheDir = File(context.cacheDir, "litertlm-cache")
            if (!cacheDir.exists() && !cacheDir.mkdirs()) throw IOException("Cannot create LiteRT-LM cache")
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
    fun listModels(call: PluginCall) {
        val models = JSArray()
        models.put(JSObject().apply {
            put("id", "qwen3-0.6b")
            put("name", "Qwen3-0.6B · INT4")
            put("sizeBytes", 0)
            put("bundled", true)
            put("installed", true)
            put("selected", selectedModelId == "qwen3-0.6b")
        })
        DOWNLOADABLE_MODELS.values.forEach { spec ->
            val file = File(modelDirectory(), spec.fileName)
            models.put(JSObject().apply {
                put("id", spec.id)
                put("name", spec.name)
                put("sizeBytes", spec.sizeBytes)
                put("bundled", false)
                put("installed", file.isFile && file.length() == spec.sizeBytes)
                put("selected", selectedModelId == spec.id)
                put("sha256", spec.sha256)
            })
        }
        call.resolve(JSObject().apply { put("models", models) })
    }

    @PluginMethod
    fun selectModel(call: PluginCall) {
        val modelId = call.getString("modelId", "qwen3-0.6b").orEmpty()
        executor.execute {
            try {
                if (modelId != "qwen3-0.6b" && !DOWNLOADABLE_MODELS.containsKey(modelId)) {
                    throw IllegalArgumentException("Неизвестная модель: $modelId")
                }
                if (modelId == "qwen3-1.7b") {
                    val spec = DOWNLOADABLE_MODELS.getValue(modelId)
                    val file = File(modelDirectory(), spec.fileName)
                    if (!file.isFile || file.length() != spec.sizeBytes || sha256(file) != spec.sha256) {
                        throw IOException("Qwen3-1.7B не прошла проверку SHA-256/размера. Повторите загрузку.")
                    }
                }
                synchronized(lock) {
                    if (selectedModelId != modelId) {
                        try { engine?.close() } catch (_: Throwable) {}
                        engine = null
                        selectedModelId = modelId
                    }
                }
                call.resolve(JSObject().apply { put("selected", selectedModelId) })
            } catch (e: Exception) {
                call.reject("Не удалось выбрать офлайн-модель", e)
            }
        }
    }

    @PluginMethod
    fun downloadModel(call: PluginCall) {
        val modelId = call.getString("modelId", "").orEmpty()
        val spec = DOWNLOADABLE_MODELS[modelId]
        if (spec == null) {
            call.reject("Эта модель отсутствует в проверенном каталоге.")
            return
        }
        executor.execute {
            val dir = modelDirectory()
            val target = File(dir, spec.fileName)
            val temp = File(dir, spec.fileName + ".part")
            try {
                if (target.isFile && target.length() == spec.sizeBytes && sha256(target) == spec.sha256) {
                    call.resolve(JSObject().apply {
                        put("modelId", spec.id); put("path", target.absolutePath)
                        put("sizeBytes", target.length()); put("sha256", spec.sha256)
                    })
                    return@execute
                }
                target.delete()
                temp.delete()
                val available = StatFs(dir.absolutePath).availableBytes
                if (available < spec.sizeBytes + 100_000_000L) {
                    throw IOException("Недостаточно свободного места. Нужно около 1,1 ГБ свободного пространства.")
                }

                val connection = (URL(spec.url).openConnection() as HttpURLConnection).apply {
                    connectTimeout = 30000
                    readTimeout = 60000
                    instanceFollowRedirects = true
                    requestMethod = "GET"
                }
                try {
                    val code = connection.responseCode
                    if (code != HttpURLConnection.HTTP_OK) throw IOException("Сервер модели вернул HTTP $code")
                    val digest = MessageDigest.getInstance("SHA-256")
                    var downloaded = 0L
                    FileOutputStream(temp).use { output ->
                        connection.inputStream.use { input ->
                            val buffer = ByteArray(1024 * 1024)
                            while (true) {
                                val n = input.read(buffer)
                                if (n < 0) break
                                output.write(buffer, 0, n)
                                digest.update(buffer, 0, n)
                                downloaded += n
                                notifyListeners("modelDownloadProgress", JSObject().apply {
                                    put("modelId", spec.id)
                                    put("downloadedBytes", downloaded)
                                    put("totalBytes", spec.sizeBytes)
                                    put("progress", (downloaded * 100.0 / spec.sizeBytes).coerceIn(0.0, 100.0))
                                })
                            }
                            output.fd.sync()
                        }
                    }
                    val actualHash = digest.digest().joinToString("") { "%02x".format(it) }
                    if (temp.length() != spec.sizeBytes || actualHash != spec.sha256) {
                        temp.delete()
                        throw IOException("SHA-256 или размер скачанной модели не совпал. Файл удалён.")
                    }
                    if (!temp.renameTo(target)) throw IOException("Не удалось сохранить проверенную модель.")
                } finally {
                    connection.disconnect()
                }
                call.resolve(JSObject().apply {
                    put("modelId", spec.id); put("path", target.absolutePath)
                    put("sizeBytes", target.length()); put("sha256", spec.sha256)
                })
            } catch (e: Exception) {
                temp.delete()
                call.reject("Не удалось скачать модель ${spec.name}", e)
            }
        }
    }

    @PluginMethod
    fun ready(call: PluginCall) {
        executor.execute {
            try {
                ensureEngine()
                call.resolve(JSObject().apply {
                    put("ready", true)
                    put("model", if (selectedModelId == "qwen3-0.6b") MODEL_NAME else DOWNLOADABLE_MODELS.getValue(selectedModelId).name)
                    put("modelId", selectedModelId)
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
                val conversationConfig = ConversationConfig(systemInstruction = Contents.of(system))
                val answer = ensureEngine().createConversation(conversationConfig).use { conversation ->
                    conversation.sendMessage(prompt).toString().trim()
                }
                call.resolve(JSObject().apply {
                    put("text", answer)
                    put("modelId", selectedModelId)
                    put("model", if (selectedModelId == "qwen3-0.6b") MODEL_NAME else DOWNLOADABLE_MODELS.getValue(selectedModelId).name)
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
