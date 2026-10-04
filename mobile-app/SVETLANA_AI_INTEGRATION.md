# Svetlana AI integration status

This Android app is prepared to host the trained Svetlana behavior model, but the trained artifact is not committed to GitHub.

Verified against \`paulafanasyev/Svetlana-2.0\` branch \`chore/training-evidence-gates\`: the repository contains the production Gemma 4 E2B training pipeline and manifest with runtime target \`LiteRT-LM\`, but the expected exported adapter/evidence paths are absent.

The current APK build therefore keeps the verified on-device exercise AI (MediaPipe Pose Landmarker) and does not claim the trained Svetlana neural weights are bundled.

For the trained model to become active on Android, the exported adapter must first be converted to a real Android-compatible \`.litertlm\` artifact and then supplied to the app model manager. A LoRA adapter directory by itself is not an Android runtime model.
