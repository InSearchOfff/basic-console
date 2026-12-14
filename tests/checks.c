#include "checks.h"
#include <stdint.h>
#include <string.h>

#define CHECK(condition) do { if (!(condition)) return __LINE__; } while (0)

int check_lua(RelayGame *game)
{
    char text[RELAY_TEXT_SIZE];
    CHECK(game->state.x == 0 && game->state.y == 2);
    CHECK(game->state.energy == 12 && game->state.signals == 0);
    CHECK(relay_step(game, 0));
    CHECK(game->state.message == RELAY_UNKNOWN && game->state.energy == 12);
    CHECK(relay_step(game, 'd'));
    CHECK(game->state.x == 1 && game->state.energy == 11);
    CHECK(relay_reset(game));
    relay_render(game, text);
    CHECK(strstr(text, "Energy: 12  Beacons: 0/2") != NULL);
    CHECK(game->state.board[4] == RELAY_BEACON && game->state.board[17] == RELAY_BEACON);
    return 0;
}

static bool apply(RelayGame *game, const char *keys)
{
    for (; *keys; ++keys) if (!relay_step(game, (unsigned char)*keys)) return false;
    return true;
}

int check_story(RelayGame *game)
{
    CHECK(relay_reset(game));
    CHECK(apply(game, "aw"));
    CHECK(game->state.energy == 11);
    CHECK(apply(game, "d"));
    CHECK(game->state.message == RELAY_BLOCKED && game->state.energy == 11);

    CHECK(relay_reset(game));
    CHECK(apply(game, "sddsdd"));
    CHECK(game->state.message == RELAY_LOCKED && game->state.signals == 1);
    CHECK(game->state.x == 3 && game->state.y == 4);
    CHECK(game->state.energy == 7);

    CHECK(relay_reset(game));
    CHECK(apply(game, "ddsddwwwssss"));
    CHECK(game->state.status == RELAY_WON && game->state.energy == 0);
    CHECK(game->state.signals == 2);
    CHECK(apply(game, "w"));
    CHECK(game->state.status == RELAY_WON && game->state.y == 4);

    CHECK(relay_reset(game));
    CHECK(apply(game, "dadadadadada"));
    CHECK(game->state.status == RELAY_LOST && game->state.energy == 0);
    CHECK(game->state.signals == 0);
    return 0;
}

typedef struct {
    int x, y, energy, signals, status, message;
    bool collected[2];
} Model;

static const char terrain[5][6] = {"..#.*", ".#...", "...#.", "..*..", "#...E"};

static void model_step(Model *m, char key)
{
    if (m->status != RELAY_PLAYING) return;
    int x = m->x;
    int y = m->y;
    switch (key) {
    case 'w': --y; break;
    case 's': ++y; break;
    case 'a': --x; break;
    case 'd': ++x; break;
    default: m->message = RELAY_UNKNOWN; return;
    }

    if (x < 0 || x >= 5 || y < 0 || y >= 5 || terrain[y][x] == '#') {
        m->message = RELAY_BLOCKED;
        return;
    }
    char target = terrain[y][x];
    if (target == 'E' && m->signals < 2) {
        m->message = RELAY_LOCKED;
        return;
    }

    m->x = x;
    m->y = y;
    --m->energy;
    m->message = RELAY_MOVED;
    if (target == '*') {
        unsigned beacon = y == 0 ? 0u : 1u;
        if (!m->collected[beacon]) {
            m->collected[beacon] = true;
            ++m->signals;
            m->message = RELAY_FOUND;
        }
    }
    if (target == 'E') {
        m->status = RELAY_WON;
        m->message = RELAY_WIN;
    } else if (m->energy == 0) {
        m->status = RELAY_LOST;
        m->message = RELAY_LOSE;
    }
}

static int model_tile(const Model *m, int x, int y)
{
    switch (terrain[y][x]) {
    case '#': return RELAY_WALL;
    case 'E': return RELAY_EXIT;
    case '*': return m->collected[y == 0 ? 0 : 1] ? RELAY_EMPTY : RELAY_BEACON;
    default: return RELAY_EMPTY;
    }
}

int check_model(RelayGame *game)
{
    static const char keys[] = "wwaassdd?";
    for (uint32_t seed = 1; seed <= 500; ++seed) {
        uint32_t random = seed;
        Model model = {.x = 0, .y = 2, .energy = 12};
        CHECK(relay_reset(game));
        for (unsigned step = 0; step < 32; ++step) {
            random = random * UINT32_C(1664525) + UINT32_C(1013904223);
            char key = keys[(random >> 16) % (sizeof keys - 1)];
            model_step(&model, key);
            CHECK(relay_step(game, (unsigned char)key));

            CHECK(game->state.x == model.x && game->state.y == model.y);
            CHECK(game->state.energy == model.energy && game->state.signals == model.signals);
            CHECK(game->state.status == model.status && game->state.message == model.message);
            for (int y = 0; y < 5; ++y) {
                for (int x = 0; x < 5; ++x) {
                    CHECK(game->state.board[y * 5 + x] == model_tile(&model, x, y));
                }
            }
        }
    }
    return 0;
}
