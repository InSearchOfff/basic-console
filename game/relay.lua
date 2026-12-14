-- Tile, status and message values are shared with the C adapter in relay.h.
local EMPTY, WALL, BEACON, EXIT = 0, 1, 2, 3
local PLAYING, WON, LOST = 0, 1, 2
local READY, MOVED, BLOCKED, LOCKED, FOUND, WIN, LOSE, UNKNOWN = 0, 1, 2, 3, 4, 5, 6, 7
local WIDTH, HEIGHT = 5, 5

local directions = {
    w = {0, -1}, a = {-1, 0}, s = {0, 1}, d = {1, 0},
}

local function initial()
    return {
        x = 0, y = 2, energy = 12, signals = 0,
        status = PLAYING, message = READY,
        board = {
            EMPTY, EMPTY, WALL,  EMPTY, BEACON,
            EMPTY, WALL,  EMPTY, EMPTY, EMPTY,
            EMPTY, EMPTY, EMPTY, WALL,  EMPTY,
            EMPTY, EMPTY, BEACON, EMPTY, EMPTY,
            WALL,  EMPTY, EMPTY, EMPTY, EXIT,
        },
    }
end

local function move(state, key)
    if state.status ~= PLAYING then return end
    local direction = directions[key]
    if not direction then
        state.message = UNKNOWN
        return
    end

    local x, y = state.x + direction[1], state.y + direction[2]
    if x < 0 or x >= WIDTH or y < 0 or y >= HEIGHT then
        state.message = BLOCKED
        return
    end

    local index = y * WIDTH + x + 1
    local tile = state.board[index]
    if tile == WALL then
        state.message = BLOCKED
        return
    end
    if tile == EXIT and state.signals < 2 then
        state.message = LOCKED
        return
    end

    state.x, state.y = x, y
    state.energy = state.energy - 1
    state.message = MOVED
    if tile == BEACON then
        state.board[index] = EMPTY
        state.signals = state.signals + 1
        state.message = FOUND
    end
    if tile == EXIT then
        state.status, state.message = WON, WIN
    elseif state.energy == 0 then
        state.status, state.message = LOST, LOSE
    end
end

return { initial = initial, move = move }
