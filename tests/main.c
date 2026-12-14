#include <stdio.h>
#include <string.h>
#include "checks.h"

int main(int argc, char **argv)
{
    if (argc != 2) return 2;

    int result;
    if (strcmp(argv[1], "vm") == 0) result = check_vm();
    else if (strcmp(argv[1], "story") == 0) result = check_story();
    else if (strcmp(argv[1], "model") == 0) result = check_model();
    else return 2;

    if (result != 0) {
        fprintf(stderr, "%s: test failed at tests/checks.c:%d\n", argv[1], result);
        return 1;
    }
    printf("%s: OK\n", argv[1]);
    return 0;
}
