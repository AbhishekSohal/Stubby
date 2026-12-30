"""Build and verify the Stubby beta. Python 3.9+, standard library only."""
import argparse
import hashlib
import io
import json
import struct
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
NAME = "Stubby-V1.13-Beta.zip"
VERSION = "0.4.0"
FILES = (
    "background/vault.js", "background/commands.js", "google/access.js", "ui/access.js",
    "manifest.json", "popup.html", "dashboard.html", "pages.css", "pages.js",
    "privacy.html", "privacy.css", "storage.js", "content.js",
    "background/message-policy.js", "background/serial-queue.js", "background/service-worker.js",
    "domain/collection.js", "domain/media.js", "google/media-detector.js",
    "google/watchlist-button.js", "google/watchlist-view.js",
    "repositories/chrome-watchlist-repository.js", "services/watchlist-service.js",
    "ui/controls.js", "ui/flipboard.js", "fonts/BarlowCondensed_700Bold.ttf", "fonts/OFL.txt",
    "icons/16.png", "icons/32.png", "icons/48.png", "icons/128.png"
)


def check(ok, problem):
    if not ok:
        raise ValueError(problem)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def inputs():
    bundle = {}
    for name in FILES:
        src = ROOT / name
        check(src.is_file() and src.resolve() == src, "Missing or linked runtime file " + name)
        bundle[name] = src.read_bytes()
        check(bundle[name], "Empty runtime file " + name)
    m = json.loads(bundle["manifest.json"])
    check(m["name"] == "Stubby" and m["version"] == VERSION and m["manifest_version"] == 3,
          "Review the name or version")
    check(0 < len(m["description"]) <= 132, "Review the summary")
    check(m["permissions"] == ["storage"], "Permission change requires review")
    check(set(m) == {"manifest_version", "name", "version", "description", "permissions",
                     "action", "background", "content_scripts", "content_security_policy", "icons"},
          "Unexpected manifest fields")
    check(len(m["content_scripts"]) == 1 and
          m["content_scripts"][0]["matches"] == ["https://www.google.com/search*"],
          "Review site access")
    check(m["action"]["default_popup"] in bundle and m["background"]["service_worker"] in bundle,
          "Missing entry point")
    for script in m["content_scripts"][0]["js"]:
        check(script in bundle, "Missing script " + script)
    for icons in (m["icons"], m["action"]["default_icon"]):
        for size, name in icons.items():
            data = bundle[name]
            check(data[:8] == b"\x89PNG\r\n\x1a\n" and
                  struct.unpack(">II", data[16:24]) == (int(size), int(size)), "Check icon " + name)
    return bundle


def encode(bundle):
    target = io.BytesIO()
    # Store exact bytes with a fixed date and permissions to avoid OS-specific differences.
    with zipfile.ZipFile(target, "w", compression=zipfile.ZIP_STORED) as archive:
        for name, data in bundle.items():
            info = zipfile.ZipInfo(name, (2026, 12, 29, 0, 0, 0))
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info, data)
    return target.getvalue()


def verify(data, bundle):
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        check(archive.namelist() == list(FILES), "Unexpected, duplicate, misplaced or missing files")
        check(archive.testzip() is None, "ZIP integrity failure")
        for name, expected in bundle.items():
            check(archive.read(name) == expected, "Different content in " + name)
    check(data == encode(bundle), "Archive metadata differs from the reproducible build")


def record(bundle, data):
    return {"stage": "V1.13", "name": "Stubby", "manifestVersion": VERSION, "archive": NAME,
            "sha256": sha(data), "runtime": {k: sha(v) for k, v in sorted(bundle.items())}}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    target = parser.add_mutually_exclusive_group()
    target.add_argument("--out", type=Path, default=ROOT / "dist" / NAME)
    target.add_argument("--verify", type=Path, help="Check a candidate against source and its release record")
    parser.add_argument("--record", action="store_true", help="Create the initial immutable build record")
    args = parser.parse_args()
    bundle = inputs()
    path = args.verify or args.out
    data = path.read_bytes() if args.verify else encode(bundle)
    verify(data, bundle)
    proof = ROOT / "release/evidence/build.json"
    calculated = record(bundle, data)
    if args.record:
        check(not args.verify, "Cannot record evidence for an external archive")
        proof.parent.mkdir(exist_ok=True, parents=True)
        with proof.open("x", encoding="utf-8", newline="\n") as handle:
            json.dump(calculated, handle, indent=2)
            handle.write("\n")
    else:
        check(json.loads(proof.read_text(encoding="utf-8")) == calculated,
              "Does not match the reviewed candidate. Version and review changes separately.")
    if not args.verify:
        path.parent.mkdir(parents=True, exist_ok=True)
        if path.exists():
            check(path.read_bytes() == data, "Destination already holds a different file")
        else:
            with path.open("xb") as handle:
                handle.write(data)
        verify(path.read_bytes(), bundle)
    print("Verified", path.name, "with", len(bundle), "runtime files")
    print("SHA-256", calculated["sha256"])


if __name__ == "__main__":
    try:
        main()
    except (OSError, KeyError, ValueError, struct.error, zipfile.BadZipFile) as error:
        sys.exit("Release check failed. " + str(error))
