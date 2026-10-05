from pathlib import Path
import re

root = Path.cwd()

app = root / "app.js"
s = app.read_text(encoding="utf-8")

old = "return { on: on, platform: on && Cap.getPlatform ? Cap.getPlatform() : 'web', tts: plug('TextToSpeech'), awake: plug('KeepAwake'), app: plug('App'), splash: plug('SplashScreen'), bar: plug('StatusBar'), camera: plug('CameraPermission') };"
new = "return { on: on, platform: on && Cap.getPlatform ? Cap.getPlatform() : 'web', tts: plug('PicoLocalTTS') || plug('TextToSpeech'), awake: plug('KeepAwake'), app: plug('App'), splash: plug('SplashScreen'), bar: plug('StatusBar'), camera: plug('CameraPermission') };"
if old not in s:
    raise SystemExit("Native TTS registration line not found")
s = s.replace(old, new, 1)

old_msg = "toast(kind === 'native' ? 'Голос Пико не включился. Установите русский язык в настройках синтеза речи телефона (Меню → Профиль → Проверить звук).' :"
new_msg = "toast(kind === 'native' ? 'Встроенный голос Пико не включился. Проверьте звук телефона и повторите проверку.' :"
if old_msg in s:
    s = s.replace(old_msg, new_msg, 1)

old_info = "return ok ? 'Русский голос системы найден.' : 'Русского голоса нет. Открываю установку голосов: выберите русский язык.';"
new_info = "return ok ? 'Встроенный голос Пико найден.' : 'Встроенный голос Пико недоступен.';"
if old_info in s:
    s = s.replace(old_info, new_info, 1)

app.write_text(s, encoding="utf-8")

gradle = root / "android/app/build.gradle"
g = gradle.read_text(encoding="utf-8")
dep = "implementation files('libs/sherpa-onnx-1.13.8.aar')"
if dep not in g:
    m = re.search(r"dependencies\s*\{", g)
    if not m:
        raise SystemExit("dependencies block not found")
    g = g[:m.end()] + "\n    " + dep + g[m.end():]
gradle.write_text(g, encoding="utf-8")

main = root / "android/app/src/main/java/com/yazaryadka/ai/MainActivity.java"
if not main.exists():
    raise SystemExit("MainActivity.java missing after camera patch")
ms = main.read_text(encoding="utf-8")
if "registerPlugin(PicoLocalTTSPlugin.class);" not in ms:
    ms = ms.replace(
        "registerPlugin(CameraPermissionPlugin.class);",
        "registerPlugin(CameraPermissionPlugin.class);\n        registerPlugin(PicoLocalTTSPlugin.class);",
        1,
    )
main.write_text(ms, encoding="utf-8")

print("embedded Piko voice runtime + native registration patched")
