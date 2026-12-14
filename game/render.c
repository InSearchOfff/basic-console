#include "relay.h"
#include <stdio.h>

void relay_render(const RelayGame *game, char text[RELAY_TEXT_SIZE])
{
    static const char *const messages[] = {
        [RELAY_READY] = "Collect both beacons (*) and reach the station (E).",
        [RELAY_MOVED] = "One unit of energy used.",
        [RELAY_BLOCKED] = "Blocked. Energy unchanged.",
        [RELAY_LOCKED] = "Station locked. Collect both beacons first.",
        [RELAY_FOUND] = "Beacon collected.",
        [RELAY_WIN] = "Signal sent. You win!",
        [RELAY_LOSE] = "Energy depleted. Mission failed.",
        [RELAY_UNKNOWN] = "Use W, A, S or D.",
    };
    static const char tiles[] = ".#*E";
    const RelayState *state = &game->state;
    char *out = text;
    for (int y = 0; y < RELAY_HEIGHT; ++y) {
        for (int x = 0; x < RELAY_WIDTH; ++x) {
            int tile = state->board[y * RELAY_WIDTH + x];
            *out++ = x == state->x && y == state->y ? '@' : tiles[tile];
            *out++ = ' ';
        }
        *out++ = '\n';
    }
    snprintf(out, RELAY_TEXT_SIZE - (size_t)(out - text), "\nEnergy: %d  Beacons: %d/2\n%s\n",
             state->energy, state->signals, messages[state->message]);
}
