# Ya-Zaryadka AI — embedded offline AI

This branch embeds two offline runtimes into the Android APK.

## Supertonic 3

- Runtime: ONNX Runtime Android
- Russian voice selector: F1, F2, F3, F4, F5
- Language passed to the engine: `ru`
- Denoising: 5 steps
- Model snapshot: `supertone-oss-archive/supertonic-3`
- Pinned revision: `aafc6e32416a594460b32413efc49d7fe4ce6d46`
- Model license: OpenRAIL

The five F voices are exposed through the existing Piko voice settings. Selecting one stores the voice in the existing `yz_voice_v1` settings object, so the choice survives app restarts.

## LiteRT-LM

- Google runtime: `com.google.ai.edge.litertlm:litertlm-android:0.17.1`
- Model: `litert-community/Qwen3-0.6B/Qwen3-0.6B_dynamic_wi4b32_afp32.litertlm`
- Quantization: dynamic INT4, block-32 weights, FP32 activations
- Model license: Apache-2.0
- The model is bundled in APK assets and copied to app-private storage on first use.
- The "Спроси Пико" entry uses the local assistant by default; the parent settings include an offline-AI toggle.

## Size / memory

This is intentionally a test APK, not a Play Store optimized package. Supertonic 3 plus the 329 MB LiteRT-LM model make the APK substantially larger than the previous Piper-only build. LiteRT-LM is initialized lazily to avoid loading the language model on app start.

## Sources

- Supertonic 3 model: https://huggingface.co/Supertone/supertonic-3
- Supertonic archived source: https://github.com/supertone-oss-archive/supertonic
- LiteRT-LM: https://ai.google.dev/edge/litert-lm
- Qwen3 LiteRT model: https://huggingface.co/litert-community/Qwen3-0.6B
