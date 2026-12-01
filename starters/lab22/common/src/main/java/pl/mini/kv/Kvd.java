package pl.mini.kv;

/**
 * kvd --port 7000 --data ./data   the server
 * kvd --worker                    reads "HASH &lt;text&gt;" lines from stdin, answers with the SHA-256 hex on stdout
 */
public class Kvd {

    public static void main(String[] args) throws Exception {
        // TODO (stage 1): the --worker mode (used by Workers and its test)
        // TODO (stage 3): parse --port/--data, start BlockingServer or NioServer, a shutdown hook
        System.err.println("usage: kvd --port <port> --data <dir> | kvd --worker");
    }
}
