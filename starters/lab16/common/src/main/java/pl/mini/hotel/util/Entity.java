package pl.mini.hotel.util;

/** A recursive bound: withNote returns the concrete type without casts. */
public abstract class Entity<SELF extends Entity<SELF>> {
    // TODO (stage 4): SELF withNote(String note)
}
