from pathlib import Path
import re
import shutil
import subprocess

REPO = Path.cwd()
WEB = REPO / "web-app"
ANDROID = WEB / "android"
JAVA_DIR = ANDROID / "app/src/main/java/com/yazaryadka/ai"
ASSET_DIR = ANDROID / "app/src/main/assets"
STAGING = REPO / "offline-ai-port"

for path in [WEB / "index.html", ANDROID / "app/build.gradle", ANDROID / "build.gradle"]:
    if not path.exists():
        raise SystemExit(f"Required Android/web file missing: {path}")

JAVA_DIR.mkdir(parents=True, exist_ok=True)
(ASSET_DIR / "litertlm").mkdir(parents=True, exist_ok=True)
staging = JAVA_DIR / "supertonic"
staging.mkdir(parents=True, exist_ok=True)
shutil.copy2(STAGING / "android/Helper.java", staging / "Helper.java")
shutil.copy2(STAGING / "android/PicoSupertonicTTSPlugin.java", staging / "PicoSupertonicTTSPlugin.java")
shutil.copy2(STAGING / "android/PicoLocalLLMPlugin.kt", JAVA_DIR / "PicoLocalLLMPlugin.kt")

# Register both plugins in the generated Capacitor activity.
main = JAVA_DIR / "MainActivity.java"
if not main.exists():
    candidates = list((ANDROID / "app/src/main/java").rglob("MainActivity.java"))
    if not candidates:
        raise SystemExit("Generated MainActivity.java not found")
    main = candidates[0]
ms = main.read_text(encoding="utf-8")
regs = (
    "registerPlugin(com.yazaryadka.ai.supertonic.PicoSupertonicTTSPlugin.class);\n"
    "        registerPlugin(com.yazaryadka.ai.PicoLocalLLMPlugin.class);\n"
)
if "PicoSupertonicTTSPlugin.class" not in ms or "PicoLocalLLMPlugin.class" not in ms:
    lines = []
    if "PicoSupertonicTTSPlugin.class" not in ms:
        lines.append("registerPlugin(com.yazaryadka.ai.supertonic.PicoSupertonicTTSPlugin.class);")
    if "PicoLocalLLMPlugin.class" not in ms:
        lines.append("registerPlugin(com.yazaryadka.ai.PicoLocalLLMPlugin.class);")
    marker = "super.onCreate(savedInstanceState);"
    if marker in ms:
        ms = ms.replace(marker, "\n        ".join(lines) + "\n        " + marker, 1)
    else:
        # Capacitor may generate an empty BridgeActivity subclass with no onCreate method.
        cls = re.search(r"(public\s+class\s+MainActivity\s+extends\s+BridgeActivity\s*\{)", ms)
        if not cls:
            raise SystemExit("Unknown MainActivity shape; refusing unsafe plugin registration")
        method = (
            "\n    @Override\n"
            "    public void onCreate(android.os.Bundle savedInstanceState) {\n"
            + "".join("        " + line + "\n" for line in lines)
            + "        super.onCreate(savedInstanceState);\n"
            "    }\n"
        )
        ms = ms[:cls.end()] + method + ms[cls.end():]
main.write_text(ms, encoding="utf-8")
# Guard against escaped "\\n" sequences accidentally being written as Java source.
written_main = main.read_text(encoding="utf-8")
if r"\n" in written_main:
    raise SystemExit("MainActivity.java contains literal \\n sequences; refusing to build")
if "PicoSupertonicTTSPlugin.class" not in written_main or "PicoLocalLLMPlugin.class" not in written_main:
    raise SystemExit("MainActivity.java is missing offline plugin registration")


# Kotlin + Android runtime dependencies for Supertonic and LiteRT-LM.
root_gradle = ANDROID / "build.gradle"
rg = root_gradle.read_text(encoding="utf-8")
if "org.jetbrains.kotlin:kotlin-gradle-plugin" not in rg and "org.jetbrains.kotlin.android" not in rg:
    dep = "    classpath 'org.jetbrains.kotlin:kotlin-gradle-plugin:2.4.0'"
    if "buildscript {" not in rg:
        rg = "buildscript {\n    repositories { google(); mavenCentral(); gradlePluginPortal() }\n    dependencies {\n" + dep + "\n    }\n}\n\n" + rg
    elif dep not in rg:
        m = re.search(r"dependencies\s*\{", rg)
        if not m:
            raise SystemExit("Cannot add Kotlin Gradle plugin: root dependencies block not found")
        rg = rg[:m.end()] + "\n" + dep + rg[m.end():]
    root_gradle.write_text(rg, encoding="utf-8")

