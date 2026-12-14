#include <stdio.h>
#include <string.h>
#include "relay.h"

int main(void)
{
    Vm game;
    char input[64], text[RELAY_TEXT_SIZE];
    if (!relay_reset(&game)) return 1;

    puts("POLAR SIGNAL");
    puts("W/A/S/D + Enter: move. Q: quit.");
    for (;;) {
        relay_render(&game, text);
        fputs(text, stdout);
        if (relay_finished(&game)) return fflush(stdout) == EOF;
        fputs("> ", stdout);
        fflush(stdout);
        if (!fgets(input, sizeof input, stdin)) return 0;
        if (!strchr(input, '\n') && !feof(stdin)) {
            int rest;
            do rest = getchar(); while (rest != '\n' && rest != EOF);
        }
        unsigned char key = (unsigned char)input[0];
        if (key >= 'A' && key <= 'Z') key = (unsigned char)(key - 'A' + 'a');
        if (key == 'q') return 0;
        if (!relay_step(&game, key)) {
            fputs("Virtual machine error.\n", stderr);
            return 1;
        }
    }
}
