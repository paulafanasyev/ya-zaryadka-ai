from pathlib import Path

root = Path(__file__).resolve().parent.parent

app = root / "app.js"
s = app.read_text(encoding="utf-8")

old = """  return { on: on, platform: on && Cap.getPlatform ? Cap.getPlatform() : 'web', tts: plug('TextToSpeech'), awake: plug('KeepAwake'), app: plug('App'), splash: plug('SplashScreen'), bar: plug('StatusBar') };
"""
new = """  return { on: on, platform: on && Cap.getPlatform ? Cap.getPlatform() : 'web', tts: plug('TextToSpeech'), awake: plug('KeepAwake'), app: plug('App'), splash: plug('SplashScreen'), bar: plug('StatusBar'), camera: plug('CameraPermission') };
"""
if old in s:
    s = s.replace(old, new, 1)
elif "camera: plug('CameraPermission')" not in s:
    raise SystemExit("Camera plugin registration hook not found")

old = """  try {
    my.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
"""
new = """  try {
    // Android WebView can require an explicit app-level runtime permission before
    // it will complete the WebRTC/getUserMedia permission handshake. Request it
    // first, then let Capacitor's WebChromeClient grant VIDEO_CAPTURE to WebView.
    if (NATIVE.platform === 'android' && NATIVE.camera && NATIVE.camera.request) {
      await NATIVE.camera.request();
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('getUserMedia unavailable');
    }
    my.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
"""
if old in s:
    s = s.replace(old, new, 1)
elif "Android WebView can require an explicit app-level runtime permission" not in s:
    raise SystemExit("getUserMedia hook not found")

app.write_text(s, encoding="utf-8")
print("camera runtime JS patch applied")
