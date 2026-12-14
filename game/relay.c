#include <stdlib.h>
#include "relay.h"
#include "lua.h"
#include "lauxlib.h"
#include "relay_script.h"

static bool read_value(lua_State *lua, int max, int *out)
{
    int is_integer;
    lua_Integer value = lua_tointegerx(lua, -1, &is_integer);
    lua_pop(lua, 1);
    if (!is_integer || value < 0 || value > max) return false;
    *out = (int)value;
    return true;
}

static bool read_field(lua_State *lua, const char *name, int max, int *out)
{
    lua_getfield(lua, -1, name);
    return read_value(lua, max, out);
}

static bool read_state(lua_State *lua, RelayState *state)
{
    if (!lua_istable(lua, -1)) return false;
    if (!read_field(lua, "x", RELAY_WIDTH - 1, &state->x) ||
        !read_field(lua, "y", RELAY_HEIGHT - 1, &state->y) ||
        !read_field(lua, "energy", 65535, &state->energy) ||
        !read_field(lua, "signals", RELAY_TILES, &state->signals) ||
        !read_field(lua, "status", RELAY_LOST, &state->status) ||
        !read_field(lua, "message", RELAY_UNKNOWN, &state->message)) return false;

    lua_getfield(lua, -1, "board");
    bool valid = lua_istable(lua, -1);
    for (int i = 0; valid && i < RELAY_TILES; ++i) {
        lua_rawgeti(lua, -1, i + 1);
        valid = read_value(lua, RELAY_EXIT, &state->board[i]);
    }
    lua_pop(lua, 1);
    return valid;
}

static void push_rule(RelayGame *game, const char *name)
{
    lua_rawgeti(game->lua, LUA_REGISTRYINDEX, game->rules_ref);
    lua_getfield(game->lua, -1, name);
    lua_remove(game->lua, -2);
}

static void *resize(void *host, void *memory, size_t old_size, size_t new_size)
{
    (void)host;
    (void)old_size;
    if (new_size == 0) {
        free(memory);
        return NULL;
    }
    return realloc(memory, new_size);
}

bool relay_open(RelayGame *game)
{
    /* The embedded rules use fixed keys and accept only single characters. */
    game->lua = lua_newstate(resize, NULL, 0);
    if (!game->lua) return false;
    game->state_ref = LUA_NOREF;
    lua_State *lua = game->lua;

    /* Rules use Lua's language primitives. No standard libraries are opened. */
    if (luaL_loadbufferx(lua, (const char *)relay_script, sizeof relay_script, "@relay.lua", "t") == LUA_OK &&
        lua_pcall(lua, 0, 1, 0) == LUA_OK && lua_istable(lua, -1)) {
        game->rules_ref = luaL_ref(lua, LUA_REGISTRYINDEX);
        if (relay_reset(game)) return true;
    }
    relay_close(game);
    return false;
}

void relay_close(RelayGame *game)
{
    if (game->lua) lua_close(game->lua);
    game->lua = NULL;
}

bool relay_reset(RelayGame *game)
{
    lua_State *lua = game->lua;
    int top = lua_gettop(lua);
    RelayState state;
    push_rule(game, "initial");
    bool ok = lua_pcall(lua, 0, 1, 0) == LUA_OK && read_state(lua, &state);
    if (ok) {
        luaL_unref(lua, LUA_REGISTRYINDEX, game->state_ref);
        game->state_ref = luaL_ref(lua, LUA_REGISTRYINDEX);
        game->state = state;
    }
    lua_settop(lua, top);
    return ok;
}

bool relay_step(RelayGame *game, unsigned char key)
{
    lua_State *lua = game->lua;
    int top = lua_gettop(lua);
    char input = (char)key;
    push_rule(game, "move");
    lua_rawgeti(lua, LUA_REGISTRYINDEX, game->state_ref);
    lua_pushlstring(lua, &input, 1);
    bool ok = lua_pcall(lua, 2, 0, 0) == LUA_OK;
    if (ok) {
        RelayState state;
        lua_rawgeti(lua, LUA_REGISTRYINDEX, game->state_ref);
        ok = read_state(lua, &state);
        if (ok) game->state = state;
    }
    lua_settop(lua, top);
    return ok;
}

bool relay_finished(const RelayGame *game)
{
    return game->state.status != RELAY_PLAYING;
}
