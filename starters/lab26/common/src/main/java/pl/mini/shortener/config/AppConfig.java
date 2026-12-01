package pl.mini.shortener.config;

/** DB_URL, DB_USER, DB_PASSWORD, CODE_GENERATOR, PORT from the environment with sensible defaults. */
public record AppConfig(String dbUrl, String dbUser, String dbPassword, String codeGenerator, int port) {
    // TODO (stage 4): static AppConfig fromEnv()
}
