#!/usr/bin/env bash
set -euo pipefail

APK="${1:?Usage: emulator-voice-smoke.sh path/to/release.apk}"
PACKAGE="com.yazaryadka.ai"

test -s "$APK"
echo "== Inspect bundled voice assets =="
unzip -l "$APK" | grep -E 'assets/public/assets/tts/(piko-tts\.js|ru_RU-irina-medium\.onnx|ru_RU-irina-medium\.onnx\.json)' || {
  echo "::error::Bundled Irina voice files are missing from the APK."
  exit 1
}

echo "== Wait for emulator =="
if ! timeout 30s adb wait-for-device; then
  echo "::error::adb did not see the running emulator within 30 seconds."
  exit 124
fi
for i in $(seq 1 120); do
  BOOT="$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')"
  [[ "$BOOT" == "1" ]] && break
  sleep 1
done
[[ "$(adb shell getprop sys.boot_completed | tr -d '\r')" == "1" ]] || {
  echo "::error::Android emulator did not boot in time."
  exit 1
}

echo "== Install release APK =="
adb install -r "$APK"
adb shell am force-stop "$PACKAGE" || true
adb shell monkey -p "$PACKAGE" 1
sleep 8
adb shell pidof "$PACKAGE" >/dev/null || {
  echo "::error::App process did not stay running after launch."
  adb logcat -d -t 800 | tail -200
  exit 1
}

echo "== Test Pico voice through app UI =="
python3 - <<'PY'
import re
import subprocess
import time
import xml.etree.ElementTree as ET

def adb(*args, timeout=25):
    p = subprocess.run(["adb", *args], text=True, stdout=subprocess.PIPE,
                       stderr=subprocess.PIPE, timeout=timeout)
    if p.returncode != 0:
        raise RuntimeError(f"adb {' '.join(args)} failed: {p.stderr.strip()}")
    return p.stdout.replace("\r", "")

def hierarchy():
    adb("shell", "uiautomator", "dump", "/sdcard/pico-ui.xml", timeout=30)
    xml = adb("shell", "cat", "/sdcard/pico-ui.xml", timeout=15)
    return ET.fromstring(xml)

def visible_labels(root):
    out = []
    for node in root.iter("node"):
        text = node.attrib.get("text", "")
        desc = node.attrib.get("content-desc", "")
        if text or desc:
            out.append((text, desc, node.attrib.get("class", ""), node.attrib.get("bounds", "")))
    return out

