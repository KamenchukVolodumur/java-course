package pl.mini.hotel;

import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import pl.mini.hotel.booking.Booking;
import pl.mini.hotel.booking.Hotel;
import pl.mini.hotel.model.DateRange;
import pl.mini.hotel.model.Guest;
import pl.mini.hotel.model.Money;
import pl.mini.hotel.pricing.Amenity;
import pl.mini.hotel.pricing.Billable;
import pl.mini.hotel.pricing.PricingRule;
import pl.mini.hotel.pricing.Season;
import pl.mini.hotel.rooms.DoubleRoom;
import pl.mini.hotel.rooms.Room;
import pl.mini.hotel.rooms.SingleRoom;
import pl.mini.hotel.rooms.Suite;
import pl.mini.hotel.rooms.family.FamilyRoom;
import pl.mini.hotel.util.Generics;
import pl.mini.hotel.util.Identifiable;
import pl.mini.hotel.util.Interval;
import pl.mini.hotel.util.Repository;

import java.lang.reflect.Modifier;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;

import static org.junit.jupiter.api.Assertions.*;

class HotelTest {

    private static DateRange range(String from, String to) {
        return new DateRange(LocalDate.parse(from), LocalDate.parse(to));
    }

    private static Guest ann(boolean vip) {
        return Guest.builder().firstName("Ann").lastName("Smith").email("ann@example.com").vip(vip).build();
    }

    // ===== STAGE 1 =====

    @Test
    @Tag("stage1")
    void moneyIsAValue() {
        assertEquals("12.50 PLN", Money.of("12.5", "PLN").toString());
        assertEquals(Money.of("10.00", "PLN"), Money.of("10", "PLN"));
        assertEquals(1250, Money.of("12.50", "PLN").cents());
        assertEquals("15.75 PLN", Money.of("10.25", "PLN").plus(Money.of("5.50", "PLN")).toString());
        assertEquals("4.75 PLN", Money.of("10.25", "PLN").minus(Money.of("5.50", "PLN")).toString());
    }

    @Test
    @Tag("stage1")
    void moneyRules() {
        assertThrows(IllegalArgumentException.class, () -> new Money(-1, "PLN"));
        assertThrows(NullPointerException.class, () -> new Money(1, null));
        assertThrows(IllegalArgumentException.class, () -> Money.of("1", "PLN").minus(Money.of("2", "PLN")));
        assertThrows(IllegalArgumentException.class, () -> Money.of("1", "PLN").plus(Money.of("1", "EUR")));
        assertEquals("5.02 PLN", Money.of("10.05", "PLN").times(0.5).toString(), "HALF_EVEN");
        assertEquals("5.04 PLN", Money.of("10.07", "PLN").times(0.5).toString(), "HALF_EVEN");
    }

    @Test
    @Tag("stage1")
    void dateRange() {
        assertEquals(3, range("2025-07-01", "2025-07-04").nights());
        assertThrows(IllegalArgumentException.class, () -> range("2025-07-04", "2025-07-01"));
        assertThrows(IllegalArgumentException.class, () -> range("2025-07-04", "2025-07-04"));
        assertTrue(range("2025-07-01", "2025-07-04").overlaps(range("2025-07-03", "2025-07-08")));
        assertFalse(range("2025-07-01", "2025-07-04").overlaps(range("2025-07-04", "2025-07-08")));
    }

    @Test
    @Tag("stage1")
    void guestBuilder() {
        List<String> notes = new ArrayList<>(List.of("late arrival"));
        Guest g = Guest.builder().firstName("Ann").lastName("Smith").email("ann@example.com").notes(notes).build();
        notes.add("changed later");
        assertEquals(List.of("late arrival"), g.notes(), "defensive copy");
        assertThrows(UnsupportedOperationException.class, () -> g.notes().add("x"));
        assertFalse(g.vip());
        assertNull(g.phone());
        IllegalStateException e = assertThrows(IllegalStateException.class,
                () -> Guest.builder().firstName("Bob").lastName("Lee").build());
        assertEquals("missing: email", e.getMessage());
    }

    @Test
    @Tag("stage1")
    void guestsGetUniqueIds() {
        Guest a = ann(false), b = ann(false);
        assertNotEquals(a.id(), b.id());
        for (var field : Guest.class.getDeclaredFields())
            if (!Modifier.isStatic(field.getModifiers()))
                assertTrue(Modifier.isFinal(field.getModifiers()) && Modifier.isPrivate(field.getModifiers()),
                        field.getName() + " must be private final");
    }

    // ===== STAGE 2 =====

    @Test
    @Tag("stage2")
    void priceForUsesTheTemplateMethod() {
        DateRange threeNights = range("2025-07-01", "2025-07-04");
        assertEquals("810.00 PLN", new SingleRoom("101").priceFor(threeNights, Season.HIGH).toString());
        assertEquals("960.00 PLN", new DoubleRoom("201").priceFor(threeNights, Season.MID).toString());
        assertEquals("960.00 PLN", new FamilyRoom("202").priceFor(threeNights, Season.LOW).toString());
        assertEquals("2250.00 PLN", new Suite("301", true).priceFor(threeNights, Season.MID).toString());
    }

    @Test
    @Tag("stage2")
    void roomValidationAndCopies() {
        assertThrows(IllegalArgumentException.class, () -> new SingleRoom(" "));
        Suite copy = new Suite("301", true).copyWithNumber("302");
        assertEquals("302", copy.number());
        assertTrue(copy.hasButler());
        assertEquals(4, new FamilyRoom("202").capacity());
        assertTrue(Room.class.isSealed());
    }

    @Test
    @Tag("stage2")
    void priceForIsFinal() throws Exception {
        var m = Room.class.getMethod("priceFor", DateRange.class, Season.class);
        assertTrue(Modifier.isFinal(m.getModifiers()));
    }

