#!/usr/bin/env python3
"""Inspect an IPA's Info.plist and print basic app metadata (XML plist supported)."""
import argparse, plistlib, zipfile, json

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("ipa", help="Path to an .ipa archive")
    args = parser.parse_args()
    with zipfile.ZipFile(args.ipa) as archive:
        candidates = [n for n in archive.namelist()
                      if n.startswith("Payload/") and n.endswith(".app/Info.plist")]
        if not candidates:
            raise SystemExit("No Payload/*.app/Info.plist found")
        info = plistlib.loads(archive.read(candidates[0]))
    result = {k: info.get(k) for k in (
        "CFBundleDisplayName", "CFBundleName", "CFBundleIdentifier",
        "CFBundleShortVersionString", "CFBundleVersion", "MinimumOSVersion",
        "CFBundleExecutable"
    )}
    print(json.dumps(result, indent=2, default=str))

if __name__ == "__main__":
    main()
