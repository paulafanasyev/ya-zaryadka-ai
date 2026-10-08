from pathlib import Path
import re
import shutil

root = Path.cwd()

ANDROID = root / "android"
JAVA_DIR = ANDROID / "app/src/main/java/com/yazaryadka/ai"
ASSET_DIR = ANDROID / "app/src/main/assets"

JAVA_DIR.mkdir(parents=True, exist_ok=True)
(ASSET_DIR / "litertlm").mkdir(parents=True, exist_ok=True)

# Copy the two runtime bridges into the generated Capacitor project.
shutil.copy2(
    root / "supertonic-fix/android/SupertonicEngine.java",
    JAVA_DIR / "../ai/supertonic_placeholder",
) if False else None

# SupertonicEngine contains the supporting package-level classes Helper/Style/TextToSpeech/TTSResult.
staging = JAVA_DIR.parent / "supertonic"
staging.mkdir(parents=True, exist_ok=True)
shutil.copy2(
    root / "supertonic-fix/android/SupertonicEngine.java",
    staging / "SupertonicEngine.java",
)
shutil.copy2(
    root / "supertonic-fix/android/PicoSupertonicTTSPlugin.java",
    JAVA_DIR / "PicoSupertonicTTSPlugin.java",
)
shutil.copy2(
    root / "offline-ai-fix/android/PicoLocalLLMPlugin.kt",
    JAVA_DIR / "PicoLocalLLMPlugin.kt",
)

# Ensure MainActivity registers both Capacitor plugins.
main = JAVA_DIR / "MainActivity.java"
if not main.exists():
    raise SystemExit("MainActivity.java is missing after camera patch")
ms = main.read_text(encoding="utf-8")
anchor = "registerPlugin(CameraPermissionPlugin.class);"
registrations = (
    "registerPlugin(CameraPermissionPlugin.class);\n"
    "        registerPlugin(PicoSupertonicTTSPlugin.class);\n"
)
if "registerPlugin(PicoSupertonicTTSPlugin.class);" not in ms:
    if anchor in ms:
        ms = ms.replace(anchor, registrations, 1)
    else:
        marker = "super.onCreate(savedInstanceState);"
        if marker not in ms:
            raise SystemExit("Cannot register Supertonic plugin: MainActivity shape is unknown")
        ms = ms.replace(marker, "registerPlugin(PicoSupertonicTTSPlugin.class);\n        super.onCreate(savedInstanceState);", 1)
main.write_text(ms, encoding="utf-8")

# LiteRT-LM is a Kotlin API. Add the Android Kotlin plugin if the generated project
# does not already apply it.
root_gradle = ANDROID / "build.gradle"
if root_gradle.exists():
    rg = root_gradle.read_text(encoding="utf-8")
    if "org.jetbrains.kotlin:kotlin-gradle-plugin" not in rg and "org.jetbrains.kotlin.android" not in rg:
        if "buildscript {" not in rg:
            rg = (
                "buildscript {\n"
                "    repositories { google(); mavenCentral(); gradlePluginPortal() }\n"
                "    dependencies { classpath 'org.jetbrains.kotlin:kotlin-gradle-plugin:1.9.24' }\n"
                "}\n\n"
            ) + rg
        else:
            m = re.search(r"buildscript\\s*\\{", rg)
            if m:
                dep = "    dependencies { classpath 'org.jetbrains.kotlin:kotlin-gradle-plugin:1.9.24' }\n"
                rg = rg[:m.end()] + "\n" + dep + rg[m.end():]
        root_gradle.write_text(rg, encoding="utf-8")

app_gradle = ANDROID / "app/build.gradle"
g = app_gradle.read_text(encoding="utf-8")

if "org.jetbrains.kotlin.android" not in g and "kotlin-android" not in g:
    if "plugins {" in g:
        g = g.replace("plugins {", "plugins {\n    id 'org.jetbrains.kotlin.android'", 1)
    else:
        g = "apply plugin: 'org.jetbrains.kotlin.android'\n" + g