    // ===== STAGE 3 =====

    @Test
    @Tag("stage3")
    void seasons() {
        assertEquals(Season.HIGH, Season.of(LocalDate.parse("2025-07-10")));
        assertEquals(Season.HIGH, Season.of(LocalDate.parse("2025-12-20")));
        assertEquals(Season.HIGH, Season.of(LocalDate.parse("2026-01-10")));
        assertEquals(Season.MID, Season.of(LocalDate.parse("2026-01-11")));
        assertEquals(Season.MID, Season.of(LocalDate.parse("2025-12-19")));
        assertEquals(Season.LOW, Season.of(LocalDate.parse("2025-11-05")));
        assertEquals(Season.LOW, Season.of(LocalDate.parse("2025-03-31")));
        assertEquals(Season.MID, Season.of(LocalDate.parse("2025-05-05")));
    }

    @Test
    @Tag("stage3")
    void amenitiesHaveConstantSpecificBodies() {
        assertEquals("0.00 PLN", Amenity.WIFI.dailyCost().toString());
        assertEquals("45.00 PLN", Amenity.BREAKFAST.dailyCost().toString());
        assertNotEquals(Amenity.class, Amenity.SPA.getClass(), "SPA must have its own body");
    }

    @Test
    @Tag("stage3")
    void bookingCombinesBothDescriptions() {
        Booking b = new Booking(ann(false), new SingleRoom("101"), range("2025-07-01", "2025-07-04"), 10);
        assertEquals("729.00 PLN", b.total().toString());
        assertEquals("total 729.00 PLN; discount 10%", b.describe());
        assertEquals("total 5.00 PLN", Billable.of(Money.of("5", "PLN")).describe());
    }

    @Test
    @Tag("stage3")
    void pricingRulesCompose() {
        PricingRule vip = (p, b) -> b.guest().vip() ? p.times(0.9) : p;
        PricingRule longStay = (p, b) -> b.range().nights() >= 7 ? p.times(0.85) : p;
        PricingRule both = vip.andThen(longStay);
        Booking week = new Booking(ann(true), new SingleRoom("101"), range("2025-05-01", "2025-05-08"), 0);
        assertEquals("765.00 PLN", both.apply(Money.of("1000", "PLN"), week).toString());
        Booking shortStay = new Booking(ann(false), new SingleRoom("101"), range("2025-05-01", "2025-05-03"), 0);
        assertEquals("1000.00 PLN", both.apply(Money.of("1000", "PLN"), shortStay).toString());
    }

    // ===== STAGE 4 =====

    @Test
    @Tag("stage4")
    void hotelBookingAndAvailability() {
        Hotel h = new Hotel("Grand");
        h.addRoom(new Suite("301", false));
        h.addRoom(new SingleRoom("101"));
        h.addRoom(new DoubleRoom("201"));
        h.addRoom(new FamilyRoom("202"));
        DateRange july = range("2025-07-01", "2025-07-04");
        Hotel.Reservation r = h.book(ann(false), "201", july);
        assertTrue(r.toString().contains("Grand"), "Reservation.toString uses Hotel.this.name");
        assertThrows(IllegalStateException.class, () -> h.book(ann(false), "201", range("2025-07-03", "2025-07-05")));
        assertThrows(IllegalArgumentException.class, () -> h.book(ann(false), "999", july));
        assertEquals(List.of("101", "202", "301"), h.findAvailable(july, 1).stream().map(Room::number).toList());
        assertEquals(List.of("202", "301"), h.findAvailable(july, 3).stream().map(Room::number).toList());
        assertEquals(Map.of(Season.HIGH, 1), Map.copyOf(h.occupancy()));
        assertEquals(List.of(1, 2, 3), h.floors().stream().map(Hotel.Floor::number).toList());
    }

    record Code(String id) implements Identifiable<String> { }

    @Test
    @Tag("stage4")
    void repository() {
        Repository<String, Code> repo = new Repository<>();
        repo.save(new Code("b"));
        repo.save(new Code("a"));
        repo.save(new Code("c"));
        assertEquals(List.of("a", "b", "c"), repo.sorted().stream().map(Code::id).toList());
        assertTrue(repo.findById("b").isPresent());
        assertTrue(repo.findById("z").isEmpty());
        assertEquals(1, repo.findAll(t -> t.id().equals("c")).size());
    }

    @Test
    @Tag("stage4")
    void intervalWorksWithLocalDate() {
        Interval<LocalDate> july = new Interval<>(LocalDate.parse("2025-07-01"), LocalDate.parse("2025-07-31"));
        assertTrue(july.contains(LocalDate.parse("2025-07-01")));
        assertFalse(july.contains(LocalDate.parse("2025-07-31")));
        assertTrue(july.overlaps(new Interval<>(LocalDate.parse("2025-07-30"), LocalDate.parse("2025-08-05"))));
        assertFalse(july.overlaps(new Interval<>(LocalDate.parse("2025-07-31"), LocalDate.parse("2025-08-05"))));
    }

    @Test
    @Tag("stage4")
    void genericMethods() {
        assertEquals(LocalDate.parse("2025-12-31"), Generics.max(List.of(LocalDate.parse("2025-01-01"), LocalDate.parse("2025-12-31"))));
        assertThrows(NoSuchElementException.class, () -> Generics.max(List.<Integer>of()));
        List<Suite> suites = List.of(new Suite("301", true), new Suite("302", false));
        List<Room> rooms = new ArrayList<>();
        List<Object> objects = new ArrayList<>();
        Generics.transfer(rooms, suites);
        Generics.transfer(objects, suites);
        assertEquals(2, rooms.size());
        assertEquals(2, objects.size());
    }
}
