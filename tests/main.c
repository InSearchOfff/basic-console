#include <stdio.h>
#include <string.h>
#include "checks.h"

int main(int argc, char **argv)
{
    if (argc != 2) return 2;

    int (*check)(RelayGame *);
    if (strcmp(argv[1], "lua") == 0) check = check_lua;
    else if (strcmp(argv[1], "story") == 0) check = check_story;
    else if (strcmp(argv[1], "model") == 0) check = check_model;
    else return 2;

    RelayGame game;
    if (!relay_open(&game)) {
        fputs("Unable to start Lua rules.\n", stderr);
        return 1;
    }
    int result = check(&game);
    relay_close(&game);
    if (result != 0) {
        fprintf(stderr, "%s: test failed at tests/checks.c:%d\n", argv[1], result);
        return 1;
    }
    printf("%s: OK\n", argv[1]);
    return fflush(stdout) == EOF;
}
