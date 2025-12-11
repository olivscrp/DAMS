#!/usr/bin/env python3
"""
Build script for DAMS - Concatenates modular CSS and JS files
Run this before starting the server: python build.py
"""

import os
from pathlib import Path

# Paths
BASE_DIR = Path(__file__).parent
CSS_DIR = BASE_DIR / "app" / "static" / "css"
JS_DIR = BASE_DIR / "app" / "static" / "js"

# CSS modules in order
CSS_MODULES = [
    "base.css",
    "layout.css",
    "components.css",
    "tables.css",
    "dashboard.css",
    "pages.css",
    "reports.css",
    "responsive.css",
]

# JS modules in order
JS_MODULES = [
    "core.js",
    "dashboard.js",
    "households.js",
    "data-entry.js",
    "inventory.js",
    "distribution.js",
    "reports.js",
]


def build_css():
    """Concatenate CSS modules into style.css"""
    output = []
    output.append("/* ===========================================")
    output.append("   DAMS - Auto-generated from modular CSS")
    output.append("   DO NOT EDIT - Run build.py to regenerate")
    output.append("   =========================================== */\n")
    
    for module in CSS_MODULES:
        filepath = CSS_DIR / module
        if filepath.exists():
            content = filepath.read_text(encoding="utf-8")
            output.append(f"\n/* === {module} === */\n")
            output.append(content)
            print(f"  + {module}")
        else:
            print(f"  ! {module} not found")
    
    output_file = CSS_DIR / "style.css"
    output_file.write_text("\n".join(output), encoding="utf-8")
    print(f"  -> style.css ({output_file.stat().st_size:,} bytes)")


def build_js():
    """Concatenate JS modules into app.js"""
    output = []
    output.append("// ===========================================")
    output.append("// DAMS - Auto-generated from modular JS")
    output.append("// DO NOT EDIT - Run build.py to regenerate")
    output.append("// ===========================================\n")
    
    for module in JS_MODULES:
        filepath = JS_DIR / module
        if filepath.exists():
            content = filepath.read_text(encoding="utf-8")
            output.append(f"\n// === {module} ===\n")
            output.append(content)
            print(f"  + {module}")
        else:
            print(f"  ! {module} not found")
    
    output_file = JS_DIR / "app.js"
    output_file.write_text("\n".join(output), encoding="utf-8")
    print(f"  -> app.js ({output_file.stat().st_size:,} bytes)")


def main():
    print("\n=== DAMS Build Script ===\n")
    
    print("Building CSS...")
    build_css()
    
    print("\nBuilding JS...")
    build_js()
    
    print("\n=== Build complete! ===\n")


if __name__ == "__main__":
    main()