def matching_node(root, phrase):
    phrase = phrase.casefold()
    candidates = []
    for node in root.iter("node"):
        text = node.attrib.get("text", "")
        desc = node.attrib.get("content-desc", "")
        if phrase not in text.casefold() and phrase not in desc.casefold():
            continue
        if node.attrib.get("clickable") == "true":
            candidates.insert(0, node)
        else:
            candidates.append(node)
    for node in candidates:
        m = re.search(r"\[(\d+),(\d+)\]\[(\d+),(\d+)\]", node.attrib.get("bounds", ""))
        if m:
            x1,y1,x2,y2 = map(int, m.groups())
            if x2 > x1 and y2 > y1:
                return ((x1+x2)//2, (y1+y2)//2)
    return None

def tap(point):
    x,y = point
    adb("shell", "input", "tap", str(x), str(y), timeout=10)
    time.sleep(1.2)

def wait_for(phrase, seconds):
    end = time.time() + seconds
    last = []
    while time.time() < end:
        try:
            root = hierarchy()
            last = visible_labels(root)
            if any(phrase.casefold() in (t+" "+d).casefold() for t,d,_,_ in last):
                return root, last
        except Exception as e:
            print(f"UI hierarchy retry: {e}")
        time.sleep(2)
    return None, last

print("Collecting Android UI hierarchy before opening Pico chat...", flush=True)
root = hierarchy()
point = matching_node(root, "Спросить Пико")
if point is None:
    size = adb("shell", "wm", "size")
    sm = re.search(r"(\d+)x(\d+)", size)
    density_text = adb("shell", "wm", "density")
    dm = re.search(r"(\d+)", density_text.splitlines()[-1])
    if not sm or not dm:
        raise RuntimeError(f"Cannot determine emulator display geometry: {size} / {density_text}")
    width, height = map(int, sm.groups())
    scale = int(dm.group(1)) / 160.0
    point = (width - int(44*scale), height - int(143*scale))
    print(f"Accessibility node not exposed; tap Pico FAB fallback at {point}")
tap(point)

print("Opening Pico chat and looking for its voice test button...", flush=True)
root, labels = wait_for("Проверить голос Пико", 20)
point = matching_node(root, "Проверить голос Пико") if root is not None else None
if point is None:
    size = adb("shell", "wm", "size")
    sm = re.search(r"(\d+)x(\d+)", size)
    if not sm:
        raise RuntimeError(f"Cannot determine emulator display size: {size}")
    width, height = map(int, sm.groups())
    point = (width//2, int(height*0.55))
    print(f"Voice button is not exposed to accessibility; tap panel fallback at {point}")
tap(point)

print("Waiting up to 120 seconds for Pico's voice self-test result...", flush=True)
end = time.time() + 120
last = []
while time.time() < end:
    try:
        root = hierarchy()
        last = visible_labels(root)
        texts = "\n".join(t+" "+d for t,d,_,_ in last)
        if "Голос работает" in texts or "Проверка голоса пройдена" in texts:
            print("PASS: Pico voice self-test completed successfully in Android emulator.")
            print(texts[:5000])
            break
        if "Голос не запустился" in texts:
            print("Voice self-test reported a playback failure.")
            print(texts[:5000])
            raise RuntimeError("Pico voice self-test failed on Android emulator.")
    except RuntimeError:
        raise
    except Exception as e:
        print(f"UI poll retry: {e}")
    time.sleep(2)
else:
    print("Visible UI labels at timeout:")
    for row in last[:120]:
        print("  ", row)
    raise RuntimeError("Pico voice self-test did not complete within 120 seconds.")

print("== Test real offline AI generation through the main Pico chat ==", flush=True)
root = hierarchy()
before_labels = {t.strip() for t, _, _, _ in visible_labels(root) if t.strip()}
input_point = matching_node(root, "Напиши Пико") or matching_node(root, "Сообщение")
if input_point is not None:
    tap(input_point)
else:
    size = adb("shell", "wm", "size")
    sm = re.search(r"(\\d+)x(\\d+)", size)
    if not sm:
        raise RuntimeError(f"Cannot determine emulator display size: {size}")
    width, height = map(int, sm.groups())
    input_point = (width // 2, height - 45)
    print(f"Chat input not exposed to accessibility; tapping input fallback at {input_point}")
    tap(input_point)
adb("shell", "input", "text", "Reply%sin%Russian%with%hello", timeout=10)
adb("shell", "input", "keyevent", "66", timeout=10)

end = time.time() + 180
last = []
answer_found = False
while time.time() < end:
    try:
        root = hierarchy()
        last = visible_labels(root)
        texts = "\\n".join(t + " " + d for t, d, _, _ in last)
        failures = [
            "Встроенный офлайн-ИИ не запустился",
            "Qwen3 не запустилась",
            "Офлайн ИИ не смог ответить",
            "Офлайн ИИ LiteRT-LM недоступен",
            "не вернул ответ",
            "ошибка генерации",
            "не удалось получить ответ локальной модели",
            "проверьте свободную память телефона",
            "не удалось получить ответ. проверь",
        ]
        failed = next((x for x in failures if x.casefold() in texts.casefold()), None)
        if failed:
            print("AI error visible in UI:", failed)
            print(texts[:7000])
            raise RuntimeError("Offline AI generation failed: " + failed)
        waiting = "Пико думает" in texts
        echoed = "Reply in Russian with hello" in texts or "Reply%sin%Russian%with%hello" in texts
        if echoed and not waiting:
            labels = [t.strip() for t, _, _, _ in last if t.strip()]
            new_labels = [t for t in labels if t not in before_labels and
                          t not in ("Пико думает…", "Reply in Russian with hello", "Reply%sin%Russian%with%hello")
                          and not t.startswith("Reply")]
            if new_labels:
                answer_found = True
                print("PASS: main Pico chat produced a non-empty AI response.")
                print(texts[:7000])
                break
    except RuntimeError:
        raise
    except Exception as e:
        print(f"AI UI poll retry: {e}")
    time.sleep(3)
if not answer_found:
    print("Visible UI labels at AI timeout:")
    for row in last[:160]:
        print("  ", row)
    raise RuntimeError("Main Pico chat did not produce a verified AI response within 180 seconds.")

print("== TTS engine info ==")
print(adb("shell", "settings", "get", "secure", "tts_default_synth"))
print("\n".join(adb("shell", "pm", "list", "packages").splitlines()[:20]))
PY

echo "== App and voice smoke: PASS =="
