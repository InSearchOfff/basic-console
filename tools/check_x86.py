"""Run the freestanding i386 test binary in an isolated CPU emulator."""

import argparse
from pathlib import Path
import struct

from elftools.elf.elffile import ELFFile
from unicorn import Uc, UC_ARCH_X86, UC_MODE_32
from unicorn.x86_const import UC_X86_REG_EAX, UC_X86_REG_EIP, UC_X86_REG_ESP

PAGE = 4096
STACK = 0x71000000
STOP = 0x72000000


def check(path):
    cpu = Uc(UC_ARCH_X86, UC_MODE_32)
    with path.open("rb") as stream:
        elf = ELFFile(stream)
        if elf.elfclass != 32 or elf["e_machine"] != "EM_386":
            raise ValueError("the probe must be an i386 ELF executable")
        segments = [item for item in elf.iter_segments() if item["p_type"] == "PT_LOAD"]
        low = min(item["p_vaddr"] for item in segments) // PAGE * PAGE
        high = max(item["p_vaddr"] + item["p_memsz"] for item in segments)
        high = (high + PAGE - 1) // PAGE * PAGE
        if high >= STACK or high - low > 1024 * 1024:
            raise ValueError("unexpected test binary address range")
        cpu.mem_map(low, high - low)
        for item in segments:
            cpu.mem_write(item["p_vaddr"], item.data())
        entry = elf["e_entry"]

    cpu.mem_map(STACK, 16 * PAGE)
    cpu.mem_map(STOP, PAGE)
    # Enter the C function with the return address a 32-bit call would push.
    sp = STACK + 16 * PAGE - 4
    cpu.mem_write(sp, struct.pack("<I", STOP))
    cpu.reg_write(UC_X86_REG_ESP, sp)
    cpu.emu_start(entry, STOP, timeout=30_000_000, count=200_000_000)
    if cpu.reg_read(UC_X86_REG_EIP) != STOP:
        raise ValueError("the i386 test did not return")
    failure = cpu.reg_read(UC_X86_REG_EAX)
    if failure:
        raise ValueError(f"i386 test failed at tests/checks.c:{failure}")
    print("i386 (32-bit): vm, integration, model-based OK")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("executable", type=Path)
    try:
        check(parser.parse_args().executable)
    except (OSError, ValueError) as error:
        parser.exit(1, f"{error}\n")
