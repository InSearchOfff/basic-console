#include "vm.h"

enum { STACK_SIZE = 16, STEP_LIMIT = 256 };

static uint16_t calculate(VmOp op, uint16_t left, uint16_t right)
{
    switch (op) {
    case OP_ADD: return (uint16_t)((uint32_t)left + right);
    case OP_MUL: return (uint16_t)((uint32_t)left * right);
    case OP_EQ: return left == right;
    case OP_GE: return left >= right;
    default: return 0;
    }
}

VmResult vm_run(Vm *vm, const Instruction *code, size_t count, size_t pc)
{
    uint16_t stack[STACK_SIZE];
    size_t top = 0;

    for (unsigned step = 0; step < STEP_LIMIT; ++step) {
        if (pc >= count) return VM_BAD_ADDRESS;
        Instruction instruction = code[pc++];
        uint16_t arg = instruction.arg;

        switch (instruction.op) {
        case OP_PUSH:
        case OP_LOAD:
            if (top == STACK_SIZE) return VM_BAD_STACK;
            if (instruction.op == OP_LOAD) {
                if (arg >= VM_CELLS) return VM_BAD_ADDRESS;
                arg = vm->cell[arg];
            }
            stack[top++] = arg;
            break;
        case OP_STORE:
            if (arg >= VM_CELLS) return VM_BAD_ADDRESS;
            if (top == 0) return VM_BAD_STACK;
            vm->cell[arg] = stack[--top];
            break;
        case OP_PEEK:
            if (top == 0) return VM_BAD_STACK;
            arg = stack[top - 1];
            if (arg >= VM_CELLS) return VM_BAD_ADDRESS;
            stack[top - 1] = vm->cell[arg];
            break;
        case OP_POKE:
            if (top < 2) return VM_BAD_STACK;
            if (stack[top - 2] >= VM_CELLS) return VM_BAD_ADDRESS;
            vm->cell[stack[top - 2]] = stack[top - 1];
            top -= 2;
            break;
        case OP_ADD:
        case OP_MUL:
        case OP_EQ:
        case OP_GE:
            if (top < 2) return VM_BAD_STACK;
            stack[top - 2] = calculate(instruction.op, stack[top - 2], stack[top - 1]);
            --top;
            break;
        case OP_JMP:
            pc = arg;
            break;
        case OP_JZ:
        case OP_JNZ:
            if (top == 0) return VM_BAD_STACK;
            if ((stack[--top] != 0) == (instruction.op == OP_JNZ)) pc = arg;
            break;
        case OP_HALT:
            return top == 0 ? VM_OK : VM_BAD_STACK;
        default:
            return VM_BAD_INSTRUCTION;
        }
    }
    return VM_STEP_LIMIT;
}
