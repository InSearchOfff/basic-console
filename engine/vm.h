#ifndef RELAY_VM_H
#define RELAY_VM_H

#include <stddef.h>
#include <stdint.h>

enum { VM_CELLS = 64 };

typedef enum {
    OP_PUSH, OP_LOAD, OP_STORE, OP_PEEK, OP_POKE,
    OP_ADD, OP_MUL, OP_EQ, OP_GE, OP_JMP, OP_JZ, OP_JNZ, OP_HALT
} VmOp;

typedef struct {
    VmOp op;
    uint16_t arg;
} Instruction;

typedef struct {
    uint16_t cell[VM_CELLS];
} Vm;

typedef enum {
    VM_OK, VM_BAD_ADDRESS, VM_BAD_STACK, VM_BAD_INSTRUCTION, VM_STEP_LIMIT
} VmResult;

VmResult vm_run(Vm *vm, const Instruction *code, size_t count, size_t pc);

#endif
