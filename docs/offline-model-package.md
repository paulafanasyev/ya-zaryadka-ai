# Offline model package for Pico

## Architecture

The APK contains the LiteRT-LM runtime through an Android-only Capacitor bridge. The plugin has no iOS binary dependency, keeping the iPhone build independent of the Android LLM engine. The trained weights are distributed as a separate .litertlm package, downloaded once to Android app-private files storage. The app checks the exact byte count and SHA-256 before activating the model. After activation, Pico sends prompts to the on-device runtime and does not need an inference server for those responses.

The first download requires an internet connection and enough free storage for the model. The app package stays smaller than an APK with multi-gigabyte weights embedded. The current downloader does not promise resumable downloads; if the transfer fails, retrying may start it again.

## Current status: pending

The model artifact is not published yet. The app must keep the download control disabled until an actual trained model is merged, converted, and smoke-tested. Do not mark the manifest as ready merely because conversion completes. Do not substitute the untrained base Gemma model or a LoRA sidecar for the trained model package.

Source adapter archive SHA-256:

3d8234ce70dcf47aa76d6d1c7b052fde714f5c7cfadf91cb34123df3639ea583

The training acceptance status recorded earlier is NOT_PROVEN. Model quality must be evaluated separately from file integrity and conversion success.

## Hosting contract

Create a public Hugging Face model repository named paulafanasyev/ya-zaryadka-pico-offline. Upload the final merged-and-converted .litertlm file and model-manifest.json. The manifest shape is:

```json
{
  "status": "ready",
  "version": "2.0.0",
  "fileName": "pico-yazaryadka-v2.litertlm",
  "modelUrl": "https://huggingface.co/paulafanasyev/ya-zaryadka-pico-offline/resolve/<immutable-commit-sha>/pico-yazaryadka-v2.litertlm?download=true",
  "sizeBytes": 1234567890,
  "sha256": "<64-character-lowercase-sha256>",
  "sourceAdapterArchiveSha256": "3d8234ce70dcf47aa76d6d1c7b052fde714f5c7cfadf91cb34123df3639ea583",
  "modelQualityStatus": "PASS"
}
```

Replace placeholders with the actual file byte count, lowercase SHA-256, and immutable Hugging Face commit SHA. This example is only valid after the merged model passes a documented quality and safety evaluation; only then set status to ready and modelQualityStatus to PASS. Until then, keep the manifest pending and modelQualityStatus NOT_PROVEN. Keep the source archive hash unchanged if this is the same adapter. Use a new, version-specific fileName for each changed model checksum; never overwrite an installed filename with different weights. The app reads the manifest at runtime, so a later publication of a correctly formed package does not require another APK build.

## Conversion and acceptance gates

1. Retrieve the exact adapter archive identified above and re-check its SHA-256 before extraction.
2. Merge LoRA into compatible full-weight Gemma 4 E2B weights. Do not depend on a LoRA runtime sidecar.
3. Convert the merged checkpoint to .litertlm using the official LiteRT-Torch export workflow.
4. Run the converted model locally. Compare it against the source checkpoint on a fixed, deduplicated exam and separate safety prompts. Keep category-level results; the current report remains NOT_PROVEN.
5. Publish the converted file and a manifest with the actual immutable URL, exact size, and SHA-256.
6. Build the APK and test on the target phone. Download on Wi-Fi, verify a response, disable all networking, reopen the chat and repeat the prompt. That last test is the runtime proof of offline inference.

Official references:
- LiteRT-LM Android API: https://developers.google.com/edge/litert-lm/android
- Conversion of fine-tuned models: https://developers.google.com/edge/litert-lm/tutorials/convert-and-run
- LiteRT-LM Android API: https://developers.google.com/edge/litert-lm/android
