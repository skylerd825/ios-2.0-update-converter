# IPA 2.0 Update Converter

A static, GitHub Pages-ready web application for inspecting iOS `.ipa` archives, comparing version values, and exporting update metadata as JSON.

## Features

- Select or drag-and-drop an `.ipa` / ZIP archive.
- Reads the standard `Payload/<AppName>.app/Info.plist` entry.
- Displays app name, bundle identifier, marketing version, build, minimum iOS version, and executable.
- Lists archive entries and their uncompressed sizes.
- Compares current and target versions.
- Exports `ipa-update-metadata.json`.
- Processes the selected archive locally in the browser; it does not upload the IPA to a server.

## Run locally

Open `index.html` in a modern browser, or serve the folder with a local static server:

```bash
python3 -m http.server 8000
```

Then visit `http://localhost:8000`.

The ZIP reader (JSZip) is loaded from jsDelivr, so an internet connection is required unless you vendor the library locally.

## Publish with GitHub Pages

1. Create a GitHub repository and upload this project.
2. Open **Settings → Pages**.
3. Under **Build and deployment**, select **Deploy from a branch**.
4. Select `main` and `/ (root)`, then save.
5. Wait for the Pages deployment and open the published URL.

No build step is required.

## GitHub Codespaces

Open the repository in Codespaces. The included `.devcontainer/devcontainer.json` configures a lightweight Python environment. Run:

```bash
python3 -m http.server 8000
```

Forward port 8000 and open the preview.

## Supported plist format

This browser-only version parses XML `Info.plist` files. Some IPA archives contain binary property lists; those are detected and reported but are not decoded by this version. Convert a binary plist to XML before inspection, for example on macOS:

```bash
plutil -convert xml1 -o Info.xml Info.plist
```

The app expects the resulting XML plist at `Payload/<AppName>.app/Info.plist` inside the archive.

## Important limitations

- The tool inspects an archive and exports metadata only. It does **not** patch app binaries, alter an IPA, create a valid signed update, install apps, or bypass Apple code signing.
- A real iOS update must be built from the app's source/project and signed through the legitimate Apple development and distribution workflow.
- `.pyc` files and `.exe` files are generated/runtime-specific artifacts and are intentionally not included as fake or nonfunctional binaries.
- The Python, Perl, and PHP files are optional command-line helpers/examples; GitHub Pages serves the HTML/CSS/JavaScript client.

## Project structure

```text
IPA-2.0-Update-Converter/
├── index.html
├── styles.css
├── script.js
├── manifest.json
├── config.json
├── README.md
├── LICENSE
├── assets/
│   └── icon.svg
├── python/
│   ├── converter.py
│   └── requirements.txt
├── perl/
│   └── converter.pl
├── php/
│   └── converter.php
├── plist/
│   └── Info.plist
├── scripts/
│   └── build.sh
├── .gitignore
└── .devcontainer/
    └── devcontainer.json
```
