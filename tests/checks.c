#include "checks.h"
#include "relay.h"

#define CHECK(condition) do { if (!(condition)) return __LINE__; } while (0)
#define LENGTH(array) (sizeof (array) / sizeof (array)[0])

int check_vm(void)
{
    Vm vm = {{0}};
    const Instruction arithmetic[] = {
        {OP_PUSH, 65535}, {OP_PUSH, 1}, {OP_ADD, 0}, {OP_STORE, 0},
        {OP_PUSH, 4}, {OP_PUSH, 7}, {OP_MUL, 0}, {OP_STORE, 1}, {OP_HALT, 0},
    };
    const Instruction underflow[] = {{OP_ADD, 0}};
    const Instruction bad_address[] = {{OP_LOAD, VM_CELLS}};
    const Instruction bad_jump[] = {{OP_JMP, 1}};
    const Instruction endless[] = {{OP_JMP, 0}};

    CHECK(vm_run(&vm, arithmetic, LENGTH(arithmetic), 0) == VM_OK);
    CHECK(vm.cell[0] == 0 && vm.cell[1] == 28);
    CHECK(vm_run(&vm, underflow, LENGTH(underflow), 0) == VM_BAD_STACK);
    CHECK(vm_run(&vm, bad_address, LENGTH(bad_address), 0) == VM_BAD_ADDRESS);
    CHECK(vm_run(&vm, bad_jump, LENGTH(bad_jump), 0) == VM_BAD_ADDRESS);
    CHECK(vm_run(&vm, endless, LENGTH(endless), 0) == VM_STEP_LIMIT);
    return 0;
}

static bool apply(Vm *game, const char *keys)
{
    for (; *keys; ++keys) if (!relay_step(game, (unsigned char)*keys)) return false;
    return true;
}

int check_story(void)
{
    Vm game;
    CHECK(relay_reset(&game));
    CHECK(apply(&game, "aw"));
    CHECK(game.cell[RULE_ENERGY] == 11);
    CHECK(apply(&game, "d"));
    CHECK(game.cell[RULE_MESSAGE] == RULE_BLOCKED && game.cell[RULE_ENERGY] == 11);

    CHECK(relay_reset(&game));
    CHECK(apply(&game, "sddsdd"));
    CHECK(game.cell[RULE_MESSAGE] == RULE_LOCKED && game.cell[RULE_SIGNALS] == 1);
    CHECK(game.cell[RULE_X] == 3 && game.cell[RULE_Y] == 4);
    CHECK(game.cell[RULE_ENERGY] == 7);

    CHECK(relay_reset(&game));
    CHECK(apply(&game, "ddsddwwwssss"));
    CHECK(game.cell[RULE_STATUS] == RULE_WON && game.cell[RULE_ENERGY] == 0);
    CHECK(game.cell[RULE_SIGNALS] == 2);
    CHECK(apply(&game, "w"));
    CHECK(game.cell[RULE_STATUS] == RULE_WON && game.cell[RULE_Y] == 4);

    CHECK(relay_reset(&game));
    CHECK(apply(&game, "dadadadadada"));
    CHECK(game.cell[RULE_STATUS] == RULE_LOST && game.cell[RULE_ENERGY] == 0);
    CHECK(game.cell[RULE_SIGNALS] == 0);
    return 0;
}

typedef struct {
    int x, y, energy, signals, status, message;
    bool collected[2];
} Model;

static const char terrain[5][6] = {"..#.*", ".#...", "...#.", "..*..", "#...E"};

static void model_step(Model *m, char key)
{
    if (m->status != RULE_PLAYING) return;
    int x = m->x;
    int y = m->y;
    switch (key) {
    case 'w': --y; break;
    case 's': ++y; break;
    case 'a': --x; break;
    case 'd': ++x; break;
    default: m->message = RULE_UNKNOWN; return;
    }

    if (x < 0 || x >= 5 || y < 0 || y >= 5 || terrain[y][x] == '#') {
        m->message = RULE_BLOCKED;
        return;
    }
    char target = terrain[y][x];
    if (target == 'E' && m->signals < 2) {
        m->message = RULE_LOCKED;
        return;
    }

    m->x = x;
    m->y = y;
    --m->energy;
    m->message = RULE_MOVED;
    if (target == '*') {
        unsigned beacon = y == 0 ? 0u : 1u;
        if (!m->collected[beacon]) {
            m->collected[beacon] = true;
            ++m->signals;
            m->message = RULE_FOUND;
        }
    }
    if (target == 'E') {
        m->status = RULE_WON;
        m->message = RULE_WIN;
    } else if (m->energy == 0) {
        m->status = RULE_LOST;
        m->message = RULE_LOSE;
    }
}

static int model_tile(const Model *m, int x, int y)
{
    switch (terrain[y][x]) {
    case '#': return RULE_WALL;
    case 'E': return RULE_EXIT;
    case '*': return m->collected[y == 0 ? 0 : 1] ? RULE_EMPTY : RULE_BEACON;
    default: return RULE_EMPTY;
    }
}

int check_model(void)
{
    static const char keys[] = "wwaassdd?";
    for (uint32_t seed = 1; seed <= 500; ++seed) {
        uint32_t random = seed;
        Vm vm;
        Model model = {.x = 0, .y = 2, .energy = 12};
        CHECK(relay_reset(&vm));
        for (unsigned step = 0; step < 32; ++step) {
            random = random * UINT32_C(1664525) + UINT32_C(1013904223);
            char key = keys[(random >> 16) % (sizeof keys - 1)];
            model_step(&model, key);
            CHECK(relay_step(&vm, (unsigned char)key));

            CHECK(vm.cell[RULE_X] == model.x && vm.cell[RULE_Y] == model.y);
            CHECK(vm.cell[RULE_ENERGY] == model.energy && vm.cell[RULE_SIGNALS] == model.signals);
            CHECK(vm.cell[RULE_STATUS] == model.status && vm.cell[RULE_MESSAGE] == model.message);
            for (int y = 0; y < 5; ++y) {
                for (int x = 0; x < 5; ++x) {
                    CHECK(vm.cell[RULE_BOARD + y * 5 + x] == model_tile(&model, x, y));
                }
            }
        }
    }
    return 0;
}
