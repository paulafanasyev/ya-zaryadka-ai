package com.yazaryadka.ai.picomodelintegrity;

import android.net.Uri;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.security.MessageDigest;
import java.util.Locale;

@CapacitorPlugin(name = "PicoModelIntegrity")
public class PicoModelIntegrityPlugin extends Plugin {
  @PluginMethod
  public void verifyFile(PluginCall call) {
    String inputPath = call.getString("path");
    String expectedHash = call.getString("expectedSha256");
    long expectedSize = call.getData().optLong("expectedSizeBytes", 0L);
    if (inputPath == null || expectedHash == null || !expectedHash.matches("(?i)[0-9a-f]{64}")) {
      call.reject("path and a valid expectedSha256 are required"); return;
    }
    new Thread(() -> {
      File file = null;
      try {
        file = ownedModelFile(inputPath);
        if (!file.isFile()) { call.reject("Model file does not exist in app-private storage"); return; }
        long size = file.length();
        if (expectedSize > 0 && size != expectedSize) {
          file.delete(); JSObject out = new JSObject(); out.put("matches", false); out.put("sha256", ""); out.put("sizeBytes", size); call.resolve(out); return;
        }
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        byte[] buffer = new byte[1024 * 1024]; long total = 0;
        try (BufferedInputStream stream = new BufferedInputStream(new FileInputStream(file), buffer.length)) {
          int count; while ((count = stream.read(buffer)) != -1) { digest.update(buffer, 0, count); total += count; }
        }
        String actualHash = toHex(digest.digest());
        boolean matches = actualHash.equalsIgnoreCase(expectedHash) && (expectedSize <= 0 || total == expectedSize);
        if (!matches) file.delete();
        JSObject out = new JSObject(); out.put("matches", matches); out.put("sha256", actualHash); out.put("sizeBytes", total); call.resolve(out);
      } catch (Exception e) { call.reject("Model integrity verification failed", e); }
    }, "pico-model-integrity").start();
  }

  @PluginMethod
  public void deleteFile(PluginCall call) {
    String inputPath = call.getString("path");
    if (inputPath == null) { call.reject("path is required"); return; }
    try { File file = ownedModelFile(inputPath); boolean deleted = !file.exists() || file.delete(); JSObject out = new JSObject(); out.put("deleted", deleted); call.resolve(out); }
    catch (Exception e) { call.reject("Unable to delete model file", e); }
  }

  private File ownedModelFile(String inputPath) throws Exception {
    String decoded = inputPath.startsWith("file://") ? Uri.parse(inputPath).getPath() : inputPath;
    if (decoded == null || !decoded.endsWith(".litertlm")) throw new IllegalArgumentException("Only .litertlm model files are accepted");
    File root = getContext().getFilesDir().getCanonicalFile(); File file = new File(decoded).getCanonicalFile();
    if (!file.getPath().startsWith(root.getPath() + File.separator)) throw new SecurityException("Model path is outside app-private files storage");
    return file;
  }

  private static String toHex(byte[] bytes) {
    StringBuilder result = new StringBuilder(bytes.length * 2);
    for (byte value : bytes) result.append(String.format(Locale.ROOT, "%02x", value & 0xff));
    return result.toString();
  }
}
