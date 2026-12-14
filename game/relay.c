#define RELAY_RULES_IMPLEMENTATION
#include "relay.h"

static bool run_rules(Vm *game, size_t entry)
{
    size_t count = sizeof relay_code / sizeof relay_code[0];
    return vm_run(game, relay_code, count, entry) == VM_OK;
}

bool relay_reset(Vm *game)
{
    for (size_t i = 0; i < VM_CELLS; ++i) game->cell[i] = 0;
    return run_rules(game, RULE_BOOT);
}

bool relay_step(Vm *game, unsigned char key)
{
    game->cell[RULE_KEY] = key;
    return run_rules(game, RULE_TURN);
}

bool relay_finished(const Vm *game)
{
    return game->cell[RULE_STATUS] != RULE_PLAYING;
}

static char *append(char *out, const char *text)
{
    while (*text) *out++ = *text++;
    return out;
}

static char *append_number(char *out, unsigned value)
{
    char reversed[5];
    unsigned count = 0;
    do {
        reversed[count++] = (char)('0' + value % 10);
        value /= 10;
    } while (value);
    while (count != 0) *out++ = reversed[--count];
    return out;
}

void relay_render(const Vm *game, char text[RELAY_TEXT_SIZE])
{
    static const char *const messages[] = {
        [RULE_READY] = "Collect both beacons (*) and reach the station (E).",
        [RULE_MOVED] = "One unit of energy used.",
        [RULE_BLOCKED] = "Blocked. Energy unchanged.",
        [RULE_LOCKED] = "Station locked. Collect both beacons first.",
        [RULE_FOUND] = "Beacon collected.",
        [RULE_WIN] = "Signal sent. You win!",
        [RULE_LOSE] = "Energy depleted. Mission failed.",
        [RULE_UNKNOWN] = "Use W, A, S or D.",
    };
    static const char tiles[] = ".#*E";
    char *out = text;
    for (unsigned y = 0; y < RULE_HEIGHT; ++y) {
        for (unsigned x = 0; x < RULE_WIDTH; ++x) {
            unsigned index = RULE_BOARD + y * RULE_WIDTH + x;
            unsigned tile = game->cell[index];
            bool player = x == game->cell[RULE_X] && y == game->cell[RULE_Y];
            *out++ = player ? '@' : tiles[tile];
            *out++ = ' ';
        }
        *out++ = '\n';
    }
    out = append(out, "\nEnergy: ");
    out = append_number(out, game->cell[RULE_ENERGY]);
    out = append(out, "  Beacons: ");
    out = append_number(out, game->cell[RULE_SIGNALS]);
    out = append(out, "/2\n");
    out = append(out, messages[game->cell[RULE_MESSAGE]]);
    *out++ = '\n';
    *out = '\0';
}
