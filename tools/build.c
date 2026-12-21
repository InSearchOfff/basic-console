#include <errno.h>
#include <stdbool.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>
#include "web_page.h"

#ifdef _WIN32
#include <direct.h>
#else
#include <sys/types.h>
#endif

static bool make_directory(const char *path)
{
#ifdef _WIN32
    if (_mkdir(path) == 0) return true;
#else
    if (mkdir(path, 0777) == 0) return true;
#endif
    if (errno == EEXIST) {
        struct stat info;
        if (stat(path, &info) == 0 && S_ISDIR(info.st_mode)) return true;
        errno = ENOTDIR;
    }
    perror(path);
    return false;
}

/* Make passes relative paths under build/. */
static bool make_parents(char *path)
{
    for (char *part = path + 1; *part; ++part) {
        if (*part != '/' && *part != '\\') continue;
        char separator = *part;
        *part = '\0';
        bool ok = make_directory(path);
        *part = separator;
        if (!ok) return false;
    }
    return make_directory(path);
}

static void write_bytes(FILE *source, FILE *output)
{
    unsigned column = 0;
    for (int byte; (byte = fgetc(source)) != EOF;) {
        if (column == 0) fputs("    ", output);
        fprintf(output, "%d,", byte);
        column = (column + 1) % 16;
        fputc(column == 0 ? '\n' : ' ', output);
    }
    if (column != 0) fputc('\n', output);
}

int main(int argc, char **argv)
{
    if (argc == 3 && strcmp(argv[1], "mkdir") == 0) {
        return argv[2][0] != '\0' && make_parents(argv[2]) ? EXIT_SUCCESS : EXIT_FAILURE;
    }
    bool web_page = argc == 4 && strcmp(argv[1], "web-page") == 0;
    if (argc != 4 || (!web_page && strcmp(argv[1], "embed-lua") != 0)) {
        fputs("Usage: build-tool mkdir DIRECTORY | embed-lua|web-page SOURCE OUTPUT\n", stderr);
        return EXIT_FAILURE;
    }

    FILE *source = fopen(argv[2], "rb");
    if (!source) {
        perror(argv[2]);
        return EXIT_FAILURE;
    }
    FILE *output = fopen(argv[3], "wb");
    if (!output) {
        perror(argv[3]);
        fclose(source);
        return EXIT_FAILURE;
    }

    if (web_page) {
        fputs(web_page_head, output);
        fputs("const polarWasm = new Uint8Array([\n", output);
        write_bytes(source, output);
        fputs("]);\n", output);
        fputs(web_page_script, output);
    } else {
        fputs("/* Generated from game/relay.lua. */\nstatic const unsigned char relay_script[] = {\n",
              output);
        write_bytes(source, output);
        fputs("};\n", output);
    }

    bool ok = !ferror(source) && !ferror(output);
    if (fclose(output) != 0) ok = false;
    fclose(source);
    if (!ok) fprintf(stderr, "Cannot write %s from %s\n", argv[3], argv[2]);
    return ok ? EXIT_SUCCESS : EXIT_FAILURE;
}
