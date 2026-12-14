#include "relay.h"

static RelayGame game;
static char text[RELAY_TEXT_SIZE];

int web_reset(void)
{
    return game.lua ? relay_reset(&game) : relay_open(&game);
}

int web_key(unsigned char key) { return relay_step(&game, key); }
int web_finished(void) { return relay_finished(&game); }

const char *web_render(void)
{
    relay_render(&game, text);
    return text;
}