app_gradle = ANDROID / "app/build.gradle"
g = app_gradle.read_text(encoding="utf-8")
if "org.jetbrains.kotlin.android" not in g and "kotlin-android" not in g:
    g += "\napply plugin: 'org.jetbrains.kotlin.android'\n"
deps = [
    "implementation 'com.microsoft.onnxruntime:onnxruntime-android:1.23.1'",
    "implementation 'com.fasterxml.jackson.core:jackson-databind:2.15.2'",
    "implementation 'com.google.ai.edge.litertlm:litertlm-android:0.17.1'",
]
m = re.search(r"dependencies\s*\{", g)
if not m:
    raise SystemExit("android/app/build.gradle dependencies block not found")
insert = "".join("\n    " + dep for dep in deps if dep not in g)
if insert:
    g = g[:m.end()] + insert + g[m.end():]
if "noCompress" not in g:
    m = re.search(r"android\s*\{", g)
    if not m:
        raise SystemExit("android block not found in app/build.gradle")
    g = g[:m.end()] + "\n    androidResources { noCompress 'onnx', 'json', 'litertlm' }\n" + g[m.end():]
app_gradle.write_text(g, encoding="utf-8")

# Install the JS adapters into the current 1.1.1 web runtime and load before app.js.
pico = WEB / "assets/pico"
pico.mkdir(parents=True, exist_ok=True)
shutil.copy2(STAGING / "assets/pico/supertonic-voice.js", pico / "supertonic-voice.js")
# The Capacitor plugin API is an ES module export, not reliably window.Capacitor.registerPlugin.
# Bundle the bridge against the same @capacitor/core version as the app.
adapter_source = (STAGING / "assets/pico/litertlm-offline.js").read_text(encoding="utf-8")
adapter_source = adapter_source.replace(
    "if (Cap && Cap.registerPlugin) plugin = Cap.registerPlugin('PicoLocalModelCatalog');",
    "if (Cap) plugin = registerPlugin('PicoLocalModelCatalog');",
)
if "registerPlugin('PicoLocalModelCatalog')" not in adapter_source:
    raise SystemExit("Could not wire PicoLocalModelCatalog to Capacitor registerPlugin")
entry = pico / "litertlm-offline-entry.mjs"
entry.write_text('import { registerPlugin } from "@capacitor/core";' + chr(10) + adapter_source, encoding="utf-8")
subprocess.run([
    "npx", "esbuild", "assets/pico/litertlm-offline-entry.mjs",
    "--bundle", "--platform=browser", "--format=iife", "--target=es2020",
    "--outfile=assets/pico/litertlm-offline.js",
], cwd=WEB, check=True)
index = WEB / "index.html"
html = index.read_text(encoding="utf-8")
voice_tag = '<script src="assets/pico/voice.js"></script>'
extra = voice_tag + '\n<script src="assets/pico/supertonic-voice.js"></script>\n<script src="assets/pico/litertlm-offline.js"></script>'
if "assets/pico/supertonic-voice.js" not in html:
    if voice_tag not in html:
        raise SystemExit("Could not locate voice.js script tag in web-app/index.html")
    html = html.replace(voice_tag, extra, 1)
index.write_text(html, encoding="utf-8")

# Capacitor's www directory was prepared before Android generation; refresh the web bundle
# after injecting the two offline adapters so the generated APK actually contains them.
www = WEB / "www"
if www.exists():
    (www / "assets/pico").mkdir(parents=True, exist_ok=True)
    shutil.copy2(index, www / "index.html")
    shutil.copy2(pico / "supertonic-voice.js", www / "assets/pico/supertonic-voice.js")
    shutil.copy2(pico / "litertlm-offline.js", www / "assets/pico/litertlm-offline.js")

# Fail closed unless all expected embedded voice assets are present. LLM weights are downloaded on demand.
for rel in [
    "supertonic/onnx/duration_predictor.onnx",
    "supertonic/onnx/text_encoder.onnx",
    "supertonic/onnx/vector_estimator.onnx",
    "supertonic/onnx/vocoder.onnx",
    "supertonic/onnx/tts.json",
    "supertonic/onnx/unicode_indexer.json",
    *[f"supertonic/voice_styles/F{i}.json" for i in range(1, 6)],
]:
    p = ASSET_DIR / rel
    if not p.exists() or p.stat().st_size == 0:
        raise SystemExit(f"Missing bundled Supertonic asset: {p}")
print("Offline runtime patched into current web-app 1.1.1: Supertonic F1-F5 + on-demand verified LiteRT-LM catalog.")