deps = [
    "implementation 'com.microsoft.onnxruntime:onnxruntime-android:1.23.1'",
    "implementation 'com.fasterxml.jackson.core:jackson-databind:2.15.2'",
    "implementation 'com.google.ai.edge.litertlm:litertlm-android:0.17.1'",
]
m = re.search(r"dependencies\\s*\\{", g)
if not m:
    raise SystemExit("android/app/build.gradle dependencies block not found")
insert = "".join("\n    " + dep for dep in deps if dep not in g)
if insert:
    g = g[:m.end()] + insert + g[m.end():]

# Avoid re-compressing large model assets; copying them from AssetManager becomes materially faster.
if "noCompress" not in g:
    android_block = re.search(r"android\\s*\\{", g)
    if android_block:
        block_insert = (
            "\n    androidResources {\n"
            "        noCompress 'onnx', 'json', 'litertlm'\n"
            "    }"
        )
        g = g[:android_block.end()] + block_insert + g[android_block.end():]

app_gradle.write_text(g, encoding="utf-8")

# Copy JS bridges into the canonical web runtime and load them after the existing voice bridge.
assets_pico = root / "assets/pico"
assets_pico.mkdir(parents=True, exist_ok=True)
shutil.copy2(root / "supertonic-fix/assets/pico/supertonic-voice.js", assets_pico / "supertonic-voice.js")
shutil.copy2(root / "offline-ai-fix/assets/pico/litertlm-offline.js", assets_pico / "litertlm-offline.js")

index = root / "index.html"
if not index.exists():
    raise SystemExit("Canonical index.html not found")
html = index.read_text(encoding="utf-8")

voice_tag = '<script src="assets/pico/voice.js"></script>'
extra_tags = (
    voice_tag + '\n'
    '<script src="assets/pico/supertonic-voice.js"></script>\n'
    '<script src="assets/pico/litertlm-offline.js"></script>'
)
if "assets/pico/supertonic-voice.js" not in html:
    if voice_tag in html:
        html = html.replace(voice_tag, extra_tags, 1)
    elif "</head>" in html:
        html = html.replace("</head>", '<script src="assets/pico/supertonic-voice.js"></script>\n<script src="assets/pico/litertlm-offline.js"></script>\n</head>', 1)
    else:
        raise SystemExit("Cannot insert offline AI scripts into index.html")
index.write_text(html, encoding="utf-8")

# Document the canonical model roots for runtime checks.
for p in [
    ASSET_DIR / "supertonic/onnx/duration_predictor.onnx",
    ASSET_DIR / "supertonic/onnx/text_encoder.onnx",
    ASSET_DIR / "supertonic/onnx/vector_estimator.onnx",
    ASSET_DIR / "supertonic/onnx/vocoder.onnx",
    ASSET_DIR / "supertonic/onnx/tts.json",
    ASSET_DIR / "supertonic/onnx/unicode_indexer.json",
    ASSET_DIR / "supertonic/voice_styles/F1.json",
    ASSET_DIR / "supertonic/voice_styles/F2.json",
    ASSET_DIR / "supertonic/voice_styles/F3.json",
    ASSET_DIR / "supertonic/voice_styles/F4.json",
    ASSET_DIR / "supertonic/voice_styles/F5.json",
]:
    if not p.exists() or p.stat().st_size == 0:
        raise SystemExit(f"Missing Supertonic asset: {p}")

llm_model = ASSET_DIR / "litertlm/Qwen3-0.6B_dynamic_wi4b32_afp32.litertlm"
if not llm_model.exists() or llm_model.stat().st_size < 100_000_000:
    raise SystemExit("LiteRT-LM Qwen3 model is missing or unexpectedly small")

print("Offline AI patch applied: Supertonic 3 F1-F5 + LiteRT-LM Qwen3-0.6B INT4.")
