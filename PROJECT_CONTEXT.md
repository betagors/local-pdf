# LocalPDF — Project Context & Decisions

## Brand & Positioning
- **Parent Brand / Organization:** `Betagors` (`https://github.com/betagors`)
- **Product Name:** `LocalPDF` (by Betagors)
- **Domain Strategy:** Subdomain under Betagors (e.g., `localpdf.betagors.com`)
- **Core Value Proposition:** 100% local, zero-cloud, zero-telemetry PDF reader, editor, and document scanner—starting on Android and expanding to Desktop.

## Repository & Open-Core Architecture
- **Public Core (`betagors/local-pdf`):**
  - Holds the Kotlin Multiplatform (KMP) + Compose Multiplatform project (`commonMain`, `androidMain`, and future `desktopMain`).
  - Explicitly **no `INTERNET` permission** in `AndroidManifest.xml` (`allowBackup="false"`).
  - Free core features: PDF viewing, merging, splitting, compressing, redacting, and CamScanner-style **on-device document scanning & image enhancement** (edge detection, perspective correction, Magic Color / B&W filters).
  - Opt-in local diagnostics only (user-exported text log, no crash-reporting SDKs).
- **Private Pro (`betagors/local-pdf-pro`):**
  - Pulls `local-pdf` in as a Git submodule.
  - Paid Pro features via **Google Play Billing** (no backend server): true searchable text OCR, local AI tools, batch workflows, and client-side encrypted BYO-cloud sync (Google Drive / Dropbox).

## Tech Stack
- **Kotlin Multiplatform + Compose Multiplatform** (`Kotlin 2.1.0`, `Compose 1.7.1`, `AGP 8.7.3`, `compileSdk 35`, `minSdk 24`).
- **On-Device Scanning (Android):** ML Kit Document Scanner or OpenCV.
- **Local Storage:** SQLite (SQLDelight or Room KMP) + local files.

## Visual Identity
- **Palette:** Crimson/PDF red document on dark slate background with pure-white accents.
- **Icon Direction:** Minimalist folded-corner document with corner crop brackets and a horizontal scan beam.
