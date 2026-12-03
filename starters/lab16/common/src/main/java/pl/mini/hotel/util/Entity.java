package pl.mini.hotel.util;

/**
 * A recursive bound: withNote(note) adds a note to the entity and returns an entity of the same
 * concrete type, so calls can be chained without casts.
 */
public abstract class Entity<SELF extends Entity<SELF>> {
    // TODO (stage 4): SELF withNote(String note)
}
