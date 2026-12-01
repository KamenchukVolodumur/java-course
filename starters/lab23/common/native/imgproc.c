#include "imgproc.h"

/* TODO (stage 4). Build:
 *   Linux:   gcc -O2 -shared -fPIC -o libimgproc.so imgproc.c
 *   macOS:   clang -O2 -dynamiclib -o libimgproc.dylib imgproc.c
 *   Windows: cl /O2 /LD imgproc.c        (or MinGW: gcc -O2 -shared -o imgproc.dll imgproc.c)
 */

const char *imgproc_version(void) {
    return "imgproc 0.1";
}
