package com.yazaryadka.ai.picoofflinellm;

import android.net.Uri;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.ai.edge.litertlm.Backend;
import com.google.ai.edge.litertlm.Content;
import com.google.ai.edge.litertlm.Conversation;
import com.google.ai.edge.litertlm.ConversationConfig;
import com.google.ai.edge.litertlm.Engine;
import com.google.ai.edge.litertlm.EngineConfig;
import com.google.ai.edge.litertlm.Message;
import com.google.ai.edge.litertlm.SamplerConfig;
import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.SecureRandom;
import java.util.Collections;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@CapacitorPlugin(name = "PicoLocalLLM")
public class PicoLocalLLMPlugin extends Plugin {
  private final Object lock = new Object();
  private final Map<String, Conversation> conversations = new ConcurrentHashMap<>();
  private Engine engine;
  private volatile boolean ready = false;
  private int maxTokens = 192;
  private int topK = 40;
  private float temperature = 0.35f;
  private int randomSeed = 42;

  @PluginMethod
  public void getReadiness(PluginCall call) {
    JSObject out = new JSObject();
    out.put("readiness", ready ? "ready" : "not_ready");
    call.resolve(out);
  }

  @PluginMethod
  public void setModel(PluginCall call) {
    String inputPath = call.getString("path");
    String modelType = call.getString("modelType");
    if (modelType == null) modelType = "litertlm";
    int requestedTokens = call.getInt("maxTokens", 192);
    int requestedTopK = call.getInt("topk", 40);
    float requestedTemperature = call.getFloat("temperature", 0.35f);
    int requestedSeed = call.getInt("randomSeed", 42);
    String requestedBackend = call.getString("backend");
    final String backendChoice = requestedBackend == null ? "cpu" : requestedBackend;
    if (inputPath == null || !"litertlm".equalsIgnoreCase(modelType)) {
      call.reject("A .litertlm model path and modelType=litertlm are required");
      return;
    }
    if (requestedTokens < 1 || requestedTokens > 4096 || requestedTopK < 1 || requestedTemperature < 0 || requestedTemperature > 2) {
      call.reject("Invalid model generation settings");
      return;
    }
    final String path = inputPath;
    new Thread(() -> {
      Engine newEngine = null;
      try {
        File modelFile = requireAppModelFile(path);
        synchronized (lock) {
          ready = false;
          closeConversations();
          closeEngine(engine);
          engine = null;
        }
        notifyReadiness("loading");
        Backend backend = "gpu".equalsIgnoreCase(backendChoice) ? new Backend.GPU() : new Backend.CPU();
        EngineConfig config = new EngineConfig(modelFile.getAbsolutePath(), backend, backend, backend,
            Integer.valueOf(requestedTokens), getContext().getCacheDir().getAbsolutePath());
        newEngine = new Engine(config);
        newEngine.initialize();
        synchronized (lock) {
          engine = newEngine;
          maxTokens = requestedTokens;
          topK = requestedTopK;
          temperature = requestedTemperature;
          randomSeed = requestedSeed;
          ready = true;
        }
        notifyReadiness("ready");
        JSObject result = new JSObject(); result.put("readiness", "ready"); call.resolve(result);
      } catch (Exception e) {
        closeEngine(newEngine);
        synchronized (lock) { ready = false; engine = null; closeConversations(); }
        notifyReadiness("error");
        call.reject("Failed to load local LiteRT-LM model", e);
      }
    }, "pico-local-llm-load").start();
  }

  @PluginMethod
  public void createChat(PluginCall call) {
    synchronized (lock) {
      if (!ready || engine == null) { call.reject("Local model is not ready"); return; }
      try {
        ConversationConfig defaults = new ConversationConfig();
        SamplerConfig sampler = new SamplerConfig(topK, 0.95d, (double) temperature, randomSeed);
        ConversationConfig config = defaults.copy(defaults.getSystemInstruction(), defaults.getInitialMessages(),
            defaults.getTools(), sampler, defaults.getAutomaticToolCalling(), defaults.getChannels());
        Conversation conversation = engine.createConversation(config);
        String chatId = UUID.randomUUID().toString();
        conversations.put(chatId, conversation);
        JSObject result = new JSObject(); result.put("id", chatId); call.resolve(result);
      } catch (Exception e) { call.reject("Unable to create local chat", e); }
    }
  }

  @PluginMethod
  public void sendMessage(PluginCall call) {
    String chatId = call.getString("chatId");
    String message = call.getString("message");
    if (chatId == null || message == null || message.trim().isEmpty()) {
      call.reject("chatId and message are required"); return;
    }
    Conversation conversation = conversations.get(chatId);
    if (!ready || conversation == null) { call.reject("Local chat or model is not ready"); return; }
    try {
      conversation.sendMessageAsync(message, new com.google.ai.edge.litertlm.MessageCallback() {
        @Override public void onMessage(Message responseMessage) {
          for (Content content : responseMessage.getContents().getContents()) {
            if (content instanceof Content.Text) {
              String chunk = ((Content.Text) content).getText();
              if (chunk != null && !chunk.isEmpty()) {
                JSObject event = new JSObject(); event.put("chatId", chatId); event.put("text", chunk); event.put("isChunk", true);
                notifyListeners("textFromAi", event);
              }
            }
          }
        }
        @Override public void onDone() {
          JSObject event = new JSObject(); event.put("chatId", chatId); notifyListeners("aiFinished", event);
        }
        @Override public void onError(Throwable error) {
          JSObject event = new JSObject(); event.put("chatId", chatId);
          event.put("error", error == null ? "Unknown LiteRT-LM error" : String.valueOf(error.getMessage()));
          notifyListeners("generationError", event);
        }
      }, Collections.emptyMap());
      call.resolve();
    } catch (Exception e) { call.reject("Local inference failed to start", e); }
  }

