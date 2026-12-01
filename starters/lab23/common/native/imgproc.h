#ifndef IMGPROC_H
#define IMGPROC_H

#include <stdint.h>

#ifdef _WIN32
#define IMGPROC_API __declspec(dllexport)
#else
#define IMGPROC_API
#endif

typedef struct { uint8_t r, g, b, a; } Pixel;

typedef struct {
    int32_t width;
    int32_t height;
    uint8_t channels;
    Pixel  *data;
} Image;

typedef void (*progress_cb)(int percent);

/* box blur; calls cb every 10% of the rows; radius < 1 -> returns -1, otherwise 0 */
IMGPROC_API int blur(Image *img, int radius, progress_cb cb);

/* brightness histogram: out[(r + g + b) / 3]++ for every pixel */
IMGPROC_API void histogram(const Image *img, int32_t out[256]);

/* coordinates of the first pixel with the maximal r + g + b; returns 0 */
IMGPROC_API int brightest(const Image *img, int32_t *x, int32_t *y);

IMGPROC_API const char *imgproc_version(void);

#endif
