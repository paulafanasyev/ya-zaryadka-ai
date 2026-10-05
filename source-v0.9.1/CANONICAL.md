# Canonical Ya-Zaryadka AI v0.9.1 source

The user-designated canonical archive is `ya-zaryadka-ai-v0.9.1.zip`.

Original archive SHA-256:
93c5193a9d4b6303447a20291b803371a07471cbcca231cb7347b8467f6de46c

The APK build reconstructs the runtime source bundle from `source-v0.9.1/chunks/*.b64` and verifies this SHA-256 before building:
26069f2acb86584525d2151ee24e323f7745a1664fef1b1585a2257957f04a52

The reconstructed runtime contains the archive's app entrypoint, styles, core state/economy logic, CV detector, Piko UI, media/assets, fonts, Capacitor configuration and native build/patch scripts without source rewrites.

The legacy React Native `mobile-app/` tree remains in the repository for history only. It is not used by the canonical APK workflow.
