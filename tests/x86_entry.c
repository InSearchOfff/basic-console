#include "checks.h"

int architecture_probe(void)
{
    int failure = check_vm();
    if (failure != 0) return failure;
    failure = check_story();
    if (failure != 0) return failure;
    return check_model();
}
