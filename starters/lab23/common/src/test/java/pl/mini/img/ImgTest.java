package pl.mini.img;

import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import pl.mini.img.layout.Image;
import pl.mini.img.layout.Layouts;
import pl.mini.img.layout.Pixel;
import pl.mini.img.libc.LibC;
import pl.mini.img.memory.Bits;
import pl.mini.img.memory.Segments;
import pl.mini.img.native_.ImgProc;

import java.lang.foreign.Arena;
import java.lang.foreign.MemoryLayout.PathElement;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.junit.jupiter.api.Assumptions.assumeTrue;

class ImgTest {

    // ===== STAGE 1 =====

    @Test
    @Tag("stage1")
    void segmentsAndArenas() throws InterruptedException {
        long expected = 0;
        for (int i = 0; i < 1000; i++) expected += i * 3L;
        assertEquals(expected, Segments.fillAndSum(1000));
        assertThrows(IllegalStateException.class, Segments::readAfterClose);
        assertThrows(WrongThreadException.class, () -> Segments.readFromOtherThread(false));
        assertEquals(42, Segments.readFromOtherThread(true));
        assertEquals(77, Segments.writeThroughSlice(8, 77));
        assertArrayEquals(new int[]{5, -1, 7}, Segments.roundTrip(new int[]{5, -1, 7}));
    }

    @Test
    @Tag("stage1")
    void bits() {
        assertEquals(0x3F800000, Bits.floatBits(1.0f));
        assertEquals(Float.floatToRawIntBits(-2.5f), Bits.floatBits(-2.5f));
        assertArrayEquals(new byte[]{0x11, 0x22, 0x33, 0x44}, Bits.bytes(0x11223344, ByteOrder.BIG_ENDIAN));
        assertArrayEquals(new byte[]{0x44, 0x33, 0x22, 0x11}, Bits.bytes(0x11223344, ByteOrder.LITTLE_ENDIAN));
        byte[] data = {0, 1, 0, 0, 0, 9};
        int expected = ByteOrder.nativeOrder() == ByteOrder.LITTLE_ENDIAN ? 1 : 0x01000000;
        assertEquals(expected, Bits.intAt(data, 1));
    }

    // ===== STAGE 2 =====

    @Test
    @Tag("stage2")
    void layoutsMatchC() {
        assertEquals(4, Layouts.PIXEL.byteSize());
        assertEquals(4, Layouts.COLOR.byteSize());
        assertEquals(24, Layouts.IMAGE.byteSize());
        assertEquals(16, Layouts.IMAGE.byteOffset(PathElement.groupElement("data")));
        assertEquals(8, Layouts.IMAGE.byteOffset(PathElement.groupElement("channels")));
        Pixel p = Layouts.colorParts(0xFF102030);
        if (ByteOrder.nativeOrder() == ByteOrder.LITTLE_ENDIAN) assertEquals(new Pixel(0x30, 0x20, 0x10, 0xFF), p);
        else assertEquals(new Pixel(0xFF, 0x10, 0x20, 0x30), p);
    }

    @Test
    @Tag("stage2")
    void imageInNativeMemory(@TempDir Path dir) throws Exception {
        try (Arena arena = Arena.ofConfined()) {
            Image img = Image.allocate(arena, 3, 2);
            assertEquals(3, img.width());
            assertEquals(2, img.height());
            assertEquals(24, img.struct().byteSize());
            assertEquals(3 * 2 * 4, img.pixels().byteSize());
            img.fill(new Pixel(100, 150, 200, 255));
            img.set(2, 1, new Pixel(10, 20, 30, 40));
            assertEquals(new Pixel(10, 20, 30, 40), img.get(2, 1));
            assertEquals(30, img.pixels().get(java.lang.foreign.ValueLayout.JAVA_BYTE, (1 * 3 + 2) * 4 + 2), "row-major, r g b a");
            img.grayscale();
            assertEquals(new Pixel(141, 141, 141, 255), img.get(0, 0));
            img.invert();
            assertEquals(new Pixel(114, 114, 114, 255), img.get(0, 0));
            img.gradient();
            assertEquals(0, img.get(0, 0).r());
            assertEquals(255, img.get(2, 0).r());

            Image small = Image.allocate(arena, 2, 1);
            small.set(0, 0, new Pixel(1, 2, 3, 99));
            small.set(1, 0, new Pixel(250, 251, 252, 99));
            small.writePpm(dir.resolve("x.ppm"));
            byte[] header = "P6\n2 1\n255\n".getBytes(StandardCharsets.US_ASCII);
            byte[] file = Files.readAllBytes(dir.resolve("x.ppm"));
            assertArrayEquals(header, Arrays.copyOf(file, header.length));
            assertArrayEquals(new byte[]{1, 2, 3, (byte) 250, (byte) 251, (byte) 252}, Arrays.copyOfRange(file, header.length, file.length));
        }
    }

    // ===== STAGE 3 =====

    @Test
    @Tag("stage3")
    void libc() {
        assertEquals(12, LibC.strlen("Привіт"));
        assertEquals(5, LibC.strlen("hello"));
        assertEquals("HELLO, JAVA 22!", LibC.toUpper("hello, Java 22!"));
        assertArrayEquals(new int[]{9, 5, 3, 1, -4}, LibC.sortDescending(new int[]{3, -4, 9, 1, 5}));
        assertEquals(ProcessHandle.current().pid(), LibC.pid());
        int errno = LibC.openErrno("definitely/missing/file.txt");
        assertEquals(2, errno, "ENOENT");
        assertTrue(LibC.errorText(errno).toLowerCase().contains("no such file"), LibC.errorText(errno));
        assertEquals(5, LibC.abs(-5));
    }

    // ===== STAGE 4 =====

    @Test
    @Tag("stage4")
    void nativeLibrary() {
        Path lib = Path.of(System.getProperty("imgproc.lib", "native/" + System.mapLibraryName("imgproc")));
        assumeTrue(Files.exists(lib), "build the library first: " + lib.toAbsolutePath());
        try (ImgProc ip = new ImgProc(lib); Arena arena = Arena.ofConfined()) {
            assertFalse(ip.version().isBlank());
            Image img = Image.allocate(arena, 20, 10);
            img.fill(new Pixel(30, 30, 30, 255));
            img.set(7, 3, new Pixel(250, 250, 250, 255));
            assertEquals(new ImgProc.Point(7, 3), ip.brightest(img));
            int[] h = ip.histogram(img);
            assertEquals(256, h.length);
            assertEquals(199, h[30]);
            assertEquals(1, h[250]);
            List<Integer> progress = new ArrayList<>();
            ip.blur(img, 1, progress::add);
            assertFalse(progress.isEmpty());
            assertTrue(img.get(7, 3).r() < 250, "blurred");
            assertThrows(RuntimeException.class, () -> ip.blur(img, 0, p -> { }));
        }
    }
}
