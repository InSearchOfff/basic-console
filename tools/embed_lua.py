"""Embed the Lua source unchanged so the executable needs no external files."""

import argparse
from pathlib import Path


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    source = args.source.read_bytes()
    lines = ["/* Generated from game/relay.lua. */", "static const unsigned char relay_script[] = {"]
    for start in range(0, len(source), 16):
        values = ", ".join(str(byte) for byte in source[start:start + 16])
        lines.append(f"    {values},")
    lines.append("};")
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text("\n".join(lines) + "\n", encoding="ascii")


if __name__ == "__main__":
    main()
