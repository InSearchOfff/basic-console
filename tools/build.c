#include <errno.h>
#include <stdbool.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>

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

static void copy_file(FILE *source, FILE *output)
{
    unsigned char buffer[8192];
    size_t size;
    while ((size = fread(buffer, 1, sizeof buffer, source)) != 0) {
        if (fwrite(buffer, 1, size, output) != size) break;
    }
}

static void write_array(FILE *source, FILE *output, bool javascript)
{
    fputs(javascript
        ? "globalThis.polarWasm = new Uint8Array([\n"
        : "/* Generated from game/relay.lua. */\nstatic const unsigned char relay_script[] = {\n",
        output);
    unsigned column = 0;
    for (int byte; (byte = fgetc(source)) != EOF;) {
        if (column == 0) fputs("    ", output);
        fprintf(output, "%d,", byte);
        column = (column + 1) % 16;
        fputc(column == 0 ? '\n' : ' ', output);
    }
    if (column != 0) fputc('\n', output);
    fputs(javascript ? "]);\n" : "};\n", output);
}

int main(int argc, char **argv)
{
    if (argc == 3 && strcmp(argv[1], "mkdir") == 0) {
        return argv[2][0] != '\0' && make_parents(argv[2]) ? EXIT_SUCCESS : EXIT_FAILURE;
    }
    if (argc != 4 || (strcmp(argv[1], "copy") != 0 &&
                     strcmp(argv[1], "embed-lua") != 0 &&
                     strcmp(argv[1], "embed-wasm") != 0)) {
        fputs("Usage: build-tool mkdir DIRECTORY | copy|embed-lua|embed-wasm SOURCE OUTPUT\n", stderr);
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

    if (strcmp(argv[1], "copy") == 0) copy_file(source, output);
    else write_array(source, output, strcmp(argv[1], "embed-wasm") == 0);

    bool ok = !ferror(source) && !ferror(output);
    if (fclose(output) != 0) ok = false;
    fclose(source);
    if (!ok) fprintf(stderr, "Cannot write %s from %s\n", argv[3], argv[2]);
    return ok ? EXIT_SUCCESS : EXIT_FAILURE;
}