  @PluginMethod
  public void downloadModel(PluginCall call) {
    String rawUrl = call.getString("url");
    String filename = call.getString("filename");
    if (rawUrl == null) { call.reject("url is required"); return; }
    try {
      URL url = new URL(rawUrl);
      if (!"https".equalsIgnoreCase(url.getProtocol()) || !"huggingface.co".equalsIgnoreCase(url.getHost())) {
        call.reject("Model downloads must use HTTPS from huggingface.co"); return;
      }
      if (filename == null || filename.isEmpty()) filename = new File(url.getPath()).getName();
      if (!filename.matches("[A-Za-z0-9._-]+\\.litertlm")) { call.reject("Invalid model filename"); return; }
    } catch (Exception e) { call.reject("Invalid model URL", e); return; }
    final String targetName = filename;
    new Thread(() -> {
      File filesDir = getContext().getFilesDir();
      File outputFile = new File(filesDir, targetName);
      File tempFile = new File(filesDir, targetName + ".part");
      File backupFile = new File(filesDir, targetName + ".previous");
      HttpURLConnection connection = null;
      try {
        URL url = new URL(rawUrl);
        connection = (HttpURLConnection) url.openConnection();
        connection.setConnectTimeout(30000);
        connection.setReadTimeout(60000);
        connection.setInstanceFollowRedirects(true);
        connection.setRequestMethod("GET");
        connection.setUseCaches(false);
        int response = connection.getResponseCode();
        if (response < 200 || response >= 300) throw new java.io.IOException("HTTP " + response + " while downloading model");
        long totalBytes = connection.getContentLengthLong();
        byte[] buffer = new byte[1024 * 1024];
        long downloaded = 0;
        if (tempFile.exists()) tempFile.delete();
        try (InputStream input = new BufferedInputStream(connection.getInputStream());
             FileOutputStream output = new FileOutputStream(tempFile, false)) {
          int count;
          while ((count = input.read(buffer)) != -1) {
            output.write(buffer, 0, count); downloaded += count;
            JSObject progress = new JSObject();
            progress.put("progress", totalBytes > 0 ? Math.min(100, (int) (downloaded * 100 / totalBytes)) : 0);
            progress.put("downloadedBytes", downloaded);
            progress.put("totalBytes", totalBytes);
            notifyListeners("downloadProgress", progress);
          }
          output.flush();
        }
        if (downloaded <= 0 || (totalBytes > 0 && downloaded != totalBytes)) throw new java.io.IOException("Downloaded byte count does not match HTTP content length");
        if (backupFile.exists() && !backupFile.delete()) throw new java.io.IOException("Unable to clear model backup file");
        boolean hadPrevious = outputFile.exists();
        if (hadPrevious && !outputFile.renameTo(backupFile)) throw new java.io.IOException("Unable to preserve previous model file");
        if (!tempFile.renameTo(outputFile)) {
          if (hadPrevious) backupFile.renameTo(outputFile);
          throw new java.io.IOException("Unable to activate completed model download");
        }
        if (backupFile.exists()) backupFile.delete();
        JSObject result = new JSObject(); result.put("path", outputFile.getAbsolutePath()); call.resolve(result);
      } catch (Exception e) {
        if (tempFile.exists()) tempFile.delete();
        call.reject("Failed to download model", e);
      } finally { if (connection != null) connection.disconnect(); }
    }, "pico-local-llm-download").start();
  }

  private File requireAppModelFile(String inputPath) throws Exception {
    String decoded = inputPath.startsWith("file://") ? Uri.parse(inputPath).getPath() : inputPath;
    if (decoded == null || !decoded.endsWith(".litertlm")) throw new IllegalArgumentException("Only .litertlm files are accepted");
    File root = getContext().getFilesDir().getCanonicalFile();
    File file = new File(decoded).getCanonicalFile();
    if (!file.getPath().startsWith(root.getPath() + File.separator)) throw new SecurityException("Model file is outside app-private storage");
    if (!file.isFile() || file.length() <= 0) throw new java.io.IOException("Model file is missing or empty");
    return file;
  }

  private void notifyReadiness(String value) {
    JSObject event = new JSObject(); event.put("readiness", value); notifyListeners("readinessChange", event);
  }

  private void closeConversations() {
    for (Conversation conversation : conversations.values()) {
      try { conversation.close(); } catch (Exception ignored) { }
    }
    conversations.clear();
  }

  private void closeEngine(Engine current) {
    if (current != null) try { current.close(); } catch (Exception ignored) { }
  }

  @Override
  protected void handleOnDestroy() {
    synchronized (lock) { ready = false; closeConversations(); closeEngine(engine); engine = null; }
    super.handleOnDestroy();
  }
}
