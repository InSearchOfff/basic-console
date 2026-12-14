#ifndef POLAR_RELAY_H
#define POLAR_RELAY_H

#include <stdbool.h>
#include "vm.h"
#include "rules.h"

enum { RELAY_TEXT_SIZE = 512 };

bool relay_reset(Vm *game);
bool relay_step(Vm *game, unsigned char key);
bool relay_finished(const Vm *game);
void relay_render(const Vm *game, char text[RELAY_TEXT_SIZE]);

#endif
