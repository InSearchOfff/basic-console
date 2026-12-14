; Polar Signal. Each action starts at turn with a fresh stack.
; Cells survive between actions. The board occupies cells 32 to 56.
.const WIDTH 5
.const HEIGHT 5
.const X 0
.const Y 1
.const ENERGY 2
.const SIGNALS 3
.const STATUS 4
.const MESSAGE 5
.const KEY 6
.const NEXT_X 7
.const NEXT_Y 8
.const ADDRESS 9
.const TILE 10
.const BOARD 32

.const EMPTY 0
.const WALL 1
.const BEACON 2
.const EXIT 3

.const PLAYING 0
.const WON 1
.const LOST 2
.const READY 0
.const MOVED 1
.const BLOCKED 2
.const LOCKED 3
.const FOUND 4
.const WIN 5
.const LOSE 6
.const UNKNOWN 7

boot:
    PUSH 2
    STORE Y
    PUSH 12
    STORE ENERGY
    ; Board, row by row: ..#.* / .#... / ...#. / ..*.. / #...E
    PUSH WALL
    STORE 34
    PUSH BEACON
    STORE 36
    PUSH WALL
    STORE 38
    PUSH WALL
    STORE 45
    PUSH BEACON
    STORE 49
    PUSH WALL
    STORE 52
    PUSH EXIT
    STORE 56
    HALT

turn:
    LOAD STATUS
    JNZ done
    LOAD X
    STORE NEXT_X
    LOAD Y
    STORE NEXT_Y

    LOAD KEY
    PUSH 'w'
    EQ
    JNZ up
    LOAD KEY
    PUSH 's'
    EQ
    JNZ down
    LOAD KEY
    PUSH 'a'
    EQ
    JNZ left
    LOAD KEY
    PUSH 'd'
    EQ
    JNZ right
    PUSH UNKNOWN
    JMP report

up:
    LOAD Y
    PUSH 65535
    ADD
    STORE NEXT_Y
    JMP check
down:
    LOAD Y
    PUSH 1
    ADD
    STORE NEXT_Y
    JMP check
left:
    LOAD X
    PUSH 65535
    ADD
    STORE NEXT_X
    JMP check
right:
    LOAD X
    PUSH 1
    ADD
    STORE NEXT_X

check:
    ; Unsigned 16-bit decrement wraps at zero. The same check catches both edges.
    LOAD NEXT_X
    PUSH WIDTH
    GE
    JNZ blocked
    LOAD NEXT_Y
    PUSH HEIGHT
    GE
    JNZ blocked

    PUSH BOARD
    LOAD NEXT_Y
    PUSH WIDTH
    MUL
    LOAD NEXT_X
    ADD
    ADD
    STORE ADDRESS
    LOAD ADDRESS
    PEEK
    STORE TILE

    LOAD TILE
    PUSH WALL
    EQ
    JNZ blocked
    LOAD TILE
    PUSH EXIT
    EQ
    JZ move
    LOAD SIGNALS
    PUSH 2
    EQ
    JZ locked

move:
    LOAD NEXT_X
    STORE X
    LOAD NEXT_Y
    STORE Y
    LOAD ENERGY
    PUSH 65535
    ADD
    STORE ENERGY
    PUSH MOVED
    STORE MESSAGE
    LOAD TILE
    PUSH BEACON
    EQ
    JZ finish
    LOAD SIGNALS
    PUSH 1
    ADD
    STORE SIGNALS
    LOAD ADDRESS
    PUSH EMPTY
    POKE
    PUSH FOUND
    STORE MESSAGE

finish:
    LOAD TILE
    PUSH EXIT
    EQ
    JNZ win
    LOAD ENERGY
    JZ lose
    JMP done

blocked:
    PUSH BLOCKED
    JMP report
locked:
    PUSH LOCKED
    JMP report
win:
    PUSH WON
    STORE STATUS
    PUSH WIN
    JMP report
lose:
    PUSH LOST
    STORE STATUS
    PUSH LOSE
report:
    STORE MESSAGE
done:
    HALT
