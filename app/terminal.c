#include <stdio.h>
#include <string.h>
#include "relay.h"

int main(void)
{
    RelayGame game;
    char input[64], text[RELAY_TEXT_SIZE];
    if (!relay_open(&game)) {
        fputs("Unable to start Lua rules.\n", stderr);
        return 1;
    }

    int result = 0;
    puts("POLAR SIGNAL");
    puts("W/A/S/D + Enter: move. Q: quit.");
    for (;;) {
        relay_render(&game, text);
        fputs(text, stdout);
        if (relay_finished(&game)) break;
        fputs("> ", stdout);
        fflush(stdout);
        if (!fgets(input, sizeof input, stdin)) break;
        if (!strchr(input, '\n') && !feof(stdin)) {
            int rest;
            do rest = getchar(); while (rest != '\n' && rest != EOF);
        }
        unsigned char key = (unsigned char)input[0];
        if (key >= 'A' && key <= 'Z') key = (unsigned char)(key - 'A' + 'a');
        if (key == 'q') break;
        if (!relay_step(&game, key)) {
            fputs("Lua rules error.\n", stderr);
            result = 1;
            break;
        }
    }

    relay_close(&game);
    if (fflush(stdout) == EOF) result = 1;
    return result;
}
