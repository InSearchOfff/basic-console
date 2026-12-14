cmake_minimum_required(VERSION 3.18)
project(polar_signal LANGUAGES C)

set(CMAKE_C_STANDARD 17)
set(CMAKE_C_STANDARD_REQUIRED ON)
set(CMAKE_C_EXTENSIONS OFF)

find_package(Python3 REQUIRED COMPONENTS Interpreter)
set(rules "${CMAKE_CURRENT_BINARY_DIR}/generated/rules.h")
add_custom_command(
    OUTPUT "${rules}"
    COMMAND "${Python3_EXECUTABLE}" "${CMAKE_CURRENT_SOURCE_DIR}/tools/assemble.py"
            "${CMAKE_CURRENT_SOURCE_DIR}/game/relay.asm" "${rules}"
    DEPENDS tools/assemble.py game/relay.asm
    VERBATIM
)
add_custom_target(relay_rules DEPENDS "${rules}")

add_library(relay_core STATIC engine/vm.c game/relay.c "${rules}")
add_dependencies(relay_core relay_rules)
target_include_directories(relay_core PUBLIC engine game "${CMAKE_CURRENT_BINARY_DIR}/generated")

add_executable(polar-signal app/terminal.c)
target_link_libraries(polar-signal PRIVATE relay_core)

include(CTest)
if(BUILD_TESTING)
    add_executable(relay-tests tests/main.c tests/checks.c)
    target_link_libraries(relay-tests PRIVATE relay_core)
    add_test(NAME vm_unit COMMAND relay-tests vm)
    add_test(NAME game_integration COMMAND relay-tests story)
    add_test(NAME model_based COMMAND relay-tests model)
endif()

option(POLAR_WEB "Build the WebAssembly version with Zig" OFF)
option(POLAR_WINDOWS_X86 "Cross-compile Windows x86 with Zig" OFF)
option(POLAR_X86_PROBE "Build a freestanding i386 executable with the same tests" OFF)
if(POLAR_WEB OR POLAR_WINDOWS_X86 OR POLAR_X86_PROBE)
    find_program(ZIG_EXECUTABLE NAMES zig REQUIRED)
    set(cross_flags -std=c17 -O2
        "-I${CMAKE_CURRENT_SOURCE_DIR}/engine"
        "-I${CMAKE_CURRENT_SOURCE_DIR}/game"
        "-I${CMAKE_CURRENT_BINARY_DIR}/generated")
    set(cross_sources "${CMAKE_CURRENT_SOURCE_DIR}/engine/vm.c"
                      "${CMAKE_CURRENT_SOURCE_DIR}/game/relay.c")
endif()

if(POLAR_WEB)
    set(web_dir "${CMAKE_CURRENT_BINARY_DIR}/web")
    add_custom_command(
        OUTPUT "${web_dir}/polar.wasm" "${web_dir}/index.html" "${web_dir}/app.mjs"
        COMMAND "${CMAKE_COMMAND}" -E make_directory "${web_dir}"
        COMMAND "${ZIG_EXECUTABLE}" cc -target wasm32-freestanding
                ${cross_flags} -ffreestanding -fno-builtin -nostdlib -Wl,--no-entry
                -Wl,--export-memory -Wl,--export=web_reset -Wl,--export=web_key
                -Wl,--export=web_render -Wl,--export=web_finished
                ${cross_sources} "${CMAKE_CURRENT_SOURCE_DIR}/app/web.c" -o "${web_dir}/polar.wasm"
        COMMAND "${CMAKE_COMMAND}" -E copy "${CMAKE_CURRENT_SOURCE_DIR}/web/index.html" "${web_dir}/index.html"
        COMMAND "${CMAKE_COMMAND}" -E copy "${CMAKE_CURRENT_SOURCE_DIR}/web/app.mjs" "${web_dir}/app.mjs"
        DEPENDS "${rules}" engine/vm.c engine/vm.h game/relay.c game/relay.h app/web.c web/index.html web/app.mjs
        VERBATIM
    )
    add_custom_target(polar-web DEPENDS "${web_dir}/polar.wasm" "${web_dir}/index.html" "${web_dir}/app.mjs")
    add_dependencies(polar-web relay_rules)
endif()

if(POLAR_WINDOWS_X86)
    set(windows_dir "${CMAKE_CURRENT_BINARY_DIR}/windows-x86")
    add_custom_command(
        OUTPUT "${windows_dir}/polar-signal.exe"
        COMMAND "${CMAKE_COMMAND}" -E make_directory "${windows_dir}"
        COMMAND "${ZIG_EXECUTABLE}" cc -target x86-windows-gnu ${cross_flags}
                ${cross_sources} "${CMAKE_CURRENT_SOURCE_DIR}/app/terminal.c"
                -o "${windows_dir}/polar-signal.exe"
        DEPENDS "${rules}" engine/vm.c engine/vm.h game/relay.c game/relay.h app/terminal.c
        VERBATIM
    )
    add_custom_target(polar-windows-x86 DEPENDS "${windows_dir}/polar-signal.exe")
    add_dependencies(polar-windows-x86 relay_rules)
endif()

if(POLAR_X86_PROBE)
    set(probe "${CMAKE_CURRENT_BINARY_DIR}/relay-x86.elf")
    add_custom_command(
        OUTPUT "${probe}"
        COMMAND "${ZIG_EXECUTABLE}" cc -target x86-freestanding ${cross_flags}
                -ffreestanding -fno-builtin -nostdlib -static
                -Wl,-e,architecture_probe
                ${cross_sources} "${CMAKE_CURRENT_SOURCE_DIR}/tests/checks.c"
                "${CMAKE_CURRENT_SOURCE_DIR}/tests/x86_entry.c" -o "${probe}"
        DEPENDS "${rules}" engine/vm.c engine/vm.h game/relay.c game/relay.h
                tests/checks.c tests/checks.h tests/x86_entry.c
        VERBATIM
    )
    add_custom_target(polar-x86-probe DEPENDS "${probe}")
    add_dependencies(polar-x86-probe relay_rules)
endif()
