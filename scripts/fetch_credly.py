#!/usr/bin/env python3
"""Fetch public AWS badges from Credly and write credly-badges.json."""

import datetime
import json
import pathlib
import sys
import urllib.request

CREDLY_USERNAME = "akihiro-ishida.e603afd0"
CREDLY_URL = f"https://www.credly.com/users/{CREDLY_USERNAME}/badges.json"
OUT_PATH = pathlib.Path(__file__).resolve().parent.parent / "credly-badges.json"


def infer_tier(name: str) -> str:
    low = name.lower()
    if "early adopter" in low:
        return "Early Adopter"
    if "professional" in low:
        return "Professional"
    if "specialty" in low:
        return "Specialty"
    if "associate" in low:
        return "Associate"
    if "practitioner" in low:
        return "Foundational"
    if "business" in low:
        return "Business"
    return "AWS"


def transform(raw_data: dict) -> dict:
    badges = []
    for item in raw_data.get("data", []):
        tmpl = item.get("badge_template") or {}
        name = tmpl.get("name", "")
        issuer = ((item.get("issuer") or {}).get("summary") or "").lower()
        if "amazon web services" not in issuer and "aws" not in name.lower():
            continue
        badge_id = item.get("id", "")
        expires = item.get("expires_at_date")
        badges.append({
            "id": badge_id,
            "name": name,
            "tier": infer_tier(name),
            "issued": item.get("issued_at_date"),
            "expiry": expires,
            "imageUrl": item.get("image_url") or tmpl.get("image_url") or "",
            "publicUrl": f"https://www.credly.com/badges/{badge_id}/public_url" if badge_id else "",
            "highlight": ("solutions architect" in name.lower() and "associate" in name.lower() and expires == "2027-09-14"),
        })

    # Sort: expiring soonest first, non-expiring (Early Adopter etc.) last
    badges.sort(key=lambda b: (b["expiry"] is None, b["expiry"] or "9999-99-99", b["name"]))

    return {
        "username": CREDLY_USERNAME,
        "profileUrl": f"https://www.credly.com/users/{CREDLY_USERNAME}",
        "syncedAt": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "badges": badges,
    }


def main():
    if len(sys.argv) > 1:
        raw_data = json.loads(pathlib.Path(sys.argv[1]).read_text(encoding="utf-8"))
    else:
        req = urllib.request.Request(CREDLY_URL, headers={"User-Agent": "aws-cert-2027-tracker"})
        with urllib.request.urlopen(req, timeout=30) as resp:
            raw_data = json.loads(resp.read().decode("utf-8"))

    output = transform(raw_data)
    OUT_PATH.write_text(json.dumps(output, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {len(output['badges'])} AWS badges to {OUT_PATH}")


if __name__ == "__main__":
    main()
