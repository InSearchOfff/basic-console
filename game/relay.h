#ifndef POLAR_RELAY_H
#define POLAR_RELAY_H

#include <stdbool.h>

enum {
    RELAY_WIDTH = 5, RELAY_HEIGHT = 5,
    RELAY_TILES = RELAY_WIDTH * RELAY_HEIGHT, RELAY_TEXT_SIZE = 512
};

enum { RELAY_EMPTY, RELAY_WALL, RELAY_BEACON, RELAY_EXIT };
enum { RELAY_PLAYING, RELAY_WON, RELAY_LOST };
enum {
    RELAY_READY, RELAY_MOVED, RELAY_BLOCKED, RELAY_LOCKED,
    RELAY_FOUND, RELAY_WIN, RELAY_LOSE, RELAY_UNKNOWN
};

typedef struct {
    int x, y, energy, signals, status, message;
    int board[RELAY_TILES];
} RelayState;

struct lua_State;

typedef struct {
    struct lua_State *lua;
    int rules_ref;
    int state_ref;
    RelayState state;
} RelayGame;

bool relay_open(RelayGame *game);
void relay_close(RelayGame *game);
bool relay_reset(RelayGame *game);
bool relay_step(RelayGame *game, unsigned char key);
bool relay_finished(const RelayGame *game);
void relay_render(const RelayGame *game, char text[RELAY_TEXT_SIZE]);

#endif
